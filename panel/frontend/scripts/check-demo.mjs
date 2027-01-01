// Opens every page and tab of the online demo in Chrome, and fails on a blank
// page, a script error, or a request the demo does not know.
//   npm run build:demo && npm run check:demo [folder for screenshots]
// CHROME names the browser when it is not google-chrome.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = "dist-demo", BASE = "/openKeel/", out = process.argv[2];
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml" };
// Like GitHub Pages: a sub-folder, and 404.html for a path that is not a file.
const web = createServer((req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  const file = path.startsWith(BASE) ? join(ROOT, path.slice(BASE.length) || "index.html") : "";
  const found = file && existsSync(file) && /\.\w+$/.test(file);
  res.writeHead(found || path === BASE ? 200 : 404, { "Content-Type": TYPES[(found ? file : "x.html").split(".").pop()] ?? "text/plain" });
  res.end(path.startsWith(BASE) ? readFileSync(found ? file : join(ROOT, "404.html")) : "outside the demo");
}).listen(0, "127.0.0.1");
await new Promise((r) => web.once("listening", r));
const url = `http://127.0.0.1:${web.address().port}${BASE}`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "demo-"));
const chrome = spawn(process.env.CHROME ?? "google-chrome", ["--headless=new", "--no-sandbox", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "about:blank"], { stdio: "ignore" });
let port;
for (let i = 0; i < 80 && !port; i++) { await wait(250); try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { /* starting */ } }

async function tab() {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map(), errors = [];
  const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { pending.get(d.id)?.(d.result ?? d); pending.delete(d.id); }
    else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description?.split("\n")[0] ?? "error");
    else if (d.method === "Page.javascriptDialogOpening") void send("Page.handleJavaScriptDialog", { accept: false });
  };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const run = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  return { send, run, errors };
}

const routes = ["", "sites", "databases", "wordpress-toolkit", "apps", "git-deploys", "vulnerabilities", "migration", "resellers", "dns", "cdn", "mail", "backup-orchestrator", "monitoring", "security", "terminal", "logs", "servers", "ips", "php", "settings", "account", "users", "container-policies", "secrets", "integrations", "notifications", "system", "telemetry", "status", "reseller", "reseller/users"];
const first = await tab();
await first.send("Page.navigate", { url }); await wait(4000);
const ids = JSON.parse(await first.run(`fetch("/api/sites").then(r => r.json()).then(s => JSON.stringify(s.map(x => x.id)))`) ?? "[]");
routes.push(...ids.map((i) => `sites/${i}`), ...["files", "backups", "crons", "deploy", "wordpress"].map((p) => `sites/${ids[0]}/${p}`));

// Groups of three or more neighbouring buttons with short names: tabs.
const TABS = `[...document.querySelectorAll("main button, [role=tab]")].filter(b => b.offsetParent && b.textContent.trim().length > 1 && b.textContent.trim().length < 26 && [...b.parentElement.children].filter(c => c.tagName === "BUTTON").length >= 3 && !b.closest("table"))`;
let bad = 0, shown = 0;
const fail = (where, what) => { bad++; console.log("FAIL", where, what); };
async function work() {
  const t = await tab();
  for (let r; (r = routes.shift()) !== undefined;) {
    const name = "/" + r.replace(/[0-9a-f-]{36}/, "<id>"), look = async (where) => {
      const len = await t.run(`document.getElementById("root").innerText.length`);
      if (!(len > 60)) fail(where, "blank page");
      const odd = await t.run(`(document.body.innerText.match(/NaN|undefined|\\[object Object\\]|Invalid Date|&\\w+;|Page failed to load/) ?? [])[0]`);
      if (odd) fail(where, `shows "${odd}"`);
      for (const e of t.errors.splice(0)) fail(where, e);
      for (const m of JSON.parse(await t.run(`JSON.stringify([...window.__demoMissing])`) ?? "[]")) fail(where, `unknown request ${m}`);
      await t.run(`window.__demoMissing.clear()`); shown++;
    };
    await t.send("Page.navigate", { url: url + r }); await wait(3000); await look(name);
    if (out) writeFileSync(join(out, `${r.replace(/\W+/g, "_").slice(0, 40) || "home"}.png`), Buffer.from((await t.send("Page.captureScreenshot", { format: "png" })).data, "base64"));
    const n = await t.run(`${TABS}.length`) ?? 0;
    for (let i = 0; i < Math.min(n, 24); i++) {
      const label = await t.run(`(() => { const b = ${TABS}[${i}]; b?.click(); return b?.textContent.trim() })()`);
      if (label) { await wait(450); await look(`${name} > ${label}`); }
    }
  }
}
await Promise.all(Array.from({ length: 6 }, work));
console.log(`${shown} pages and tabs, ${bad} problems`);
chrome.kill(); web.close(); process.exit(bad || shown < 40 ? 1 : 0);
