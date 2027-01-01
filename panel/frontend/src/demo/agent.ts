// What the agent would answer: the live side of the demo server. Invented data.
type Any = Record<string, unknown>;
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const wave = (base: number, amp: number, sec: number) => base + amp * Math.sin(Date.now() / 1000 / sec) + Math.random() * amp * 0.4;
const pad = (n: number) => String(n).padStart(2, "0");
const two = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const table = (columns: string[], rows: unknown[][]) => ({
  columns, rows: rows.map((r) => r.map(String)), row_count: rows.length, execution_time_ms: 3, truncated: false,
});

const boot = Date.now() - 37 * 86_400_000;
export const system = () => ({
  cpu_count: 6, cpu_usage: +wave(14, 6, 9).toFixed(1), cpu_model: "AMD EPYC 7543P", cpu_temp: null, mem_total_mb: 12288,
  mem_used_mb: Math.round(wave(5060, 90, 40)), mem_usage_pct: +wave(41, 0.8, 40).toFixed(1), swap_total_mb: 2048, swap_used_mb: 96,
  disk_total_gb: 193, disk_used_gb: 71, disk_usage_pct: 36.8, uptime_secs: Math.round((Date.now() - boot) / 1000), hostname: "web-01",
  os: "Linux (Ubuntu 24.04)", kernel: "6.8.0-151-generic", load_avg_1: +wave(0.7, 0.3, 20).toFixed(2), load_avg_5: 0.68, load_avg_15: 0.61, process_count: 214,
});
export const processes = () => [["mariadbd", 4.1, 912], ["php-fpm8.4", 3.2, 486], ["node", 1.9, 312], ["postgres", 1.1, 268], ["nextcloud", 0.9, 401], ["apache2", 0.6, 142], ["nginx", 0.5, 88], ["dockerd", 0.4, 121]]
  .map(([name, c, m], i) => ({ pid: 1180 + i * 137, name, cpu_pct: +wave(c as number, 0.5, 5 + i).toFixed(1), mem_mb: m }));
export const network = () => {
  const s = (Date.now() - boot) / 1000;
  return [{ name: "eth0", rx_bytes: Math.round(s * 41_000), tx_bytes: Math.round(s * 97_000), rx_rate: Math.round(wave(52_000, 20_000, 7)), tx_rate: Math.round(wave(128_000, 60_000, 8)) }];
};

const paths = ["/", "/shop/", "/product/blue-mug/", "/cart/", "/wp-content/themes/example/style.css", "/product/linen-bag/", "/blog/", "/contact/"];
const visitors = ["198.51.100.24", "198.51.100.81", "192.0.2.14", "192.0.2.77", "198.51.100.140"];
export const accessLine = (domain: string, t = Date.now()) => {
  const i = Math.floor(t / 977), d = new Date(t);
  return `${visitors[i % 5]} - - [${d.toUTCString().slice(5, 25).replace(/ /g, "/").replace(/\/(\d\d:)/, ":$1")} +0000] "GET ${paths[i % 8]} HTTP/2.0" ${i % 29 === 0 ? 404 : 200} ${1800 + (i * 7919) % 48000} "https://${domain}/" "Mozilla/5.0"`;
};
const access = (domain: string, n = 100) => Array.from({ length: n }, (_, i) => accessLine(domain, Date.now() - (n - i) * 9_300)).join("\n");

const app = (container_id: string, name: string, template: string, image: string, port: number, domain: string | null, health: string | null) =>
  ({ container_id, name: `dockpanel-app-${name}`, template, status: "running", port, domain, ssl: !!domain, health, image, volumes: [`/var/lib/dockpanel/apps/${name}:/data`], stack_id: null });
export const apps = [
  app("8d1f0a6b2c11", "nextcloud", "nextcloud", "nextcloud:30", 8082, "files.example.com", "healthy"),
  app("51c7e9ab0342", "status", "uptime-kuma", "louislam/uptime-kuma:1", 3001, "up.example.net", "healthy"),
  app("b90e77d2f6a8", "cache", "redis", "redis:7-alpine", 6379, null, null),
  app("2f6bd1c8e450", "notes", "memos", "neosmemo/memos:stable", 5230, "notes.example.com", "healthy"),
];

