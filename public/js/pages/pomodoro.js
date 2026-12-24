import { store, setPrefs } from '../store.js';
import { h, icon, iconButton, labelled, select, segmented, isoDay, plural } from '../ui.js';
import { timer } from '../timer.js';
import { getRoom } from '../room-hold.js';

let trayOpen = false;
const COLOURS = {
  lightColor: ['Glow', ['#ffbd80', '#fff1dc', '#ff8fa3', '#b79bff', '#7fc4ff', '#8fe3b0']],
  desk: ['Table', ['#c69365', '#6b4430', '#efe6d8', '#2f2b2c', '#7f8a6a']],
  chair: ['Chair', ['#d9703f', '#c43d4b', '#4f7fd0', '#e9e2d6', '#6e8b74']],
  wall: ['Walls', ['#b98a68', '#a65f4a', '#7f8a6a', '#5f7385', '#d8c3a5']],
  floor: ['Floor', ['#8a5a3c', '#b88756', '#5a3a2a', '#77675a']],
  bed: ['Blanket', ['#c9583f', '#d99a3e', '#5d7a5a', '#4f6a94', '#e6d5bd']],
  rug: ['Rug', ['#e2b877', '#b5523b', '#6f8f7d', '#8a6d9b', '#efe3cf']],
  top: ['Sweater', ['#e8d9c0', '#d9703f', '#6e8b74', '#5a77a8', '#2f2b2a']],
  skin: ['Skin', ['#f7d9c0', '#f0c4a0', '#c98f64', '#8d5a3a', '#5a3825']],
  hair: ['Hair', ['#3b2418', '#14110f', '#8a4b25', '#d8a95b', '#b9b4ad']],
};
const ITEMS = [['cat', 'Cat'], ['plant', 'Plants'], ['lights', 'String lights'], ['pictures', 'Pictures'], ['shelf', 'Bookshelf'], ['showRug', 'Rug'], ['lounge', 'Beanbag corner'], ['guitar', 'Guitar'], ['wallShelf', 'Wall shelf'], ['clock', 'Wall clock'], ['moon', 'Moon light'], ['photos', 'Photo string'], ['hanging', 'Hanging plants'], ['floorBits', 'Floor bits']];

