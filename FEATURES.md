# Features

Everything openKeel does, by area. What was added since the fork from
[DockPanel](https://github.com/ovexro/dockpanel) comes first; the rest was inherited from it
and is kept up to date here.

| | |
|---|---|
| App templates | 147 |
| Languages | English |
| Architectures | x86_64, ARM64 |

## Added by openKeel

| Feature | Description |
|---|---|
| **Several IPs** | Add IP addresses to the server from the panel, live and kept after a reboot. Each site can have its own, and its mail domain sends from it with a matching HELO |
| **PHP settings per domain** | Upload size, execution time, memory, process manager and workers, isolation (`open_basedir`, `disable_functions`, private temp and session folders) and an error log per site. Each pool is tested before PHP-FPM reloads |
| **Log in as a user** | An admin sees the panel exactly as one of their users does, then returns to their own session. Every action is logged with both names |
| **Apache and .htaccess** | Optional per site: nginx stays in front and passes the rest to Apache. Debian and Ubuntu only |
| **HestiaCP import** | Sites, certificates, databases, mailboxes and FTP accounts from a `v-backup-user` archive, passwords included, with a report per item. Can be run again |
| **Antivirus** | ClamAV for mail through Rspamd, a nightly scan of site files and a manual scan per site, with one-click quarantine. Off by default: it needs about 1.5 GB of RAM |
| **FTP and disk quotas** | FTPS only, with the site's SFTP account. Alerts when a site nears its quota |
| **Web statistics** | GoAccess reports per site, refreshed every hour, kept 12 months, visible in the panel only |
| **Personal terminal** | A shell as a non-root Linux user in a session that survives closing the tab |
| **Updates from the panel** | Checks, installs after a snapshot, and can roll back. Stable and beta channels |
| **Vulnerability scanner** | Sites, Docker images and the system itself, inventoried with syft and matched every day with grype. Exceptions with a reason and an end date |
| **Linked databases and services** | A Git Deploy gets its managed database or Redis on a private network, with the connection variables filled in |
| **Recovery access** | A read-only pull account for a NAS or another server, so a compromised panel cannot delete its own backups |
| **Certificates for mail hosts** | `mail.<domain>` gets its own certificate, served by SNI, and port 465 is supported |
| **Disaster recovery** | Encrypted off-site archives of the panel itself, and a command to rebuild a new server from one |
| **Scoped SMTP relay** | Send through a provider for everything, or only to Microsoft mailboxes, without touching the rest of Postfix |

## Hosting

| Feature | Description |
| --------- | ------------- |
| **Sites** | Static, PHP (8.1–8.5), Node.js, Python sites with nginx. Domain rename, auto-firewall for proxy ports, Laravel auto-migrations |
| **Databases** | MySQL/PostgreSQL via Docker, SQL browser, schema viewer, password reset |
| **Backups** | Scheduled backups, remote storage over SFTP or any S3-compatible service (AWS, Backblaze B2, Google Cloud, MinIO), one-click restore |
| **Backup Orchestrator** | DB/volume/site backups, AES-256 encryption, restore verification, policies, health dashboard, auto-verifier, one view across all servers, restore drills for sites, databases and volumes, and a JSON or PDF chain-of-trust report |
| **Webhook Gateway** | Receive, inspect, route, replay webhooks. HMAC-SHA256/SHA1 verification, JSON path filtering, retry with backoff, delivery logging |
| **Secrets Manager** | AES-256-GCM encrypted vaults, version history, auto-inject to .env, masked API, pull for CLI, vault rename |
| **Incident Management** | Incident lifecycle (investigating→resolved→postmortem), timeline updates, severity, affected components, postmortem |
| **Public Status Page** | Customizable status page with component groups, incident history, subscriber notifications, overall status |
| **Cron Jobs** | Cron scheduling with manual execution and history |
| **Docker Apps** | 147 templates across 14 categories, Compose stacks, container lifecycle, registry, image tag change, live resource limits, GPU passthrough |
| **Git Deploy** | Push-to-deploy, blue-green (auto-refused whenever persistent volumes are declared), Nixpacks (30+ langs), preview envs (never inherit volumes, GitHub commit status posted at every outcome - pending/success/failure), one-time scheduled deploys, two-person deploy approval, HTTPS via Let's Encrypt or a registered certificate, persistent volumes (container-path only, host side managed, existing writable-layer data migrated on the deploy that adds one), **AI-assisted failure diagnosis (BYO API key: Anthropic/OpenAI/Gemini/Grok, default off, manual per-failure trigger, output redacted for secrets before it leaves the box)** |
| **WordPress Toolkit** | Multi-site dashboard, vuln scanning (14 known), hardening (7 checks), bulk updates, scheduled background rescans with critical/high alerting (direct peer of Image Vulnerability Scanning below). Defaults off. |
| **Migration Wizard** | Import from cPanel/HestiaCP - sites and databases. Mail accounts are listed (cPanel only), not migrated. Plesk (beta). Backup archive can be fetched by URL (SSRF-guarded, size-capped) instead of requiring an SFTP upload first |
| **Staging** | Clone site to staging, sync to/from production |

## Operations

| Feature | Description |
| --------- | ------------- |
| **DNS** | Cloudflare + PowerDNS, zone templates, propagation, DNSSEC |
| **Mail** | Postfix+Dovecot+OpenDKIM, Rspamd, Roundcube, SMTP relay, TLS |
| **Monitoring** | HTTP/TCP/ping uptime checks, SLA, public status page, PagerDuty |
| **Notification Centre** | In-panel feed for every event the panel raises, across 10 categories. Real-time SSE arrival on the bell and on the list, per-notification link to the thing it is about, filter by unread or category, keyset paging, delete and clear-read. 30-day retention. |
| **Logs** | Site/system/Docker/service logs, search, stream, stats, truncate |
| **Terminal** | Browser SSH via WebSocket, tabs, themes, sharing, recording |

## Security

| Feature | Description |
| --------- | ------------- |
| **Security Dashboard** | Overview, compliance report, login audit |
| **Firewall** | UFW rule management |
| **Fail2Ban** | Jail management, ban/unban, panel jail |
| **SSH Hardening** | Disable password/root, change port, key management |
| **Recovery Access** | Pull account for an external NAS (Synology Active Backup for Business): rsync read-only in a bubblewrap jail, one sshd Match block, source-IP restriction (`AllowUsers` + `from=`), keys with `restrict`, password via chpasswd (never stored), atomic apply validated by `sshd -t`/`visudo` with rollback, adoption of the hand-made `nas-pull` setup, last-pull display and staleness alert |
| **Security Scanning** | Automated audits with posture scoring |
| **Image Vulnerability Scanning** | Per-app CVE scanning with grype (self-contained install into `/var/lib/dockpanel/scanners/`), severity badge per app row, scheduled background rescans, soft deploy gate at critical/high/medium threshold, applied at every door that runs an image (template deploy, change-image, compose, stacks). Defaults off. |
| **Per-Image SBOM Generation** | On-demand SPDX 2.3 JSON SBOM for any deployed app's image (syft, self-contained install). One-click "Download SBOM" button in each app's scan drawer. Persisted in `image_sbom` (JSONB). Defaults off. |
| **Credential Encryption** | All stored credentials encrypted at rest with AES-256-GCM; the re-key sweep derives its writer census from the crate |
| **Content Security Policy** | CSP headers on frontend nginx config |
| **Safe Command Execution** | `env_clear()` on all child processes to prevent environment hijacking |

## System

| Feature | Description |
| --------- | ------------- |
| **Dashboard** | Live CPU/RAM/disk/network, Docker summary, health score |
| **Metrics** | Historical charts (24h), WebSocket live data |
| **Prometheus Endpoint** | `/api/metrics` in Prometheus exposition format (gauges for CPU/memory/disk/GPU per server, site counts, firing alerts by severity, build info). Disabled by default; scrape-token gated; constant-time SHA-256 comparison. Reads the latest row from the 30-second collector - zero extra load per scrape. |
| **Alerts** | CPU/mem/disk thresholds, SSL expiry, service health, per-type muting for external channels |
| **Auto-Healing** | Restart crashed services, clean logs, renew SSL |
| **Diagnostics** | 6 check categories, one-click fixes |
| **Traefik** | Alternative reverse proxy, auto-SSL, Docker discovery |
| **Service Installers** | PHP, Certbot, UFW, Fail2Ban, PowerDNS - one-click |
| **Service Uninstall** | Uninstall routes for all 10 services (PHP, Certbot, UFW, Fail2Ban, PowerDNS, Redis, Node.js, Composer, mail server, PHP versions) |
| **SSL Renew/Delete** | Force-renew and delete SSL certificates via instant_acme (RFC 9773 `replaces` hint on renew) |
| **Certificate Registry** | Register a certificate once under an alias and serve any number of Compose-stack domains under it; key-matched and SAN-checked before anything is written; a stack's TLS mode (`none`/`acme`/`provided`) is stored and honoured on every redeploy |
| **ACME Profile Selection** | RFC 8555 profiles extension - default + per-site override for `classic` (90d), `tlsserver` (45d from 2026-05-13), `shortlived` (~6d) |
| **ARI-Driven Renewal** | ACME Renewal Information (RFC 9773) - auto-healer queries CA's suggested renewal window instead of static threshold; profile-aware fallback |
| **User Suspend/Reset** | Suspend/unsuspend users with session invalidation, admin password reset |
| **System Updates** | OS package updates, auto-updates toggle, reboot |

## Admin

| Feature | Description |
| --------- | ------------- |
| **Multi-Server** | Manage remote servers via HTTPS agents |
| **Reseller Accounts** | Admin→Reseller→User hierarchy, quotas, server allocation |
| **White-Label** | Per-reseller logo, panel name, accent color, hide branding |
| **Users** | CRUD, role assignment (admin/user/client; reseller is set in Resellers) |
| **API Keys** | Create, rotate and revoke `dp_` keys that authenticate API requests |
| **Extensions** | Webhook integrations, HMAC-signed events |
| **Activity Log** | Full audit trail of all mutations |
| **Settings** | SMTP, branding, retention, webhooks, export/import |

## Auth

| Feature | Description |
| --------- | ------------- |
| **Login/Register** | Email+password auth, JWT sessions, email verification |
| **2FA/TOTP** | QR setup, TOTP verify, 10 recovery codes, enforcement |
| **Passkey/WebAuthn** | Passwordless login, biometric/security key auth, max 10 per user |
| **OAuth/SSO** | Google, GitHub, GitLab OAuth 2.0 with auto-create |
| **Branding** | Public `/api/branding` with panel name, logo, colors, OAuth providers |

## Background services

| Service | Interval | Purpose |
| --------- | ---------- | --------- |
| `backup_scheduler` | per schedule | Execute scheduled backups |
| `server_monitor` | 60s | Check server health, update status |
| `uptime_monitor` | per monitor | HTTP/TCP uptime checks |
| `security_scanner` | weekly | Automated security audits |
| `alert_engine` | 60s | Evaluate alert rules, fire notifications |
| `auto_healer` | 120s | Auto-fix crashed services, full disk, expiring SSL |
| `metrics_collector` | 60s | Store CPU/mem/disk history, 7-day retention |
| `deploy_scheduler` | 60s | Trigger cron-scheduled Git deploys |
| `preview_cleanup` | 300s | Remove expired preview environments |
| `backup_policy_executor` | per policy | Execute backup policies (retention, scheduling) |
| `backup_verifier` | per policy | Verify backup integrity after creation |
| `image_scan_sweeper` | 30min | Rescan every running app's image past the configured interval (opt-in) |
| `wp_vuln_scanner` | 30min | Rescan every WordPress site's plugins past the configured interval, alert on critical/high (opt-in) |
| `drill_scheduler` | per policy | Run scheduled restore drills against real backups |
| `telemetry_collector` | daily | Collect anonymous usage telemetry (opt-in, off by default) |
| `cleanup` | 3600s | Expire provision logs and their deploy-owner rows |
| `traffic_accounting_scheduler` | 300s | Accumulate per-site monthly bandwidth from access logs, enforce `bandwidth_quota_mb` |
| `vuln_sweeper` | 30min | Inventory every site, image and the OS with syft (weekly or on change), match all SBOMs daily with grype (on by default) |

## CLI Commands

| Command | Description |
| --------- | ------------- |
| `dockpanel status` | Server status (CPU, memory, disk, uptime) |
| `dockpanel sites` | List all nginx sites |
| `dockpanel db` | List databases |
| `dockpanel apps` | List Docker apps |
| `dockpanel diagnose` | Run smart diagnostics |
| `dockpanel export -o config.yml` | Export server config as YAML |
| `dockpanel apply config.yml` | Apply IaC config (with --dry-run) |
| `dockpanel services` | Check service health |
| `dockpanel ssl status <domain>` | SSL certificate status |
| `dockpanel security` | Security overview |
| `dockpanel security scan` | Run security scan |
| `dockpanel logs -d <domain>` | View site logs |
| `dockpanel top` | Top processes by CPU |

## Performance & Caching

| Feature | Description |
| --------- | ------------- |
| **FastCGI Cache** | Per-site nginx FastCGI cache toggle + purge, smart bypass for logged-in users |
| **Redis Object Cache** | Per-site isolated Redis DB, WP auto-config via wp-cli |
| **Image Optimization** | Server-side WebP/AVIF conversion per site |
| **CDN Integration** | BunnyCDN + Cloudflare CDN zones, cache purge, bandwidth stats |
| **Auto-Optimization** | PHP-FPM worker analysis, nginx workers vs CPUs, memory/disk recommendations |

## Security (Advanced)

| Feature | Description |
| --------- | ------------- |
| **WAF** | ModSecurity3 + OWASP CRS v4, per-site detection/prevention mode, event viewer |
| **CSP Headers** | Per-site Content Security Policy editor with common presets |
| **Bot Protection** | Per-site bot rate limiting (off/basic/strict modes) |
| **Container Isolation** | Per-user container policies (max containers, memory, CPU, network isolation) |

## Container Lifecycle

| Feature | Description |
| --------- | ------------- |
| **Auto-Sleep** | Stop idle containers after configurable inactivity. There is no manual sleep/wake control. |
| **Auto-Update Detection** | Registry digest comparison, update badges, one-click update |
| **GPU Passthrough** | NVIDIA Container Toolkit detection; per-container assignment (all GPUs or specific indices - pin app A to GPU 0, app B to GPU 1 on multi-GPU hosts) |
| **GPU Monitoring** | Per-GPU utilization/VRAM/temperature/power/fan/driver/pstate from nvidia-smi, plus per-process VRAM table with PID→container resolution |

## Integrations (Advanced)

| Feature | Description |
| --------- | ------------- |
| **Cloudflare Settings** | Zone security level, SSL mode, dev mode, cache purge |
| **Cloudflare Tunnel** | Install and uninstall the `cloudflared` package |
| **Wildcard SSL** | DNS-01 challenge via Cloudflare API, multi-part TLD support |
| **WHMCS Billing** | Webhook provisioning/suspension/termination, auto-create users |

## Database (Advanced)

| Feature | Description |
| --------- | ------------- |
| **Visual Schema Browser** | Tables, columns, indexes, foreign key relationships in one view |
| **Standalone DB provisioning for Docker Stacks** | A database can be owned by a Docker Stack instead of a Site - for a containerised app with no site to attach a database to. The container joins the stack's own private network (not the shared, ICC-disabled site-DB bridge), so it is directly reachable by name from that stack's own containers. Admin-only, since Stacks are. Deleting the stack removes its databases too. |

## What it does not do

- **Teams**: the API exists but grants no right yet. Give each person their own account.
- **Point-in-time recovery**: databases are restored from a backup, not to an exact second.
- **Auto-scaling**: a sleeping container is not woken by a visit.
- **Terraform and Pulumi**: there is no provider. Use `dockpanel export` and `dockpanel apply`.
- **DNS clusters**: PowerDNS runs on one server.