const php = ["8.5", "8.4", "8.3", "8.2", "8.1"].map((version, i) => ({ version, installed: i === 1 || i === 2, fpm_running: i === 1 || i === 2, socket: `/run/php/php${version}-fpm.sock` }));
const ini: Record<string, string> = { memory_limit: "256M", max_execution_time: "60", max_input_time: "60", upload_max_filesize: "64M", post_max_size: "72M", display_errors: "Off", error_reporting: "E_ALL & ~E_DEPRECATED", "date.timezone": "Europe/Paris" };
const plugins = [["woocommerce", "WooCommerce", "9.4.2"], ["example-seo", "Example SEO", "4.1.0"], ["example-forms", "Example Forms", "2.4.0"], ["cache-helper", "Cache Helper", "1.8.1"]];
const service = { installed: true, running: true, active: true, supported: true, version: null };
const records = (zone: string) => {
  const r = (type: string, name: string, content: string, priority?: number) => ({ id: `${type}-${name}-${content}`.slice(0, 60), type, name, content, ttl: 3600, ...(priority ? { priority } : {}) });
  const ip = zone === "example.org" ? "203.0.113.12" : "203.0.113.10";
  return [r("SOA", zone, `ns1.example.net hostmaster.${zone} 2026122701 10800 3600 604800 3600`), r("NS", zone, "ns1.example.net"), r("NS", zone, "ns2.example.net"), r("A", zone, ip), r("A", `www.${zone}`, ip),
    ...(zone === "example.com" ? [r("A", `shop.${zone}`, "203.0.113.11"), r("A", `blog.${zone}`, ip), r("A", `api.${zone}`, ip), r("A", `mail.shop.${zone}`, "203.0.113.11"), r("MX", `shop.${zone}`, `mail.shop.${zone}`, 10), r("TXT", `shop.${zone}`, "\"v=spf1 ip4:203.0.113.11 -all\"")] : []),
    ...(zone === "example.org" ? [r("A", `docs.${zone}`, ip), r("MX", zone, `mail.${zone}`, 10), r("TXT", zone, "\"v=spf1 ip4:203.0.113.12 -all\""), r("TXT", `_dmarc.${zone}`, "\"v=DMARC1; p=quarantine\"")] : []),
    ...(zone === "example.net" ? [r("A", `app.${zone}`, ip), r("A", `up.${zone}`, ip)] : [])];
};
const tables: Record<string, [string, unknown[][]]> = {
  orders: ["id,customer,total,status,created_at", [[1042, "Anna Martin", "48.00", "paid", "today"], [1041, "Louis Petit", "19.50", "shipped", "yesterday"], [1040, "Emma Leroy", "112.00", "shipped", "yesterday"]]],
  products: ["id,name,price,stock", [[1, "Blue mug", "12.00", 84], [2, "Linen bag", "24.00", 31], [3, "Notebook", "9.50", 210]]],
  customers: ["id,name,email", [[7, "Anna Martin", "anna@example.com"], [8, "Louis Petit", "louis@example.net"]]],
  settings: ["name,value", [["currency", "EUR"], ["language", "en"]]],
};
export function query(sql: string) {
  const name = Object.keys(tables).find((t) => new RegExp(`\\b${t}\\b`, "i").test(sql));
  if (!/^\s*(select|show|describe|explain)\b/i.test(sql)) return null;
  return name ? table(tables[name][0].split(","), tables[name][1]) : table(["tables"], Object.keys(tables).map((t) => [t]));
}
const files = (dir: string) => {
  const f = (name: string, size: number, is_dir = false, min = 4000) => ({ name, is_dir, size, modified: ago(min) });
  return /public/.test(dir)
    ? [f("assets", 0, true), f("wp-content", 0, true), f("wp-includes", 0, true), f(".htaccess", 523), f("index.php", 405), f("robots.txt", 67), f("wp-config.php", 3120)]
    : [f("logs", 0, true, 3), f("public", 0, true), f("README.txt", 214)];
};
const list = (n: number, f: (i: number) => unknown) => Array.from({ length: n }, (_, i) => f(i));
const since = (m: number) => { const d = new Date(Date.now() - m * 60_000); return `${d.toDateString().slice(4, 10)} ${two(d)}`; };

