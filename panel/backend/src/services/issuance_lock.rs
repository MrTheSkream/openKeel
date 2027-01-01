//! One certificate issuance at a time per site, on the panel side.
//!
//! Defect seen in rc.4: `POST /api/sites` starts an automatic issuance in the
//! background, and a `POST /api/sites/{id}/ssl` sent in the meantime placed a
//! second ACME order for the same domain. The two got in each other's way on
//! the agent, and the second one ended in a 422.
//!
//! Every door that issues or renews a site's certificate (automatic issuance at
//! creation, `ssl::provision`, `ssl::provision_dns01`, `ssl::renew_for_site`,
//! and the unattended renewals of the auto-healer and the scanner) takes this
//! lock BEFORE calling the agent and keeps it until the vhost has been rebuilt
//! from the database.
//!
//! Key: the site's id. `sites.domain` is only unique per server, and two
//! distinct site rows never share a vhost, whereas the id cannot name two
//! sites.
//!
//! ⚠ Never taken inside `ssl::renew_over_dns01`: three callers that already
//! hold this lock call it, and it is not reentrant.
//!
//! The lock only covers this process. A single panel talks to a given agent;
//! the agent serializes on its own side (`site_lock::hold_site`), which also
//! covers the issuances that do not go through the panel (CLI).

use std::collections::HashMap;
use std::future::Future;
use std::sync::{Arc, Mutex as StdMutex, OnceLock};
use std::time::Duration;

use tokio::sync::{Mutex as AsyncMutex, OwnedMutexGuard};
use uuid::Uuid;

/// The longest a request that arrives during an issuance waits.
pub const ISSUANCE_WAIT: Duration = Duration::from_secs(90);

type Registry = StdMutex<HashMap<Uuid, Arc<AsyncMutex<()>>>>;

static LOCKS: OnceLock<Registry> = OnceLock::new();

fn entry(site_id: Uuid) -> Arc<AsyncMutex<()>> {
    // The std mutex only guards a HashMap insert/lookup, never an `.await`:
    // held for a few nanoseconds.
    let mut map = LOCKS
        .get_or_init(|| StdMutex::new(HashMap::new()))
        .lock()
        .unwrap_or_else(|p| p.into_inner());
    map.entry(site_id)
        .or_insert_with(|| Arc::new(AsyncMutex::new(())))
        .clone()
}

/// Held during a whole issuance; releases the site when dropped.
#[must_use = "the lock is released as soon as the guard is dropped"]
pub struct IssuanceGuard {
    _guard: OwnedMutexGuard<()>,
}

/// Why a request could not start its issuance.
#[derive(Debug, PartialEq, Eq)]
pub enum Blocked {
    /// Another issuance still holds the site at the end of the wait.
    InProgress,
    /// The issuance that was waited for succeeded: the site has its certificate.
    AlreadyIssued,
}

/// Take the site's issuance lock, waiting at most `wait`, then ask
/// `already_issued` whether the issuance just waited for has already done the
/// work. `already_issued` re-reads the state AFTER the lock, never before: that
/// re-read is what turns a second ACME order into a 409 without calling the
/// agent.
///
/// `wait == Duration::ZERO` does not wait at all (unattended doors: they retry
/// on their next pass).
pub async fn begin<F, Fut>(
    site_id: Uuid,
    wait: Duration,
    already_issued: F,
) -> Result<IssuanceGuard, Blocked>
where
    F: FnOnce() -> Fut,
    Fut: Future<Output = bool>,
{
    let lock = entry(site_id);
    let guard = if wait.is_zero() {
        lock.try_lock_owned().map_err(|_| Blocked::InProgress)?
    } else {
        tokio::time::timeout(wait, lock.lock_owned())
            .await
            .map_err(|_| Blocked::InProgress)?
    };
    if already_issued().await {
        return Err(Blocked::AlreadyIssued);
    }
    Ok(IssuanceGuard { _guard: guard })
}

/// The answer of an interactive door whose wait ran out.
pub fn in_progress_error(domain: &str) -> crate::error::ApiError {
    crate::error::err_coded(
        axum::http::StatusCode::CONFLICT,
        &format!(
            "A certificate for {domain} is already being issued. Wait for that issuance to \
             finish, then reload the SSL section."
        ),
        crate::error::CODE_SSL_ISSUANCE_IN_PROGRESS,
    )
}