export function pomodoro(root) {
  const time = h('p', { class: 'font-dots font-black leading-none tabular-nums pomo-time -ml-1', role: 'timer' });
  const status = h('p', { class: 'text-soft min-h-6' });
  const bar = h('div', { class: 'dots-fill' });
  const play = h('button', { type: 'button', class: 'btn btn-solid flex-1 min-h-12 text-base', onclick: timer.toggle });
  const modes = h('div');
  const working = h('div', { class: 'grid gap-3 pomo-extra' });
  let shownMode = null;

  const paint = () => {
    const { running, mode, round, remaining, length } = timer.state;
    time.textContent = timer.text();
    bar.style.width = `${timer.progress() * 100}%`;
    const label = running ? 'Pause' : remaining < length ? 'Resume' : mode === 'focus' ? 'Start focusing' : 'Start break';
    if (play.dataset.label !== label) { play.dataset.label = label; play.replaceChildren(icon(running ? 'pause' : 'play'), label); }
    status.textContent = mode === 'focus' ? `Session ${Math.min(round, store.prefs.pomodoro.every)} of ${store.prefs.pomodoro.every} before a long break` : 'Look out of the window for a bit.';
    if (shownMode !== mode) {
      shownMode = mode;
      modes.replaceChildren(segmented(Object.entries(timer.LABELS), mode, timer.go, 'Session type'));
    }
  };

  const room = (k) => (v) => setPrefs('room', { [k]: v });
  /** A row of colours, ending in a picker for any other one. */
  const colours = (k) => {
    const [name, list] = COLOURS[k], value = store.prefs.room[k], custom = !list.includes(value);
    const press = (el) => [...row.children].forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    const row = h('div', { class: 'flex gap-2', role: 'group', 'aria-label': name });
    row.append(...list.map((c, i) => h('button', { type: 'button', class: 'swatch', style: `background:${c}`, 'aria-label': `${name} colour ${i + 1}`, 'aria-pressed': String(value === c), onclick() { press(this); room(k)(c); } })),
      h('input', { type: 'color', class: 'swatch', value, title: 'Pick any colour', 'aria-label': `${name}: pick any colour`, 'aria-pressed': String(custom), onchange() { press(this); room(k)(this.value); } }));
    return h('div', { class: 'flex items-center justify-between gap-3' }, h('span', { class: 'text-sm text-soft' }, name), row);
  };
  const toggle = (label, checked, onchange) => h('label', { class: 'flex items-center justify-between gap-3 text-sm text-soft' }, label, h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked, onchange: (e) => onchange(e.target.checked) }));
  const pick = (label, k, options) => labelled(label, select(options, store.prefs.room[k], room(k)));

  function drawWorking() {
    const open = store.data.tasks.filter((t) => t.status !== 'done');
    const known = open.some((t) => t.id === timer.state.taskId);
    const today = store.data.sessions.filter((s) => isoDay(new Date(s.endedAt)) === isoDay());
    working.replaceChildren(labelled('Working on', select([['', 'No task chosen'], ...open.map((t) => [t.id, t.title])], known ? timer.state.taskId : '', timer.setTask)),
      h('p', { class: 'text-sm text-muted pomo-today' }, today.length ? `${plural(today.length, 'session')} today, ${plural(today.reduce((n, s) => n + s.minutes, 0), 'minute')} of focus.` : 'No focus sessions yet today.'));
  }

  function buildTray() {
    const p = store.prefs.pomodoro, r = store.prefs.room;
    const num = (k, name, max) => labelled(name, h('input', { class: 'field', type: 'number', min: 1, max, value: p[k], onchange(e) {
      const v = Math.min(max, Math.max(1, Math.round(Number(e.target.value)) || store.prefs.pomodoro[k]));
      e.target.value = v; setPrefs('pomodoro', { [k]: v });
    } }));
    const part = (title, ...body) => h('section', {}, h('h2', { class: 'font-semibold' }, title), ...body);
    const row = h('div', { class: 'tray-row' },
      part('Desk',
        pick('Computer', 'setup', [['laptop', 'Laptop only'], ['both', 'Laptop + external monitor'], ['desktop', 'PC + monitor']]),
        pick('Table style', 'deskStyle', [['classic', 'Classic'], ['drawers', 'With drawers'], ['gaming', 'Gaming']]), colours('desk'), colours('chair')),
      part('Light', colours('lightColor'),
        pick('Time of day', 'light', [['lamp', 'Lamplight'], ['dusk', 'Golden hour'], ['day', 'Daylight']]),
        pick('Window', 'view', [['stars', 'Starry night'], ['rain', 'Rain'], ['snow', 'Snow'], ['sunset', 'Sunset'], ['city', 'City lights']])),
      part('Timer', h('div', { class: 'grid grid-cols-2 gap-x-3 gap-y-2' }, num('focus', 'Focus (min)', 180), num('short', 'Short break (min)', 60), num('long', 'Long break (min)', 120), num('every', 'Sessions per round', 12)),
        toggle('Start breaks by themselves', p.autoBreak, (v) => setPrefs('pomodoro', { autoBreak: v })), toggle('Start focus by itself', p.autoFocus, (v) => setPrefs('pomodoro', { autoFocus: v })),
        toggle('Keep going on its own', p.autoPlay, (v) => setPrefs('pomodoro', { autoPlay: v })),
        labelled('Clock size', select([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large'], ['huge', 'Huge']], p.timerSize, (v) => setPrefs('pomodoro', { timerSize: v })))),
      part('Room', colours('wall'), colours('floor'), colours('bed'), colours('rug')),
      part('Character', colours('top'), colours('skin'), colours('hair'), pick('Hairstyle', 'hairStyle', [['bob', 'Bob'], ['short', 'Short'], ['bun', 'Bun'], ['long', 'Long']])),
      part('Decorations', h('div', { class: 'grid grid-cols-3 gap-x-8 gap-y-3' }, ITEMS.map(([k, name]) => toggle(name, r[k], room(k)))), toggle('Small room on other pages', r.follow, room('follow'))));
    // A normal mouse wheel moves the row sideways.
    row.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); row.scrollLeft += e.deltaY; } }, { passive: false });
    return h('div', { class: 'tray', role: 'region', 'aria-label': 'Room and timer settings' }, row,
      h('button', { type: 'button', class: 'btn btn-solid tray-done', onclick() { showTray(false); gear.focus(); } }, 'Done'));
  }

  let tray = null;
  const gear = h('button', { type: 'button', class: 'tool ml-auto border border-line', 'aria-label': 'Room and timer settings', title: 'Room and timer settings', onclick: () => showTray(!trayOpen) }, icon('gear'));
  function showTray(open) {
    trayOpen = open;
    tray?.remove();
    tray = open ? buildTray() : null;
    if (tray) root.append(tray);
    gear.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('tray-open', open);
  }
  const onKey = (e) => { if (e.key === 'Escape' && trayOpen) { showTray(false); gear.focus(); } };
  addEventListener('keydown', onKey);

  // Zoom buttons for the room: the wheel and a pinch work too, but these help on a touch screen.
  const zoomIn = iconButton('plus', 'Zoom in on the room', () => getRoom()?.zoomIn(), '!w-10 min-h-10');
  const zoomOut = iconButton('minus', 'Zoom out of the room', () => getRoom()?.zoomOut(), '!w-10 min-h-10');
  const zoomReset = iconButton('reset', 'Put the room back to its usual view', () => getRoom()?.resetZoom(), '!w-10 min-h-10');
  const restart = iconButton('reset', 'Start this session over', timer.reset, '!w-10 min-h-10');

  // These sit on the left, over the room, so they are away from the clock.
  const roomTools = h('div', { class: 'pomo-tools', role: 'group', 'aria-label': 'Room and session controls' },
    restart, zoomOut, zoomReset, zoomIn);

  // The clock can be made bigger, for when it is on a screen across the room.
  const SIZES = { small: '4rem', medium: '6rem', large: '8rem', huge: '11rem' };
  const applySize = () => { time.style.setProperty('--pomo-size', SIZES[store.prefs.pomodoro.timerSize] || SIZES.huge); };

  root.replaceChildren(h('div', { class: 'pomo' }, h('div', { class: 'flex flex-col gap-5' },
    h('h1', { class: 'sr-only' }, 'Pomodoro'), h('div', { class: 'flex items-center gap-2' }, modes, gear), time, h('div', { class: 'dots-track shrink-0' }, bar), status,
    h('div', { class: 'flex gap-2' }, play, iconButton('skip', 'Skip to the next session', timer.skip, '!w-12 min-h-12')),
    working)), roomTools);
  applySize();
  paint(); drawWorking(); showTray(trayOpen);
  const offTimer = timer.on(paint);
  const offStore = store.on((name) => { if (name === 'tasks' || name === 'sessions') drawWorking(); if (name === 'prefs') { paint(); applySize(); } });
  return () => { offTimer(); offStore(); removeEventListener('keydown', onKey); document.body.classList.remove('tray-open'); };
}