type Site = { id: string; domain: string; runtime: string; php_preset: string | null };
/** Answers a read, or undefined when this is not one of the agent's. */
export function agentGet(path: string, q: URLSearchParams, sites: Site[], zones: { id: string; domain: string }[], db: { id: string; name: string }[]): unknown {
  const fixed: Record<string, () => unknown> = {
    "/system/info": system, "/system/processes": processes, "/system/network": network,
    "/system/disk-io": () => ({ read_bytes_sec: Math.round(wave(210_000, 150_000, 6)), write_bytes_sec: Math.round(wave(640_000, 380_000, 5)) }),
    "/system/updates/count": () => ({ count: 4, security: 1, reboot_required: false }),
    "/system/updates": () => [["curl", "8.5.0-2ubuntu10.6", "8.5.0-2ubuntu10.7", true], ["tzdata", "2026c-0ubuntu0.24.04", "2026d-0ubuntu0.24.04", false], ["rsync", "3.2.7-1ubuntu1.2", "3.2.7-1ubuntu1.3", false], ["git", "1:2.43.0-1ubuntu7.3", "1:2.43.0-1ubuntu7.4", false]].map(([name, current_version, new_version, security]) => ({ name, current_version, new_version, repo: security ? "noble-security" : "noble-updates", security })),
    "/auto-updates/status": () => ({ installed: true, enabled: true }),
    "/dashboard/docker": () => ({ running: apps.length + 4, stopped: 0, total: apps.length + 4 }),
    "/dashboard/metrics-history": () => ({ points: list(96, (i) => { const d = new Date(Date.now() - (95 - (i as number)) * 900_000); const h = d.getHours(); return { time: `${pad(h)}:${pad(d.getMinutes())}`, cpu: +(9 + 9 * Math.sin((h - 7) / 24 * 6.28) + (i * 37 % 7) + (h === 3 ? 31 : 0)).toFixed(1), mem: +(40 + 2 * Math.sin(i / 11)).toFixed(1), disk: +(36.6 + i * 0.002).toFixed(1) }; }) }),
    "/settings/health": () => ({ agent: "ok", db: "ok", uptime: "37d 0h" }),
    "/settings/export": () => ({ settings: {} }),
    "/agent/recommendations": () => ({ recommendations: [{ severity: "info", message: "Root can still sign in over SSH with a key", action: "security" }] }),
    "/agent/diagnostics": () => ({ findings: [{ id: "ssh-root", category: "security", severity: "warning", title: "Root login over SSH", description: "Root can sign in with a key. A normal account with sudo is safer.", fix_available: true, fix_id: "ssh-root" }, { id: "logs", category: "disk", severity: "info", title: "Logs take 412 MB", description: "They are rotated every day.", fix_available: false, fix_id: null }], summary: { critical: 0, warning: 1, info: 1, total: 2 } }),
    "/apps": () => apps,
    "/apps/gpu-info": () => ({ available: false, gpus: [], gpu_count: 0, nvidia_toolkit_installed: false, processes: [] }),
    "/apps/registries": () => ({ registries: ["ghcr.io"] }),
    "/apps/updates": () => ({ updates: apps.map((a, i) => ({ container_id: a.container_id, update_available: i === 1 })), updates_available: 1 }),
    "/apps/images": () => ({ images: [["nextcloud", "30", "1.31GB"], ["louislam/uptime-kuma", "1", "446MB"], ["neosmemo/memos", "stable", "71MB"], ["redis", "7-alpine", "41MB"], ["tasks", "4be81c2", "188MB"], ["postgres", "16-alpine", "274MB"]].map(([repository, tag, size], i) => ({ repository, tag, id: `sha256:${(i + 3).toString(16).repeat(12)}`, size, created: ago(9000 * (i + 1)) })) }),
    "/php/versions": () => ({ versions: php }),
    "/databases/local/status": () => ({ installed: true, running: true, version: "11.4.9", socket: "/run/mysqld/mysqld.sock", bind: "127.0.0.1", supports_uca1400: true, databases: 1, sql_mode: null, sql_mode_effective: "STRICT_TRANS_TABLES" }),
    "/ftp/status": () => ({ supported: true, unsupported_reason: null, installed: true, running: true, cert: { kind: "letsencrypt", subject: "web-01.example.net", expires_at: new Date(Date.now() + 61 * 86_400_000).toISOString() }, ports: { control: 21, passive_min: 12000, passive_max: 12100 }, firewall: "open", fail2ban_jail: true, users: 1 }),
    "/git-deploys/linkable-services": () => [{ app_name: "cache", container_name: "dockpanel-app-cache", template: "redis", status: "running" }],
    "/logs": () => access("shop.example.com").split("\n"), "/logs/search": () => access("shop.example.com", 400).split("\n").filter((l) => l.includes(q.get("pattern") ?? "")).slice(0, 100),
    "/logs/docker": () => ({ containers: apps.map((a) => a.name) }),
    "/logs/sizes": () => ({ total_mb: 412, files: [["/var/log/nginx/access.log", "nginx access", 188], ["/var/log/syslog", "syslog", 121], ["/var/log/mail.log", "mail", 64], ["/var/log/auth.log", "auth", 39]].map(([path, label, size_mb]) => ({ path, label, size_mb })), logrotate: true }),
    "/logs/stats": () => ({ requests_total: 48213, errors_5xx: 12, status_breakdown: { "200": 45102, "301": 1894, "404": 1205, "502": 12 }, top_urls: paths.slice(0, 6).map((url, i) => ({ url, count: 9800 - i * 1430 })) }),
    "/system-logs": () => [], "/system-logs/count": () => ({ error: 0, warning: 0, info: 0 }),
    "/mail/status": () => ({ installed: true, running: true, configured: true, postfix: service, dovecot: service, opendkim: service }),
    "/mail/logs": () => ({ stats: { sent: 312, received: 544, bounced: 3, rejected: 71 }, recent: list(12, (i) => ({ time: since((i as number) * 7 + 1), from: "orders@shop.example.com", to: `customer${i}@example.net`, status: i === 7 ? "bounced" : "sent", message: i === 7 ? "550 no such user" : "250 2.0.0 Ok: queued", message_id: `demo${i}` })) }),
    "/mail/queue": () => ({ count: 0, queue: [] }),
    "/mail/relay/status": () => ({ configured: false, relayhost: "", legacy: false }),
    "/mail/rspamd/status": () => ({ installed: true, running: true }),
    "/mail/webmail/status": () => ({ installed: true, running: true, port: 8888, mail_host: "host.docker.internal", expected_mail_host: "host.docker.internal", mail_host_ok: true }),
    "/mail/rate-limit/status": () => ({ configured: true, rate: "200/hour" }),
    "/mail/tls/status": () => ({ inbound_tls: "may", outbound_tls: "may", inbound_enforced: false, outbound_enforced: false }),
    "/mail/storage": () => ({ accounts: [["orders@shop.example.com", 812], ["support@shop.example.com", 2340], ["hello@example.org", 96], ["anna@example.org", 1210]].map(([email, mb]) => ({ email, mb, bytes: (mb as number) * 1048576 })) }),
    "/mail/backups": () => ({ backups: [], files: [] }),
    "/mail/blacklist-check": () => ({ checked_count: 4, clean: true, ip: "203.0.113.11", listed_count: 0, status: "clean", total_count: 4, results: [["Spamhaus", "zen.spamhaus.org"], ["SpamCop", "bl.spamcop.net"], ["Barracuda", "b.barracudacentral.org"], ["PSBL", "psbl.surriel.com"]].map(([name, rbl]) => ({ name, rbl, checked: true, listed: false })) }),
    "/recovery-access": () => ({ enabled: true, managed: true, legacy_detected: false, username: "nas-pull", paths: [{ name: "backups", host_path: "/var/backups/dockpanel" }], allowed_ips: ["198.51.100.24"], password_status: "locked", ssh_keys: [{ type: "ssh-ed25519", fingerprint: "SHA256:demo", comment: "office-nas" }], alert_after_hours: 36, last_pull: { at: ago(410), command: "rsync" }, recent_events: [] }),
    "/security/overview": () => ({ firewall_active: true, firewall_rules_count: 6, fail2ban_running: true, fail2ban_banned_total: 7, ssh_port: 22, ssh_password_auth: false, ssh_root_login: true, ssl_certs_count: 8 }),
    "/security/firewall": () => ({ active: true, default_policy: "deny", rules: ["22/tcp", "80/tcp", "443/tcp", "25/tcp", "465/tcp", "993/tcp"].map((to, i) => ({ number: i + 1, to, action: "ALLOW IN", from: "Anywhere" })) }),
    "/security/fail2ban": () => ({ running: true, jails: [["sshd", 5], ["nginx-http-auth", 0], ["nginx-limit-req", 1], ["postfix", 1], ["dovecot", 0]].map(([name, banned_count]) => ({ name, banned_count })) }),
    "/security/panel-jail/status": () => ({ active: true }),
    "/security/login-audit": () => ({ panel: [["login", true, "demo@example.com", "198.51.100.24", false, 120], ["login_failed", false, "admin@example.com", "192.0.2.77", true, 540]].map(([action, success, user, ip, unknown_user, m]) => ({ time: ago(m as number), action, success, user, ip, unknown_user })), ssh: [[true, "deploy", "198.51.100.24", "publickey", 190], [false, "root", "192.0.2.14", "password", 300], [false, "test", "192.0.2.77", "password", 322]].map(([success, user, ip, method, m]) => ({ time: since(m as number), user, ip, method, success, server_name: "web-01" })), ssh_partial: false, ssh_servers: [], ssh_servers_total: 1, ssh_servers_reached: 1, ssh_servers_unreachable: 0, ssh_unreachable_servers: [], ssh_unreachable_names: [], panel_query_failed: false }),
    "/server-ips/discover": () => ["203.0.113.10", "203.0.113.11", "203.0.113.12"].map((ip, i) => ({ ip, prefix: 24, interface: "eth0", managed: i > 0, primary: i === 0 })),
    "/services/install-status": () => Object.fromEntries(["php", "certbot", "ufw", "fail2ban", "powerdns", "redis", "apache", "nodejs", "composer", "sshpass", "waf", "cloudflared"].map((s) => [s, s === "cloudflared" ? { installed: false, running: false, supported: true } : service])),
    "/ssh-keys": () => ({ keys: [{ type: "ssh-ed25519", fingerprint: "SHA256:demo-key", comment: "demo@laptop", key: "ssh-ed25519 (not shown in the demo)" }] }),
    "/ssl/profiles": () => ({ profiles: [{ name: "classic", description: "90 days" }, { name: "shortlived", description: "6 days" }], default: "classic" }),
    "/web-stats/status": () => ({ supported: true, unsupported_reason: null, installed: true, version: "1.9.3", geoip: { present: true, updated_at: ago(9000), error: null }, running: null, sites: 6, data_bytes: 48_200_000 }),
    "/antivirus/status": () => ({ supported: true, unsupported_reason: null, installed: true, running: true, responding: true, version: "1.4.3", signatures: { version: 27900, updated_at: ago(140) }, memory_bytes: 1_240_000_000, total_ram_bytes: 12_884_901_888, mail: { enabled: true, rspamd_installed: true, mail_installed: true }, install_job: null, schedule: { enabled: true, hour: 2, interval_days: 1, last_run_at: ago(700) } }),
    "/antivirus/quarantine": () => [],
    "/antivirus/site-status": () => ({ installed: true, responding: true, last_scan: null, open_detections: 0 }),
    "/preflight/dns": () => ({ key: "dns", state: "satisfied", severity: "info", title: "The domain points here", detail: "203.0.113.10", observed: ["203.0.113.10"] }),
    "/telemetry/preview": () => ({ note: "Nothing is sent from this demo." }),
    "/terminal/user/accounts": () => [],
    "/terminal/token": () => ({ token: "demo", domain: q.get("site_id") ? sites.find((s) => s.id === q.get("site_id"))?.domain ?? null : null }),
    "/logs/stream/token": () => ({ token: "demo", type: q.get("type") ?? "nginx_access" }),
    "/auth/sessions": () => ({ sessions: [{ id: "demo", created_at: ago(120), last_seen_at: ago(0), ip_address: "198.51.100.24", user_agent: navigator.userAgent, is_current: true, impersonator_email: null }] }),
    "/wordpress/sites": () => sites.filter((s) => s.php_preset === "wordpress").map((s, i) => ({ site_id: s.id, domain: s.domain, wp_version: i ? "6.9.1" : "6.9", update_available: !i, vulns: 0, critical_vulns: 0 })),
    "/backup-orchestrator/storage-history": () => list(30, (i) => { const mb = 71_000 + (i as number) * 320; return { date: new Date(Date.now() - (29 - (i as number)) * 86_400_000).toISOString().slice(0, 10), total_mb: mb, total_bytes: mb * 1048576 }; }),
    "/backup-orchestrator/verifications": () => sites.map((s, i) => ({ id: `v${i}`, backup_type: "site", backup_id: s.id, server_id: null, status: "passed", checks_run: 5, checks_passed: 5, details: [], error_message: null, duration_ms: 1900 + i * 240, started_at: ago(640 + i), completed_at: ago(640 + i), created_at: ago(640 + i) })),
    "/backup-orchestrator/policies/targets": () => ({ server_id: "", targets: [["nextcloud", 9_120_000_000], ["status", 24_100_000]].map(([n, b]) => ({ key: `volume:${n}_data`, kind: "volume", owner_name: n, slug: n, volume_name: `${n}_data`, source_path: null, app_type: n, last_archive_bytes: b, last_archive_at: ago(680) })), invalid: [] }),
  };
  if (fixed[path]) return fixed[path]();

  let m = path.match(/^\/apps\/([^/]+)\/(.+)$/);
  if (m) {
    const a = apps.find((x) => x.container_id === m![1] || x.name === m![1]) ?? apps[0];
    const sub: Record<string, () => unknown> = {
      stats: () => ({ cpu_percent: `${wave(2, 1.5, 6).toFixed(2)}%`, memory_usage: `${Math.round(wave(240, 20, 9))}MiB / 11.7GiB`, memory_percent: "2.01%", network_io: "1.2GB / 3.4GB", block_io: "210MB / 88MB", pids: "24" }),
      logs: () => ({ logs: list(40, (i) => `${ago(40 - (i as number))} ${a.template} ${i % 9 === 0 ? "scheduled job finished" : "GET /health 200 2ms"}`).join("\n") }),
      env: () => ({ env: [{ key: "TZ", value: "Europe/Paris" }, { key: "LOG_LEVEL", value: "info" }] }),
      volumes: () => ({ volumes: [{ source: a.volumes[0].split(":")[0], destination: "/data", type: "bind", size_bytes: 241_000_000, size_mb: 230, listing: "config\ndata\nlogs" }] }),
      "shell-info": () => ({ has_bash: false, has_sh: true }),
      "sleep-config": () => ({ auto_sleep_enabled: false, sleep_after_minutes: 30 }),
      "ollama/models": () => ({ models: [] }), sbom: () => ({ spdxVersion: "SPDX-2.3", name: a.image, packages: [] }),
    };
    return sub[m[2]]?.();
  }
  m = path.match(/^\/php\/(ini|extensions)\/(.+)$/);
  if (m) return m[1] === "extensions" ? { installed: ["curl", "gd", "intl", "mbstring", "mysql", "redis", "xml", "zip"], available: ["imagick", "ldap", "pgsql", "soap"] } : { version: m[2], path: `/etc/php/${m[2]}/fpm/php.ini`, content: Object.entries(ini).map(([k, v]) => `${k} = ${v}`).join("\n") + "\n", values: ini };
  m = path.match(/^\/logs\/(docker|service)\/(.+)$/);
  if (m) { const s = m[2]; return { logs: list(60, (i) => `${since(60 - (i as number))} web-01 ${s}[812]: ${i % 13 === 0 ? "reloaded configuration" : "ready"}`).join("\n"), lines: 60 }; }
  m = path.match(/^\/security\/fail2ban\/.+\/banned$/);
  if (m) return { ips: ["192.0.2.14", "192.0.2.77"] };
  m = path.match(/^\/dns\/zones\/([^/]+)\/records$/);
  if (m) { const list_ = records(zones.find((z) => z.id === m![1])?.domain ?? "example.com"); return { records: list_, count: list_.length }; }
  m = path.match(/^\/git-deploys\/[^/]+\/logs$/);
  if (m) return { logs: list(30, (i) => `${ago(30 - (i as number))} GET /api/tasks 200 ${3 + (i as number) % 9}ms`).join("\n") };
  m = path.match(/^\/secrets\/vaults\/[^/]+\/secrets\/[^/]+\/versions$/);
  if (m) return [3, 2, 1].map((version) => ({ id: `v${version}`, version, changed_by: "demo@example.com", change_type: version === 1 ? "create" : "update", created_at: ago(20_000 * (4 - version)) }));

  m = path.match(/^\/databases\/([^/]+)\/(.+)$/);
  if (m) {
    const name = db.find((d) => d.id === m![1])?.name ?? "shop";
    if (m[2] === "tables") return table(["table_name", "row_count"], Object.entries(tables).map(([t, [, r]]) => [t, r.length]));
    if (m[2] === "foreign-keys") return table(["table_name", "column_name", "foreign_table", "foreign_column"], [["orders", "customer", "customers", "id"]]);
    if (m[2] === "schema-overview") return { tables: table(["table_name", "column_count"], Object.entries(tables).map(([t, [c]]) => [t, c.split(",").length])), foreign_keys: table(["table_name", "column_name", "foreign_table", "foreign_column"], [["orders", "customer", "customers", "id"]]) };
    if (m[2] === "dumps") return [{ filename: `${name}-before-upgrade.sql.gz`, size_bytes: 18_400_000, created_at: ago(30_000) }];
    if (m[2].startsWith("tables/")) { const t = tables[m[2].slice(7)] ?? tables.orders; return table(["column_name", "data_type", "is_nullable", "column_default"], t[0].split(",").map((c, i) => [c, i ? "varchar" : "int", i ? "YES" : "NO", ""])); }
    if (m[2].startsWith("indexes/")) return table(["index_name", "column_name", "non_unique"], [["PRIMARY", "id", 0]]);
  }

  m = path.match(/^\/sites\/([^/]+)\/(.+)$/);
  if (m) {
    const s = sites.find((x) => x.id === m![1]); if (!s) return undefined;
    const wp = s.php_preset === "wordpress";
    const sub: Record<string, () => unknown> = {
      health: () => ({ healthy: true, status: 200, response_time_ms: 84, error: null }),
      "access-info": () => ({ username: s.domain.replace(/\W/g, "_").slice(0, 24), sftp: { port: 22, ports: [22], password_login: true, error: null }, ftps: { installed: true, running: true, allowed: true, port: 21, passive_min: 12000, passive_max: 12100, cert_hostname: "web-01.example.net", cert_kind: "letsencrypt" } }),
      "access-logs": () => ({ logs: access(s.domain) }), "php-errors": () => ({ logs: "" }), logs: () => access(s.domain).split("\n"), "logs/search": () => access(s.domain, 400).split("\n").filter((l) => l.includes(q.get("pattern") ?? "")).slice(0, 100),
      aliases: () => ({ aliases: [] }), redirects: () => ({ redirects: [{ source: "/old-page", target: "/", type: "301" }] }), "password-protect": () => ({ paths: [], users: [] }),
      env: () => ({ vars: s.runtime === "node" ? [{ key: "NODE_ENV", value: "production" }] : [] }), "deploy/releases": () => [],
      stats: () => ({ requests: 18240, unique_ips: 1932, bandwidth_mb: "2210.4", top_pages: paths.slice(0, 5).map((p, i) => ({ path: p, count: 4100 - i * 640 })), status_codes: { "200": 17120, "301": 610, "404": 510 } }),
      "bandwidth-usage": () => ({ used_bytes_this_month: 41_800_000_000, year_month: new Date().toISOString().slice(0, 7), quota_mb: null, suspended_at: null, history: [] }),
      "stats/state": () => ({ installed: true, updated_at: ago(24), error: null, running: false }),
      "waf/logs": () => ({ events: [{ timestamp: ago(44), client_ip: "192.0.2.77", uri: "/?id=1%27%20OR%201=1", rule_message: "SQL Injection Attack Detected", severity: "CRITICAL", action: "blocked" }] }),
      wordpress: () => (wp ? { installed: true, version: "6.9", update_available: null, auto_update: true } : { installed: false }),
      "wordpress/plugins": () => plugins.map(([name, title, version], i) => ({ name, title, version, status: "active", update: i === 2 ? "available" : "none" })),
      "wordpress/themes": () => [{ name: "example", title: "Example", status: "active", version: "3.2", update: "none" }],
      "wordpress/security-check": () => ({ checks: [["wp_config", "wp-config.php is not readable by others"], ["file_edit", "The file editor is off"], ["xmlrpc", "XML-RPC is blocked"], ["debug", "Debug mode is off"]].map(([name, label]) => ({ name, label, status: "pass", auto_fixable: false })) }),
      "wordpress/hardening-history": () => [],
      files: () => files(q.get("path") ?? "/"), "files/read": () => ({ content: "# Demo file\nThis text is invented.\n" }),
    };
    return sub[m[2]]?.();
  }
  return undefined;
}
/** A tiny shell, so that the terminal has something to say. */
export function shell(line: string): string {
  const [cmd, ...rest] = line.trim().split(/\s+/);
  const s = system();
  const out: Record<string, string> = {
    help: "This is a demo shell. Try: ls, uptime, free, df, docker ps, whoami, hostname, date, dockpanel sites",
    ls: "backups  html  php.ini-production", whoami: "root", hostname: "web-01", pwd: "/root", date: new Date().toString(), id: "uid=0(root) gid=0(root) groups=0(root)",
    uptime: ` ${two(new Date())} up 37 days,  load average: ${s.load_avg_1}, ${s.load_avg_5}, ${s.load_avg_15}`,
    free: `               total        used\nMem:           ${s.mem_total_mb}M       ${s.mem_used_mb}M\nSwap:           2048M         96M`,
    df: "Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1       193G   71G  122G  37% /",
    docker: "CONTAINER ID   IMAGE                    STATUS       NAMES\n" + apps.map((a) => `${a.container_id}   ${a.image.padEnd(24)} Up 9 days    ${a.name}`).join("\n"),
    dockpanel: rest[0] === "sites" ? "shop.example.com   php 8.4   ssl   203.0.113.11\nblog.example.com   php 8.4   ssl   203.0.113.10\ndocs.example.org   static    ssl   203.0.113.12" : "dockpanel 3.1.0-rc.15",
    echo: rest.join(" "),
  };
  return !cmd ? "" : out[cmd] ?? `${cmd}: not available in the demo (try help)`;
}
export type { Any };
