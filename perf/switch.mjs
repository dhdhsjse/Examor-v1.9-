// Times section switches in a real (visible) Edge window, no throttling: from the click to the next section's first usable element.
// Each switch in Examor is a full page load, so this is "click → new page parsed → JS loaded → client app mounted".
// Usage: node switch.mjs <rounds> <userDataDir>   (NOSETTLE=1: click the next link as soon as a page is ready, no 300 ms pause)
import { spawn } from "node:child_process";

const ROUNDS = Number(process.argv[2] || 5);
const UDD = process.argv[3];
const BASE = "http://127.0.0.1:4321";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9334;

const READY = {
  "/": 'a[href="/labs"]',
  "/labs": 'a[href="/lessons"]',
  "/lessons": ".cr-course",
  "/exams": '[data-testid="exam-summary"]',
  "/chemistry/3d": '[data-testid="chemistry"]',
};
const inject = `(() => {
  const M = ${JSON.stringify(READY)};
  const sel = M[location.pathname.replace(/\\.html$/, "") || "/"];
  const t0 = Number(sessionStorage.getItem("__clickAt") || 0);
  sessionStorage.removeItem("__clickAt");
  const check = () => {
    if (sel && document.querySelector(sel)) { window.__ready = performance.now(); window.__switch = t0 ? Date.now() - t0 : null; return true; }
    return false;
  };
  new MutationObserver((_, o) => { if (check()) o.disconnect(); }).observe(document, { childList: true, subtree: true });
})();`;

const edge = spawn(EDGE, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${UDD}`, "--no-first-run", "--window-size=1280,800", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.some((t) => t.type === "page")) break; } catch {}
  await sleep(200);
}
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map();
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: inject });
await send("Network.setCacheDisabled", { cacheDisabled: false });

async function waitReady(path) {
  const t = Date.now();
  while (Date.now() - t < 60000) {
    const v = await ev(`(location.pathname.replace(/\\.html$/,"")||"/") + "|" + (window.__ready ?? "") + "|" + (window.__switch ?? "")`).catch(() => null);
    if (v) { const [p, ready, sw] = v.split("|"); if (p === path && ready) {
      const fcp = await ev(`Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1)`);
      // settled: every finite entrance animation (fade/rise) running now or started in the next 300 ms has finished
      // settled: 300 ms after ready, the time the last finite entrance animation (fade/rise) on the page ends
      const settled = process.env.NOSETTLE ? null : await ev(`(async () => {
        await new Promise((r) => setTimeout(r, 300));
        let end = performance.now() - 300;
        for (const a of document.getAnimations()) {
          const t = a.effect?.getComputedTiming();
          if (a.startTime == null || !t || !Number.isFinite(t.endTime)) continue;
          end = Math.max(end, a.startTime + t.endTime / (a.playbackRate || 1));
        }
        return Math.round(end);
      })()`);
      const swNum = sw ? Number(sw) : null;
      return { ready: Math.round(Number(ready)), switch: swNum, fcp, settled, switchSettled: swNum != null && settled != null ? swNum + (settled - Math.round(Number(ready))) : null };
    } }
    await sleep(30);
  }
  return { ready: null, switch: null, fcp: null, timeout: true };
}
async function click(selector, to) {
  await ev(`sessionStorage.setItem("__clickAt", String(Date.now())); document.querySelector(${JSON.stringify(selector)}).click(); true`);
  return waitReady(to);
}
async function go(path, to = path) {
  await ev(`sessionStorage.setItem("__clickAt", String(Date.now())); location.assign(${JSON.stringify(path)}); true`);
  return waitReady(to);
}

const rows = [];
for (let r = 1; r <= ROUNDS; r++) {
  await send("Network.clearBrowserCache");
  await send("Page.navigate", { url: BASE + "/" });
  const open = await waitReady("/");
  rows.push({ round: r, step: "open app (home, cold cache)", ...open });
  rows.push({ round: r, step: "home → labs", ...(await click('a[href="/labs"]', "/labs")) });
  rows.push({ round: r, step: "labs → lessons", ...(await click('a[href="/lessons"]', "/lessons")) });
  rows.push({ round: r, step: "lessons → labs (back link)", ...(await click('a[href="/labs"]', "/labs")) });
  rows.push({ round: r, step: "labs → chemistry 3D", ...(await go("/chemistry/3d")) });
  rows.push({ round: r, step: "chemistry 3D → home", ...(await go("/")) });
  rows.push({ round: r, step: "home → exams", ...(await click('a[href="/exams"]', "/exams")) });
  await sleep(500);
}
ws.close(); edge.kill();
console.log(JSON.stringify(rows));
