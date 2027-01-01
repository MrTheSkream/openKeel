// The online demo: the real interface with a server that lives in this page.
//
// recorded.json holds what the real API answered for a database of invented
// data; agent.ts stands in for the agent. Nothing leaves the browser and
// nothing is kept: a reload starts over. Only `vite build --mode demo` ships
// this folder (see main.tsx).
import raw from "./recorded.json?raw";
import { accessLine, agentGet, apps, network, processes, query, shell, system } from "./agent";

type Json = Record<string, unknown>;
const DAY = 86_400_000;
const REFUSED = "This is a demo: nothing runs here. Install openKeel to do it for real.";

/** The recording, moved to now: a backup made last night stays last night's. */
function load(): Record<string, unknown> {
  const delta = Date.now() - Number(/"at":(\d+)/.exec(raw)?.[1]);
  const day = (s: string) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) + Math.round(delta / DAY) * DAY).toISOString().slice(0, 10).replace(/-/g, "");
  return JSON.parse(raw
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|\+00:00)/g, (s) => new Date(Date.parse(s) + delta).toISOString())
    .replace(/([.a-z@]-)(20\d{6})([-.])/g, (_, a: string, d: string, z: string) => a + day(d) + z)
    .replace(/"time":(\d{10})\b/g, (_, t: string) => `"time":${+t + Math.round(delta / 1000)}`)).get;
}
const store = load();
localStorage.setItem("dp-onboarding-dismissed", "1");
const clone = <T,>(v: T): T => structuredClone(v);
const rows = (path: string) => (Array.isArray(store[path]) ? (store[path] as Json[]) : []);

function read(path: string, q: URLSearchParams): unknown {
  const live = agentGet(path, q, rows("/sites") as never, rows("/dns/zones") as never, rows("/databases") as never);
  if (live !== undefined) return live;
  if (path === "/notifications/unread-count") return { count: rows("/notifications").filter((n) => !n.read_at).length };
  if (path === "/notifications/summary") {
    const all = rows("/notifications"), names = [...new Set(all.map((n) => n.category))];
    const count = (l: Json[]) => ({ total: l.length, unread: l.filter((n) => !n.read_at).length });
    return { ...count(all), categories: names.map((category) => ({ category, ...count(all.filter((n) => n.category === category)) })) };
  }
  if (path === "/alerts" && q.get("status")) return rows("/alerts").filter((a) => a.status === q.get("status"));
  if (path === "/status-page/public") return statusPage();
  if (path === "/auth/export-my-data" || path === "/telemetry/export") return { note: "Invented data: there is nothing to export." };
  const runbook = path.match(/^\/alerts\/runbooks\/(.+)$/);
  if (runbook) return rows("/alerts/runbooks").find((r) => r.alert_type === runbook[1]);
  return store[path];
}

function statusPage() {
  const config = store["/status-page/config"] as Json;
  return {
    ...config, overall_status: "operational", auto_incidents: [], updated_at: new Date().toISOString(),
    components: rows("/status-page/components").map((c) => ({ id: c.id, name: c.name, description: c.description, group: c.group_name, status: "operational" })),
    incidents: rows("/incidents").map((i) => ({ ...i, updates: [...rows(`/incidents/${i.id}/updates`)].reverse() })),
  };
}

/** The few changes that make sense without a server. Undefined = refused. */
function write(method: string, path: string, body: Json): unknown {
  if (path === "/auth/login") return { user: store["/auth/me"] };
  if (path === "/auth/logout") return { ok: true };
  const sql = path.match(/^\/databases\/[^/]+\/query$/);
  if (sql) return query(String(body.sql ?? "")) ?? undefined;
  if (path.startsWith("/notifications/")) {
    const id = path.split("/")[2];
    rows("/notifications").forEach((n) => { if (id === "read-all" || n.id === id) n.read_at = new Date().toISOString(); });
    return { ok: true };
  }
  const alert = path.match(/^\/alerts\/([^/]+)\/(acknowledge|resolve)$/);
  if (alert) {
    const a = rows("/alerts").find((x) => x.id === alert[1]);
    if (a) a.status = alert[2] === "resolve" ? "resolved" : "acknowledged";
    const count = (s: string) => rows("/alerts").filter((x) => x.status === s).length;
    store["/alerts/summary"] = { firing: count("firing"), acknowledged: count("acknowledged"), resolved: count("resolved") };
    return { ok: true };
  }
  const run = path.match(/^\/apps\/([^/]+)\/(start|stop|restart)$/);
  if (run) { const a = apps.find((x) => x.container_id === run[1]); if (a) a.status = run[2] === "stop" ? "exited" : "running"; return { success: true }; }
  if (method === "DELETE") {
    const cut = path.lastIndexOf("/"), list = path.slice(0, cut), id = path.slice(cut + 1);
    if (list === "/apps") { const i = apps.findIndex((a) => a.container_id === id); if (i >= 0) { apps.splice(i, 1); return { success: true }; } }
    if (rows(list).some((r) => r.id === id)) { store[list] = rows(list).filter((r) => r.id !== id); return { success: true, ok: true }; }
  }
  return undefined;
}

