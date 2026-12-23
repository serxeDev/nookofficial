import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9430;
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
// No account needed: the app should open on the dashboard with no prompt.
await send("Page.navigate", { url: "http://localhost:3000/#/tasks" });
await sleep(7000);
const r = await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression: `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  out.pageTitle = document.title;
  out.hasPrompt = !!document.querySelector("main.min-h-dvh.grid.place-items-center");
  // New card modal
  [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Add a card")).click();
  await wait(500);
  let dlg = document.querySelector("dialog");
  out.newCard = { title: dlg.querySelector("h2")?.textContent, placeholder: dlg.querySelector("input")?.getAttribute("placeholder"), fields: [...dlg.querySelectorAll(".label")].map((l) => l.textContent) };
  dlg.close();
  await wait(300);
  // Zoom on the corner room should be off; on the timer page it is on.
  const { getRoom } = await import("/js/room-hold.js");
  out.zoomBefore = getRoom()?.zoomLevel;
  return JSON.stringify(out);
})()` });
console.log("STATE:", r.result.value);
console.log("ERRORS:", logs.join(" | ") || "(none)");
const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(".shot-final.png", Buffer.from(shot.data, "base64"));
ws.close(); child.kill(); process.exit(0);
