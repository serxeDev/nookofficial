import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9400;
const child = spawn(chrome, ["--headless=new","--disable-gpu","--no-sandbox","--hide-scrollbars",`--remote-debugging-port=${port}`,"--window-size=1440,900","about:blank"], { stdio: "ignore" });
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
  if (m.method === "Runtime.exceptionThrown") logs.push("ERROR: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
};
const send = (method, params = {}) => new Promise((ok) => { const n = ++id; pend.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: "http://localhost:3000/#/tasks" });
await sleep(7000);
// Open the "Add a card" modal.
const r = await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression: `(async () => {
  const btns = [...document.querySelectorAll("button")].filter((b) => b.textContent.includes("Add a card"));
  btns[0].click();
  await new Promise((r) => setTimeout(r, 500));
  const dlg = document.querySelector("dialog");
  return JSON.stringify({
    opened: !!dlg,
    title: dlg?.querySelector("h2")?.textContent,
    tools: [...dlg.querySelectorAll(".rich-tools button")].map((b) => b.getAttribute("aria-label")),
    area: !!dlg.querySelector(".rich-area"),
    fields: [...dlg.querySelectorAll("input,select")].map((f) => f.getAttribute("aria-label") || f.type),
  });
})()` });
console.log("MODAL:", r.result.value);
const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(".shot-modal.png", Buffer.from(shot.data, "base64"));
console.log("ERRORS:", logs.join(" | ") || "(none)");
ws.close(); child.kill(); process.exit(0);
