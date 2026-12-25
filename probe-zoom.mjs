// Temporary probe: drives Chrome over the DevTools Protocol to reproduce the
// zoom bug on the pomodoro page.
const PORT = 9222;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
let id = 0;
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise((res) => {
  const i = ++id;
  pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) return { ERROR: r.result.exceptionDetails.exception?.description?.slice(0, 300) };
  return r.result?.result?.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:3000/pomodoro' });
await sleep(6000);

const PROBE = `(async () => {
  const { getRoom } = await import('/js/room-hold.js');
  const room = getRoom();
  const canvas = document.querySelector('#room-dock canvas');
  const dock = document.getElementById('room-dock');
  if (!room || !canvas) return { room: !!room, canvas: !!canvas, dockHidden: dock?.hidden };
  const before = room.zoomLevel;
  canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
  const after = room.zoomLevel;
  return { before, after, changed: before !== after, dockHidden: dock.hidden, dockClass: dock.className };
})()`;

console.log('--- initial ---', JSON.stringify(await evaluate(PROBE)));

// Click every control on the pomodoro page and probe after each one.
const CLICKS = [
  ['play button', `document.querySelector('.pomo .btn-solid')?.click()`],
  ['skip button', `document.querySelector('.pomo .btn-icon')?.click()`],
  ['segmented mode', `document.querySelector('.seg button:last-child')?.click()`],
];

for (const [name, code] of CLICKS) {
  await evaluate(`(async () => { ${code}; })()`);
  await sleep(600);
  console.log(`--- after ${name} ---`, JSON.stringify(await evaluate(PROBE)));
}

ws.close();
