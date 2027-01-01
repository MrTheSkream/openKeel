import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "../api";
import { useServer } from "../context/ServerContext";
import ConfirmDialog from "./ConfirmDialog";
import {
  formatDate,
  isStale,
  parseAlertHours,
  splitLines,
  timeAgo,
  type RecoveryAccess,
  type RecoveryAccessUpdate,
  type RecoveryPasswordStatus,
  type RecoveryPath,
} from "../utils/recoveryAccess";

// "Recovery access": the read-only account an external NAS (Synology
// Active Backup for Business, ...) logs into over SSH to PULL backups with
// rsync. Admin-only - it is rendered inside the Backup Orchestrator, which
// already redirects anyone who is not an admin.
//
// It fetches on its own rather than through the orchestrator's loadAll: a
// failure here (older backend, agent down) must not hold the other tabs behind
// the page's loading gate or its error banner.

const INPUT =
  "w-full px-3 py-2 bg-dark-900 border border-dark-500 rounded-lg text-sm font-mono text-dark-50 focus:ring-2 focus:ring-accent-500 outline-none";
const LABEL = "block text-xs font-medium text-dark-100 mb-1 font-mono";
const CARD = "bg-dark-800 border border-dark-600 rounded-lg p-4 h-full flex flex-col";
const BTN_PRIMARY =
  "px-4 py-2 bg-rust-500 text-white rounded-lg text-sm font-medium font-mono hover:bg-rust-600 disabled:opacity-50 transition-colors";
const BTN_SECONDARY =
  "px-3 py-1 text-xs font-mono bg-dark-600 hover:bg-dark-500 text-dark-200 rounded disabled:opacity-50";
const BTN_DANGER =
  "px-3 py-1 text-xs font-mono bg-danger-500/10 text-danger-400 rounded hover:bg-danger-500/20 disabled:opacity-50";

type Msg = { text: string; type: "success" | "error" | "" };

interface FormState {
  enabled: boolean;
  username: string;
  paths: RecoveryPath[];
  allowedIps: string[];
  keysText: string;
  alertHours: string;
}

function toForm(a: RecoveryAccess): FormState {
  return {
    enabled: a.enabled,
    username: a.username || "nas-pull",
    paths: a.paths.length > 0 ? a.paths.map(p => ({ ...p })) : [{ name: "data", host_path: "" }],
    allowedIps: [...a.allowed_ips],
    // GET returns fingerprints only, never the key material, so the textarea
    // starts empty: what is typed here REPLACES the installed set on save.
    keysText: "",
    alertHours: a.alert_after_hours == null ? "" : String(a.alert_after_hours),
  };
}

const PASSWORD_BADGE: Record<RecoveryPasswordStatus, { label: string; cls: string }> = {
  set: { label: "set", cls: "bg-rust-500/15 text-rust-400" },
  locked: { label: "locked", cls: "bg-warn-500/15 text-warn-400" },
  none: { label: "none", cls: "bg-dark-600 text-dark-300" },
};

type Pending = "adopt" | "lock" | "disable" | "save-wipe-keys" | null;

