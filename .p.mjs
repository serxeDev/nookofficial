import { spawn } from "node:child_process";
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9390;
const child = spawn(chrome, ["--headless=new","--disable-gpu","--no-sandbox",`--remote-debugging-port=${port}`,"--window-size=1440,900","about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 40 && !wsUrl; i++) {
  try { const l = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()); const p = l.find((t) => t.type === "page"); if (p?.webSocketDebuggerUrl) wsUrl = p.webSocketDebuggerUrl; } catch {}
  if (!wsUrl) await sleep(250);
}
const ws = new WebSocket(wsUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === "Runtime.consoleAPICalled") logs.push("console: " + m.params.args.map((a) => a.value ?? a.description).join(" "));
  if (m.method === "Runtime.exceptionThrown") logs.push("ERROR: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
};
const send = (method, params = {}) => new Promise((ok) => { const n = ++id; pend.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: "http://localhost:3000/#/" });
await sleep(6000);
const r = await send("Runtime.evaluate", { returnByValue: true, expression: `(() => {
  const l = document.getElementById("loader");
  const cs = getComputedStyle(l);
  return JSON.stringify({
    hidden: l.hidden, cls: l.className, display: cs.display, opacity: cs.opacity, zIndex: cs.zIndex,
    bodyClass: document.body.className,
    quote: document.querySelector(".loader-quote-text")?.textContent,
    note: document.querySelector(".loader-note")?.textContent,
    fillWidth: document.querySelector(".loader-track .dots-fill")?.style.width,
    appChildren: document.getElementById("app").childElementCount,
  });
})()` });
console.log("STATE:", r.result.value);
console.log("LOGS:", logs.join(" | ") || "(none)");
ws.close(); child.kill(); process.exit(0);