const answer = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const missing = new Set<string>();
/** What the interface asked for and the demo does not know: read by the check before publishing. */
(window as unknown as Json).__demoMissing = missing;

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.origin);
  if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return realFetch(input, init);
  const path = url.pathname.slice(4), method = (init?.method ?? "GET").toUpperCase();
  await new Promise((r) => setTimeout(r, 40 + Math.random() * 90));
  if (method === "GET") {
    const data = read(path, url.searchParams);
    if (data !== undefined) return answer(200, clone(data));
    missing.add(path);
    return answer(404, { error: "Not part of the demo." });
  }
  let body: Json = {};
  try { body = JSON.parse(String(init?.body ?? "{}")); } catch { /* not JSON */ }
  const done = write(method, path, body);
  return done === undefined ? answer(403, { error: REFUSED }) : answer(200, clone(done));
};

/** Just enough of a stream: opens, talks, closes. */
class Stream extends EventTarget {
  static readonly CONNECTING = 0; static readonly OPEN = 1; static readonly CLOSING = 2; static readonly CLOSED = 3;
  readyState = 0;
  onopen: ((e: Event) => void) | null = null;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onclose: ((e: CloseEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  private timer?: ReturnType<typeof setInterval>;
  private line = "";
  constructor(public url: string) {
    super();
    setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; this.onopen?.(new Event("open")); this.start(); } }, 120);
  }
  private say(data: string) { if (this.readyState === 1) this.onmessage?.(new MessageEvent("message", { data })); }
  private every(ms: number, f: () => void) { f(); this.timer = setInterval(f, ms); }
  private start() {
    if (this.url.includes("/ws/metrics")) this.every(2000, () => this.say(JSON.stringify({ type: "metrics", system: system(), processes: processes(), network: network() })));
    else if (this.url.includes("/logs/stream")) this.every(900, () => this.say(accessLine(new URL(this.url).searchParams.get("domain") ?? "shop.example.com")));
    else if (this.url.includes("/terminal/")) this.say(`Demo shell. Nothing here touches a real server. Type help.\r\n\r\n${PROMPT}`);
  }
  send(data: string) {
    const m = JSON.parse(data) as { type: string; data?: string };
    if (m.type !== "input" || !this.url.includes("/terminal/")) return;
    for (const c of m.data ?? "") {
      if (c === "\r") { const out = this.line.trim() === "clear" ? "\x1b[2J\x1b[H" : shell(this.line); this.line = ""; this.say(`\r\n${out.replace(/\n/g, "\r\n")}${out && !out.startsWith("\x1b") ? "\r\n" : ""}${PROMPT}`); }
      else if (c === "\x7f") { if (this.line) { this.line = this.line.slice(0, -1); this.say("\b \b"); } }
      else if (c === "\x03") { this.line = ""; this.say(`^C\r\n${PROMPT}`); }
      else if (c >= " ") { this.line += c; this.say(c); }
    }
  }
  close() { clearInterval(this.timer); if (this.readyState === 3) return; this.readyState = 3; this.onclose?.(new CloseEvent("close", { code: 1000, wasClean: true })); }
}
const PROMPT = "\x1b[32mroot@web-01\x1b[0m:\x1b[34m~\x1b[0m# ";
window.WebSocket = Stream as unknown as typeof WebSocket;
window.EventSource = Stream as unknown as typeof EventSource;

// Plain links to "/..." would leave the folder the demo is served from.
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest?.("a[href^='/']");
  const href = a?.getAttribute("href") ?? "";
  if (!a || href.startsWith(import.meta.env.BASE_URL)) return;
  e.preventDefault();
  if (!href.startsWith("/api/") && !href.startsWith("/webmail")) location.href = import.meta.env.BASE_URL + href.slice(1);
}, true);

const bar = document.createElement("div");
bar.id = "demo-bar";
bar.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:9999;display:flex;gap:12px;align-items:center;padding:8px 14px;border-radius:999px;background:#2563eb;color:#fff;font:500 13px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px #0006";
bar.innerHTML = `<span>Demo, invented data</span><a href="https://github.com/MrTheSkream/openKeel#install" target="_blank" rel="noreferrer" style="color:#fff;text-decoration:underline">Install</a><button type="button" aria-label="Hide" style="color:#fff;background:none;border:0;cursor:pointer;font-size:16px;line-height:1">×</button>`;
bar.querySelector("button")!.onclick = () => bar.remove();
document.body.append(bar);