export default function RecoveryAccessTab() {
  const { activeServer } = useServer();
  const [data, setData] = useState<RecoveryAccess | null>(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [message, setMessage] = useState<Msg>({ text: "", type: "" });
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");

  const messageRef = useRef<HTMLDivElement>(null);

  // The form is rebuilt from the server only on first load and after a call
  // that changes the configuration itself (PUT, adopt, DELETE). A refresh, or
  // a password change, updates the status but leaves edits in progress alone.
  const apply = useCallback((a: RecoveryAccess) => {
    setData(a);
    setForm(toForm(a));
  }, []);

  const load = useCallback(async (resetForm = false) => {
    try {
      const a = await api.get<RecoveryAccess>("/recovery-access");
      if (resetForm) apply(a); else setData(a);
      setLoadError("");
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load");
    }
  }, [apply]);

  useEffect(() => { void load(true); }, [load]);

  // The Save button sits at the bottom of a long form while the banner is at
  // the top: bring the outcome into view instead of leaving it off-screen.
  useEffect(() => {
    if (message.text) messageRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [message]);

  const fail = (e: unknown, fallback: string) =>
    setMessage({ text: e instanceof Error ? e.message : fallback, type: "error" });

  // Same rule as Apps.tsx: the account lives on the server this page is scoped
  // to (X-Server-Id), which is the panel's own host only for the local server.
  const host = !activeServer || activeServer.is_local
    ? window.location.hostname
    : activeServer.ip_address ?? "";

  if (loadError && !data) {
    return (
      <div className="space-y-3">
        <div className="px-4 py-3 rounded-lg text-sm border font-mono bg-danger-500/10 text-danger-400 border-danger-500/20" role="alert">
          {loadError}
        </div>
        <button onClick={() => void load(true)} className={BTN_SECONDARY}>Try again</button>
      </div>
    );
  }
  if (!data || !form) {
    return <div className="p-8 text-center text-dark-300 font-mono">Loading recovery access...</div>;
  }

  const legacyPending = data.legacy_detected && !data.managed;
  const stale = isStale(data);
  const set = (patch: Partial<FormState>) => setForm({ ...form, ...patch });

  // ── Actions ──────────────────────────────────────────────────────────────

  const buildBody = (): RecoveryAccessUpdate | string => {
    const alert = parseAlertHours(form.alertHours);
    if (alert === undefined) return "The alert delay must be a whole number of hours (1 or more), or empty.";
    const paths = form.paths
      .map(p => ({ name: p.name.trim(), host_path: p.host_path.trim() }))
      .filter(p => p.name !== "" || p.host_path !== "");
    if (form.enabled && paths.length === 0) return "Add at least one exposed path.";
    if (paths.some(p => p.name === "" || p.host_path === "")) return "Each path needs a name and a path on the server.";
    return {
      enabled: form.enabled,
      username: form.username.trim(),
      paths,
      allowed_ips: form.allowedIps.map(ip => ip.trim()).filter(ip => ip !== ""),
      ssh_public_keys: splitLines(form.keysText),
      alert_after_hours: alert,
    };
  };

  const save = async (confirmedWipe = false) => {
    const body = buildBody();
    if (typeof body === "string") {
      setMessage({ text: body, type: "error" });
      return;
    }
    if (!confirmedWipe && body.ssh_public_keys.length === 0 && data.ssh_keys.length > 0) {
      setPending("save-wipe-keys");
      return;
    }
    setPending(null);
    setBusy(true);
    try {
      const a = await api.put<RecoveryAccess>("/recovery-access", body);
      apply(a);
      setMessage({ text: "Recovery access saved.", type: "success" });
    } catch (e) {
      fail(e, "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const adopt = async () => {
    setPending(null);
    setBusy(true);
    try {
      const a = await api.post<RecoveryAccess>("/recovery-access/adopt");
      apply(a);
      setMessage({ text: "Setup adopted: it is now managed by the panel.", type: "success" });
    } catch (e) {
      fail(e, "Could not adopt the setup");
    } finally {
      setBusy(false);
    }
  };

  const setPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pw === "" || pw !== pw2) {
      setMessage({ text: pw === "" ? "Enter a password." : "The two passwords do not match.", type: "error" });
      return;
    }
    // Out of component state before the request even starts.
    const password = pw;
    setPw("");
    setPw2("");
    setBusy(true);
    try {
      await api.post("/recovery-access/password", { password });
      setMessage({ text: "Password set.", type: "success" });
      await load();
    } catch (err) {
      // The message comes from the backend; the password itself is never
      // included in it, logged, or kept.
      fail(err, "Could not set the password");
    } finally {
      setBusy(false);
    }
  };

  const lock = async () => {
    setPending(null);
    setBusy(true);
    try {
      await api.post("/recovery-access/password/lock");
      setMessage({ text: "Password locked.", type: "success" });
      await load();
    } catch (e) {
      fail(e, "Could not lock the password");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setPending(null);
    setBusy(true);
    try {
      await api.delete("/recovery-access");
      setMessage({ text: "Recovery access disabled.", type: "success" });
      await load(true);
    } catch (e) {
      fail(e, "Could not disable the access");
    } finally {
      setBusy(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  const nasPath = `/${(form.paths[0]?.name || data.paths[0]?.name || "data").trim()}`;
  const pwBadge = PASSWORD_BADGE[data.password_status] ?? PASSWORD_BADGE.none;

  return (
    <div className="space-y-4">
      {pending === "adopt" && (
        <ConfirmDialog
          label={"Adopt the hand-made setup into the panel?\n\nThe panel will rewrite the sshd and sudoers files and the access script, in a single step. The account keeps its current password."}
          confirmLabel="Adopt"
          cancelLabel="Cancel"
          tone="warn"
          onConfirm={() => void adopt()}
          onCancel={() => setPending(null)}
        />
      )}
      {pending === "lock" && (
        <ConfirmDialog
          label={"Lock the password?\n\nThe NAS will no longer be able to log in with a password, only with an SSH key."}
          confirmLabel="Lock"
          cancelLabel="Cancel"
          tone="warn"
          onConfirm={() => void lock()}
          onCancel={() => setPending(null)}
        />
      )}
      {pending === "disable" && (
        <ConfirmDialog
          label={"Disable the recovery access?\n\nThe sshd and sudoers configuration and the access script are removed, and the account's password is locked. The Linux account and its home directory are kept. The NAS will no longer be able to pull backups."}
          confirmLabel="Disable"
          cancelLabel="Cancel"
          onConfirm={() => void disable()}
          onCancel={() => setPending(null)}
        />
      )}
      {pending === "save-wipe-keys" && (
        <ConfirmDialog
          label={`The SSH keys field is empty: saving will remove ${data.ssh_keys.length === 1 ? "the installed key" : `the ${data.ssh_keys.length} installed keys`}.\n\nTo keep them, paste them back into the field before saving.`}
          confirmLabel="Save without keys"
          cancelLabel="Cancel"
          tone="warn"
          onConfirm={() => void save(true)}
          onCancel={() => setPending(null)}
        />
      )}

      {message.text && (
        <div ref={messageRef} className={`px-4 py-3 rounded-lg text-sm border font-mono ${
          message.type === "success"
            ? "bg-rust-500/10 text-rust-400 border-rust-500/20"
            : "bg-danger-500/10 text-danger-400 border-danger-500/20"
        }`} role="alert">{message.text}</div>
      )}

      {/* Status header */}
      <div className="bg-dark-800 border border-dark-600 rounded-lg p-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-medium text-dark-100">Recovery access</h3>
              <span className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded ${
                data.enabled ? "bg-rust-500/15 text-rust-400" : "bg-dark-600 text-dark-300"
              }`}>{data.enabled ? "Enabled" : "Disabled"}</span>
              <span className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded ${
                data.managed ? "bg-accent-500/15 text-accent-400" : "bg-dark-600 text-dark-300"
              }`}>{data.managed ? "Managed by the panel" : "Not managed by the panel"}</span>
            </div>
            <p className="text-xs text-dark-300 mt-1">
              Read-only SSH account that an external NAS (Synology Active Backup for Business...)
              uses to pull this server's backups with rsync.
            </p>
            <p className="text-xs text-dark-200 mt-2 font-mono">
              Last pull:{" "}
              {data.last_pull ? (
                <span title={`${formatDate(data.last_pull.at)}\n${data.last_pull.command}`} className="text-dark-50 cursor-help">
                  {timeAgo(data.last_pull.at)}
                </span>
              ) : (
                <span className="text-dark-400">none</span>
              )}
            </p>
            {data.last_pull && (
              <p className="text-[10px] text-dark-400 font-mono mt-0.5 break-all">{data.last_pull.command}</p>
            )}
            {stale && (
              <p className="text-xs text-warn-400 mt-2" role="status">
                {data.last_pull
                  ? `No pull for more than ${data.alert_after_hours} h: check the task on the NAS.`
                  : "No pull recorded yet: check the task on the NAS."}
              </p>
            )}
          </div>
          {(data.enabled || data.managed) && (
            <button onClick={() => setPending("disable")} disabled={busy || legacyPending} className={`${BTN_DANGER} shrink-0`}>
              Disable access
            </button>
          )}
        </div>
      </div>

      {/* Legacy banner */}
      {legacyPending && (
        <div className="px-4 py-3 rounded-lg border bg-warn-500/10 border-warn-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3" role="status">
          <p className="text-sm text-warn-400">
            A hand-made setup of this access was found on the server. Adopt it so that the panel manages it:
            its current settings (account, paths) are taken over and the password is kept.
            Until it is adopted, it cannot be changed here.
          </p>
          <button onClick={() => setPending("adopt")} disabled={busy} className={`${BTN_PRIMARY} shrink-0`}>
            Adopt into the panel
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Configuration */}
        <form
          className={`${CARD} space-y-4`}
          onSubmit={e => { e.preventDefault(); void save(); }}
          aria-label="Recovery access configuration"
        >
          <fieldset disabled={legacyPending || busy} className="space-y-4 disabled:opacity-60">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium text-dark-100">Configuration</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-dark-200">Access enabled</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.enabled}
                  aria-label="Access enabled"
                  onClick={() => set({ enabled: !form.enabled })}
                  className={`shrink-0 relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    form.enabled ? "bg-rust-500" : "bg-dark-600"
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    form.enabled ? "translate-x-6" : "translate-x-1"
                  }`} />
                </button>
              </div>
            </div>

            <div>
              <label className={LABEL} htmlFor="ra-username">Username</label>
              <input id="ra-username" value={form.username} onChange={e => set({ username: e.target.value })}
                placeholder="nas-pull" autoComplete="off" spellCheck={false} className={INPUT} />
            </div>

            <div>
              <span className={LABEL}>Exposed paths (read-only)</span>
              <div className="space-y-2">
                {form.paths.map((p, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex gap-2">
                      <input aria-label={`Path name ${i + 1}`} value={p.name} placeholder="data"
                        onChange={e => set({ paths: form.paths.map((q, j) => j === i ? { ...q, name: e.target.value } : q) })}
                        spellCheck={false} className={`${INPUT} w-1/3`} />
                      <input aria-label={`Path on the server ${i + 1}`} value={p.host_path} placeholder="/var/backups/dockpanel"
                        onChange={e => set({ paths: form.paths.map((q, j) => j === i ? { ...q, host_path: e.target.value } : q) })}
                        spellCheck={false} className={INPUT} />
                      <button type="button" aria-label={`Remove path ${i + 1}`}
                        onClick={() => set({ paths: form.paths.filter((_, j) => j !== i) })}
                        className={BTN_DANGER}>Remove</button>
                    </div>
                    <p className="text-[10px] text-dark-300 font-mono">
                      visible from the NAS as /{p.name.trim() || "<name>"}
                      {i === 0 && " - starting directory of the session"}
                    </p>
                  </div>
                ))}
                <button type="button" onClick={() => set({ paths: [...form.paths, { name: "", host_path: "" }] })}
                  className={BTN_SECONDARY}>Add a path</button>
              </div>
            </div>

            <div>
              <span className={LABEL}>Allowed IP addresses</span>
              <div className="space-y-2">
                {form.allowedIps.map((ip, i) => (
                  <div key={i} className="flex gap-2">
                    <input aria-label={`Allowed IP address ${i + 1}`} value={ip} placeholder="203.0.113.10 or 10.0.0.0/24"
                      onChange={e => set({ allowedIps: form.allowedIps.map((q, j) => j === i ? e.target.value : q) })}
                      spellCheck={false} className={INPUT} />
                    <button type="button" aria-label={`Remove address ${i + 1}`}
                      onClick={() => set({ allowedIps: form.allowedIps.filter((_, j) => j !== i) })}
                      className={BTN_DANGER}>Remove</button>
                  </div>
                ))}
                {form.allowedIps.filter(ip => ip.trim() !== "").length === 0 && (
                  <p className="text-xs text-warn-400" role="status">
                    Any IP address can try to log in. Enter the NAS's public address to restrict
                    access.
                  </p>
                )}
                <button type="button" onClick={() => set({ allowedIps: [...form.allowedIps, ""] })}
                  className={BTN_SECONDARY}>Add an address</button>
              </div>
            </div>

            <div>
              <label className={LABEL} htmlFor="ra-keys">SSH public keys (one per line)</label>
              {data.ssh_keys.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {data.ssh_keys.map(k => (
                    <li key={k.fingerprint} className="text-[11px] font-mono text-dark-200 break-all">
                      {k.fingerprint}{k.comment && <span className="text-dark-400"> {k.comment}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <textarea id="ra-keys" rows={3} value={form.keysText} onChange={e => set({ keysText: e.target.value })}
                placeholder="ssh-ed25519 AAAA... nas@synology" spellCheck={false} className={INPUT} />
              <p className="text-[10px] text-dark-300 mt-1 font-mono">
                The keys entered here replace the installed ones. The panel only shows their fingerprints:
                to keep an existing key, paste it here again.
              </p>
            </div>

            <div>
              <label className={LABEL} htmlFor="ra-alert">Alert if no pull for (hours)</label>
              <input id="ra-alert" inputMode="numeric" value={form.alertHours}
                onChange={e => set({ alertHours: e.target.value })} placeholder="no alert" className={`${INPUT} max-w-[12rem]`} />
              <p className="text-[10px] text-dark-300 mt-1 font-mono">Empty = no alert.</p>
            </div>

            <div className="flex justify-end pt-1">
              <button type="submit" className={BTN_PRIMARY}>{busy ? "Saving..." : "Save"}</button>
            </div>
          </fieldset>
        </form>

        <div className="flex flex-col gap-4">
          {/* Password */}
          <div className={CARD}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-medium text-dark-100">Password</h3>
              <span className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded ${pwBadge.cls}`}>{pwBadge.label}</span>
            </div>
            <p className="text-xs text-dark-300 mb-3">
              Active Backup for Business logs in with a password. The panel neither stores nor shows it:
              it is passed straight to the system.
            </p>
            {data.allowed_ips.length === 0 && (data.password_status === "set" || pw !== "") && (
              <p className="text-xs text-warn-400 mb-3" role="status">
                No IP restriction is set: this password can be tried from any address. Enter the NAS's
                public address in the configuration.
              </p>
            )}
            <form onSubmit={e => void setPassword(e)} className="space-y-2" aria-label="Set the password">
              <fieldset disabled={legacyPending || busy} className="space-y-2 disabled:opacity-60">
                <input type="password" aria-label="New password" placeholder="New password"
                  autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} className={INPUT} />
                <input type="password" aria-label="Confirm the password" placeholder="Confirm the password"
                  autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} className={INPUT} />
                <div className="flex justify-end gap-2">
                  {data.password_status === "set" && (
                    <button type="button" onClick={() => setPending("lock")} className={BTN_DANGER}>Lock</button>
                  )}
                  <button type="submit" className={BTN_PRIMARY}>Set password</button>
                </div>
              </fieldset>
            </form>
          </div>

          {/* Connection help */}
          <div className={CARD}>
            <h3 className="text-sm font-medium text-dark-100 mb-3">Settings to enter on the NAS</h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs font-mono">
              <dt className="text-dark-300">Server</dt>
              <dd className="text-dark-50 break-all">{host || "(server address)"}</dd>
              <dt className="text-dark-300">Port</dt>
              <dd className="text-dark-50">22</dd>
              <dt className="text-dark-300">User</dt>
              <dd className="text-dark-50">{data.username || form.username}</dd>
              <dt className="text-dark-300">Authentication</dt>
              <dd className="text-dark-50">{data.password_status === "set" ? "password or SSH key" : "SSH key"}</dd>
              <dt className="text-dark-300">Source folder</dt>
              <dd className="text-dark-50">{nasPath}</dd>
            </dl>
            <p className="text-[10px] text-dark-300 mt-3 font-mono">
              In Active Backup for Business: a "File Server" task, rsync type, read-only mode
              (the server refuses any write or delete).
            </p>
          </div>
        </div>
      </div>

      {/* Recent events */}
      <div className="bg-dark-800 border border-dark-600 rounded-lg p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-medium text-dark-100">Recent events</h3>
          <button onClick={() => void load()} disabled={busy} className={BTN_SECONDARY}>Refresh</button>
        </div>
        {data.recent_events.length === 0 ? (
          <p className="text-xs text-dark-400 font-mono">No events.</p>
        ) : (
          <ul className="space-y-1 max-h-80 overflow-y-auto">
            {[...data.recent_events]
              .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
              .map((ev, i) => (
                <li key={`${ev.at}-${i}`} className="text-[11px] font-mono flex gap-3">
                  <span className="text-dark-400 shrink-0" title={ev.at}>{formatDate(ev.at)}</span>
                  <span className="text-dark-100 break-all">{ev.message}</span>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