/// `ssl_enabled` read again from the database, for the re-read after the lock. A
/// read error counts as "not yet": the door goes on as it did before this lock.
pub async fn ssl_enabled_now(pool: &sqlx::PgPool, site_id: Uuid) -> bool {
    sqlx::query_scalar::<_, bool>("SELECT ssl_enabled FROM sites WHERE id = $1")
        .bind(site_id)
        .fetch_optional(pool)
        .await
        .ok()
        .flatten()
        .unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicBool, Ordering};

    fn never() -> impl Future<Output = bool> {
        async { false }
    }

    #[tokio::test]
    async fn a_second_request_waits_for_the_first_then_proceeds() {
        let site = Uuid::new_v4();
        let first = begin(site, ISSUANCE_WAIT, never).await.expect("first lock");

        let waiter = tokio::spawn(async move {
            begin(site, Duration::from_secs(5), never).await.map(|_| ())
        });
        // The second request waits as long as the first one holds the lock.
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert!(!waiter.is_finished(), "the second request did not wait");

        drop(first);
        let second = tokio::time::timeout(Duration::from_secs(2), waiter)
            .await
            .expect("the second request stayed blocked after the release")
            .unwrap();
        assert_eq!(second, Ok(()));
    }

    #[tokio::test]
    async fn a_request_that_outwaits_its_budget_is_in_progress_and_checks_nothing() {
        let site = Uuid::new_v4();
        let _held = begin(site, ISSUANCE_WAIT, never).await.unwrap();

        let asked = Arc::new(AtomicBool::new(false));
        let a = asked.clone();
        let out = begin(site, Duration::from_millis(50), move || async move {
            a.store(true, Ordering::SeqCst);
            false
        })
        .await;
        assert!(matches!(out, Err(Blocked::InProgress)));
        // Nothing is re-read or started when the lock was not obtained.
        assert!(!asked.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn zero_wait_does_not_queue() {
        let site = Uuid::new_v4();
        let _held = begin(site, ISSUANCE_WAIT, never).await.unwrap();
        let out = tokio::time::timeout(
            Duration::from_millis(500),
            begin(site, Duration::ZERO, never),
        )
        .await
        .expect("a zero wait queued");
        assert!(matches!(out, Err(Blocked::InProgress)));
    }

    #[tokio::test]
    async fn the_state_is_reread_after_the_wait_and_a_finished_issuance_wins() {
        let site = Uuid::new_v4();
        let issued = Arc::new(AtomicBool::new(false));

        let first = begin(site, ISSUANCE_WAIT, never).await.unwrap();
        let i = issued.clone();
        let waiter = tokio::spawn(async move {
            begin(site, Duration::from_secs(5), move || async move {
                i.load(Ordering::SeqCst)
            })
            .await
            .map(|_| ())
        });
        tokio::time::sleep(Duration::from_millis(50)).await;
        // The first issuance succeeds while the second one waits.
        issued.store(true, Ordering::SeqCst);
        drop(first);

        let out = waiter.await.unwrap();
        assert_eq!(out, Err(Blocked::AlreadyIssued));
        // And the refused re-read released the lock.
        assert!(begin(site, Duration::ZERO, never).await.is_ok());
    }

    #[tokio::test]
    async fn different_sites_do_not_wait_for_each_other() {
        let _a = begin(Uuid::new_v4(), ISSUANCE_WAIT, never).await.unwrap();
        assert!(begin(Uuid::new_v4(), Duration::ZERO, never).await.is_ok());
    }

    #[test]
    fn the_timeout_answer_is_a_coded_409() {
        let (status, body) = in_progress_error("example.com");
        assert_eq!(status, axum::http::StatusCode::CONFLICT);
        assert_eq!(body.0["code"], "ssl_issuance_in_progress");
        let msg = body.0["error"].as_str().unwrap();
        assert!(msg.contains("example.com"));
        assert!(!msg.contains('\u{2014}'), "no em dash in an API message");
    }
}
