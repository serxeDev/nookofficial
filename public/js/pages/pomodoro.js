import { store, setPrefs } from '../store.js';
import { h, icon, button, iconButton, segmented } from '../ui.js';
import { getRoom } from '../room-hold.js';
import { openMenu } from '../menu.js';
import { ITEMS, isIn, valueOf } from '../room/items.js';
import { PIECES } from '../room/layout.js';
import { itemPanel, changeItem } from './room-items.js';
import { taskPaper } from './task-paper.js';
import { timerSettings } from './timer-settings.js';
import { timer } from '../timer.js';

export function pomodoro(root) {
  const time = h('p', { class: 'font-dots font-black leading-none tabular-nums pomo-time -ml-1', role: 'timer' });
  const status = h('p', { class: 'text-soft min-h-6' });
  const bar = h('div', { class: 'dots-fill' });
  const play = h('button', { type: 'button', class: 'btn btn-solid flex-1 min-h-12 text-base', onclick: timer.toggle });
  const modes = h('div');
  const paper = taskPaper();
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

  // The items panel: everything in the room, to move, recolour, take out or bring back.
  let panel = null;
  const itemsB = h('button', { type: 'button', class: 'btn pomo-tool', 'aria-label': 'Room items', title: 'Everything in the room', 'aria-expanded': 'false', onclick: () => showItems(!panel) }, icon('sofa'), h('span', {}, 'Room items'));
  let settings = null;
  const gear = h('button', { type: 'button', class: 'btn pomo-tool', 'aria-label': 'Timer settings', title: 'Lengths, automatic starts and looks', 'aria-expanded': 'false', onclick: () => showSettings(!settings) }, icon('gear'), h('span', {}, 'Timer settings'));
  const besides = () => { // The room makes way for one panel at a time
    document.body.classList.toggle('side-open', Boolean(panel || settings)); document.body.classList.toggle('arranging', Boolean(panel));
    itemsB.setAttribute('aria-expanded', String(Boolean(panel))); gear.setAttribute('aria-expanded', String(Boolean(settings)));
  };
  function showSettings(open) {
    if (open === Boolean(settings)) return;
    if (open) { showItems(false); settings = timerSettings(() => { showSettings(false); gear.focus(); }); root.append(settings.el); }
    else { settings.stop(); settings = null; }
    besides();
  }
  function showItems(open, id) {
    const room = getRoom();
    if (open && panel) { if (id) panel.showItem(id); return; }
    if (open === Boolean(panel) || (open && !room)) return;
    if (open) {
      showSettings(false);
      panel = itemPanel(room, () => { showItems(false); itemsB.focus(); });
      root.append(panel.el, panel.note);
      besides();
      panel.start(id);
    } else { panel.stop(); panel = null; besides(); }
  }
  /** The menu for a right click in the room. */
  const onMenu = (e) => {
    const room = getRoom();
    if (!room || e.target !== room.el) return;
    const id = room.itemAt(e), it = ITEMS[id], prefs = store.prefs.room, moves = it?.piece;
    const paint = it?.props.find((x) => x.kind === 'color'), light = ITEMS.light.props[0];
    const withPanel = (fn) => () => { showItems(true, id); fn(room.arrange); };
    openMenu(e, [
      ...(it ? [{ title: it.name },
        paint && { colours: paint.list.map((c, i) => ({ name: `${paint.name}, colour ${i + 1}`, value: c, css: c, on: valueOf(prefs, id, paint) === c })), run: (v) => changeItem(id, { [paint.k]: v }) },
        { label: 'Edit', ico: 'edit', run: () => showItems(true, id) },
        moves && !PIECES[moves].wall && { label: 'Turn', ico: 'turn', hint: 'R', run: withPanel((a) => a.rotate()) },
        moves && { label: 'Put back in its first place', ico: 'undo', run: withPanel((a) => a.home()) },
        !it.always && isIn(prefs, id) && { label: 'Take out of the room', ico: 'minus', run: () => changeItem(id, { on: false }) }, 'line'] : []),
      ...light.options.map(([v, name]) => ({ label: name, on: prefs.light === v, run: () => setPrefs('room', { light: v }) })), 'line',
      { label: 'All items', ico: 'sofa', run: () => { showItems(true); panel?.back(); } },
      { label: 'Reset the view', ico: 'fit', run: () => room.resetView() },
      { label: 'Put all furniture back', ico: 'reset', run: () => { showItems(true); panel?.reset(); } },
    ], it ? it.name : 'Room');
  };
  document.addEventListener('contextmenu', onMenu, true);
  const onKey = (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && settings) { showSettings(false); gear.focus(); return; }
    if (!panel) return;
    const { arrange } = getRoom();
    if (e.key === 'Escape') { if (arrange.busy) arrange.up(true); else if (panel.open) panel.back(); else { showItems(false); itemsB.focus(); } return; }
    if (!arrange.chosen || arrange.busy || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('select, input')) return;
    const by = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (by) { e.preventDefault(); arrange.nudge(...by); } else if (e.key.toLowerCase() === 'r') arrange.rotate();
  };
  addEventListener('keydown', onKey);

  // The room is zoomed with the mouse wheel or a pinch, so it needs no buttons of its own.

  // The clock can be made bigger, for when it is on a screen across the room.
  const SIZES = { small: '4rem', medium: '6rem', large: '8rem', huge: '11rem' };
  const applySize = () => { time.style.setProperty('--pomo-size', SIZES[store.prefs.pomodoro.timerSize] || SIZES.huge); };

  root.replaceChildren(h('div', { class: 'pomo' }, h('div', { class: 'flex flex-col gap-5' },
    h('h1', { class: 'sr-only' }, 'Pomodoro'), h('div', { class: 'pomo-top' }, itemsB, gear, modes), time, h('div', { class: 'dots-track shrink-0' }, bar), status,
    h('div', { class: 'flex gap-2' }, play,
      iconButton('undo', 'Start this session over', timer.reset, '!w-12 min-h-12'),
      iconButton('skip', 'Skip to the next session', timer.skip, '!w-12 min-h-12')),
    paper.root)));
  applySize();
  paint();
  const offTimer = timer.on(paint);
  const offStore = store.on((name) => { if (name === 'prefs') { paint(); applySize(); } });
  return () => { offTimer(); offStore(); removeEventListener('keydown', onKey); document.removeEventListener('contextmenu', onMenu, true); showItems(false); showSettings(false); paper.stop(); };
}
