import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const port = 9401;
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
const r = await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression: `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Add a card")).click();
  await wait(400);
  const dlg = document.querySelector("dialog");
  const title = dlg.querySelector("input[type=text], input:not([type])");
  title.value = "Ship the release";
  title.dispatchEvent(new Event("input", { bubbles: true }));
  const area = dlg.querySelector(".rich-area");
  area.focus();
  document.execCommand("insertText", false, "First line of notes");
  document.execCommand("bold");
  document.execCommand("insertText", false, " and important");
  document.execCommand("insertParagraph");
  document.execCommand("insertUnorderedList");
  document.execCommand("insertText", false, "milk");
  document.execCommand("insertParagraph");
  document.execCommand("insertText", false, "bread");
  area.dispatchEvent(new Event("input", { bubbles: true }));
  await wait(200);
  const html = area.innerHTML;
  [...dlg.querySelectorAll("button")].find((b) => b.textContent === "Add card").click();
  await wait(700);
  const card = document.querySelector("[data-id]");
  return JSON.stringify({
    editorHtml: html,
    cardText: card?.textContent,
    cardHtml: card?.innerHTML?.slice(0, 400),
  });
})()` });
console.log("RESULT:", r.result.value);
console.log("ERRORS:", logs.join(" | ") || "(none)");
const shot = await send("Page.captureScreenshot", { format: "png" });
writeFileSync(".shot-card.png", Buffer.from(shot.data, "base64"));
ws.close(); child.kill(); process.exit(0);
