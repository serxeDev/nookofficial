import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9391;
const child = spawn(chrome, ["--headless=new","--disable-gpu","--no-sandbox","--hide-scrollbars",`--remote-debugging-port=${port}`,"--window-size=1440,900","about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 40 && !wsUrl; i++) {
  try { const l = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()); const p = l.find((t) => t.type === "page"); if (p?.webSocketDebuggerUrl) wsUrl = p.webSocketDebuggerUrl; } catch {}
  if (!wsUrl) await sleep(250);
}
const ws = new WebSocket(wsUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((ok) => { const n = ++id; pend.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: "http://localhost:3000/#/" });
await sleep(8000);
const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(".shot-landing.png", Buffer.from(shot.data, "base64"));
// Now the app itself.
await send("Page.navigate", { url: "http://localhost:3000/#/dashboard" });
await sleep(6000);
const shot2 = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(".shot-app.png", Buffer.from(shot2.data, "base64"));
const r = await send("Runtime.evaluate", { returnByValue: true, expression: `JSON.stringify({ title: document.title, loaderHidden: document.getElementById("loader").hidden, hasApp: document.getElementById("app").childElementCount > 0 })` });
console.log(r.result.value);
ws.close(); child.kill(); process.exit(0);
