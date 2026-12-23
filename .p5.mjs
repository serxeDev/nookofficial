import { spawn } from "node:child_process";
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9374;
const child = spawn(chrome, ["--headless=new","--disable-gpu","--no-sandbox",`--remote-debugging-port=${port}`,"about:blank"], { stdio: "ignore" });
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
await sleep(4000);
// Ten fresh visits, each one a new page load, to see if the quote changes.
const seen = [];
for (let i = 0; i < 10; i++) {
  const r = await send("Runtime.evaluate", { returnByValue: true, expression: `(async () => {
    const { pickQuote, QUOTES } = await import("/js/quotes.js");
    return pickQuote().text;
  })()` });
  seen.push(r.result.value);
}
console.log("10 picks:");
seen.forEach((s, i) => console.log(` ${i + 1}. ${s}`));
console.log("distinct:", new Set(seen).size, "of", seen.length);
const total = await send("Runtime.evaluate", { returnByValue: true, expression: `(async () => { const { QUOTES } = await import("/js/quotes.js"); return QUOTES.length; })()` });
console.log("quote pool size:", total.result.value);
ws.close(); child.kill(); process.exit(0);
