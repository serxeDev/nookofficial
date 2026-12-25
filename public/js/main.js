import { store, initStore, setPrefs } from './store.js';
import { h, icon, toast } from './ui.js';
import { setDither } from './dither.js';
import { timer } from './timer.js';
import { landing } from './pages/landing.js';
import { dashboard } from './pages/dashboard.js';
import { tasks } from './pages/tasks.js';
import { notes } from './pages/notes.js';
import { whiteboard } from './pages/whiteboard.js';
import { links } from './pages/links.js';
import { settings } from './pages/settings.js';
import { pomodoro } from './pages/pomodoro.js';
import { loader, loaderDone, boot } from './loader.js';
import { installUiSounds } from './ui-sounds.js';
import { setRoom } from './room-hold.js';
import { closeMenu, keepsOwnMenu, openMenu } from './menu.js';
import { newTaskDialog } from './pages/tasks.js';
import { keepOffline } from './install.js';

const PAGES = {
  dashboard: { label: 'Dashboard', ico: 'grid', render: dashboard, focus: [0.95, 0.02] },
  tasks: { label: 'Tasks', ico: 'board', render: tasks, focus: [0.5, -0.1] },
  notes: { label: 'Notes', ico: 'pen', render: notes, focus: [0.98, 0.5] },
  whiteboard: { label: 'Whiteboard', short: 'Board', ico: 'flow', render: whiteboard, focus: [0.5, 0.5] },
  links: { label: 'Links', ico: 'link', render: links, focus: [0.05, 0.02] },
  pomodoro: { label: 'Pomodoro', ico: 'clock', render: pomodoro, focus: [0.32, 0.3] },
  settings: { label: 'Settings', ico: 'sliders', render: settings, focus: [0.9, 0.9] },
};
const app = document.getElementById('app');
const dock = document.getElementById('room-dock');
let cleanup = null, room = null, current = null;

const wide = matchMedia('(min-width: 900px)');
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');

/** The dotted background stays faint, so it never fights with the text. */
const DOT_AMOUNT = 0.25;

/**
 * The pages are real addresses, so the address bar shows /notes rather than
 * /#/notes. The landing page is the front door.
 */
const PAGES_LIST = Object.keys(PAGES);
const pageOf = () => {
  const path = location.pathname.replace(/^\/+|\/+$/g, '');
  return PAGES_LIST.includes(path) ? path : '';
};
const isLanding = () => !pageOf();
/** Goes to a page without leaving the app. */
const go = (path) => {
  if (location.pathname === `/${path}`) return;
  history.pushState(null, '', `/${path}`);
  route();
};

function applySettings() {
  const s = store.prefs.settings;
  const still = s.reduceMotion || prefersStill.matches;
  const html = document.documentElement;
  html.style.fontSize = { small: '14px', medium: '16px', large: '18px' }[s.textSize];
  html.dataset.density = s.density;
  html.classList.toggle('still', still);
  setDither({ amount: Boolean(s.dots) ? DOT_AMOUNT : 0, drift: Boolean(s.dots) && s.drift && !still });
  room?.setStill(still);
}

/** The menu for a right click anywhere that has none of its own. Text fields and outside links keep the browser's. */
document.addEventListener('contextmenu', (e) => {
  if (e.defaultPrevented || keepsOwnMenu(e.target) || e.target.closest?.('a[href^="http"], #loader')) return;
  const text = String(getSelection()).trim(), { running, mode } = timer.state;
  openMenu(e, [
    text && { label: 'Copy', ico: 'copy', run: () => navigator.clipboard.writeText(text).catch(() => toast('The browser did not allow copying.')) }, text && 'line',
    ...Object.entries(PAGES).map(([id, p]) => ({ label: p.label, ico: p.ico, on: id === current ? true : null, run: () => go(id) })), 'line',
    { label: 'New task', ico: 'plus', run: () => newTaskDialog('todo') },
    { label: running ? 'Pause the timer' : mode === 'focus' ? 'Start focusing' : 'Start the break', ico: running ? 'pause' : 'play', run: timer.toggle },
  ], 'Nook');
});

function route() {
  closeMenu();
  cleanup?.();
  cleanup = null;
  // The landing page comes first, so a new visitor lands on it.
  if (isLanding()) {
    current = 'landing';
    document.body.classList.remove('on-pomodoro');
    document.title = 'Nook, a quiet corner for your work';
    app.replaceChildren();
    cleanup = landing(app);
    dock.hidden = true;
    return;
  }
  if (!store.user) {
    // No account is needed: the work lives in this browser, so Nook opens.
    store.user = { name: 'You', local: true };
  }
  current = pageOf();
  const page = PAGES[current];
  const nav = h('nav', { class: `nav ${wide.matches ? 'flex gap-1' : 'bottom-nav'}`, 'aria-label': 'Main' },
    Object.entries(PAGES).map(([id, p]) => h('a', { href: `/${id}`, 'aria-current': id === current ? 'page' : null, onclick: (e) => { e.preventDefault(); go(id); } }, icon(p.ico), (!wide.matches && p.short) || p.label)));
  const chip = h('a', { href: '/pomodoro', class: 'font-dots font-black text-xl tabular-nums px-2', 'aria-label': 'Open the timer', onclick: (e) => { e.preventDefault(); go('pomodoro'); } });
  const main = h('main', { id: 'main', class: 'page-in' });
  app.replaceChildren(
    h('header', { class: 'h-16 px-5 lg:px-7 flex items-center justify-between gap-4 border-b border-line bg-bg/85' },
      h('a', { href: '/dashboard', class: 'font-dots font-black text-2xl', 'aria-label': 'Nook, dashboard', onclick: (e) => { e.preventDefault(); go('dashboard'); } }, 'nook'),
      wide.matches && nav,
      h('div', { class: 'flex items-center gap-1' }, chip)),
    main, wide.matches ? '' : nav);
  const paintChip = () => {
    const live = timer.state.running || timer.state.remaining < timer.length();
    chip.hidden = !live || current === 'pomodoro';
    chip.textContent = timer.text();
    document.title = live ? `${timer.text()} ${timer.label()}` : `${page.label} · Nook`;
    setDither({ fill: live && timer.state.mode === 'focus' ? timer.progress() : 0 });
  };
  document.body.classList.toggle('on-pomodoro', current === 'pomodoro');
  const stopTimer = timer.on(paintChip);
  const stopPage = page.render(main);
  cleanup = () => { stopTimer(); stopPage?.(); };
  setDither({ target: page.focus });
  paintChip();
  placeRoom();
  scrollTo(0, 0);
}

/** The room lives outside the pages so it keeps running as you move around. */
async function placeRoom() {
  const full = current === 'pomodoro';
  const visible = store.user && current !== 'landing' && (full || (store.prefs.room.follow && current !== 'login'));
  dock.hidden = !visible;
  dock.className = full ? 'full' : 'mini';
  // Only the big room on the timer page can be zoomed.
  room?.setZoomable(full);
  if (!full) room?.arrange.set(false);
  if (visible && !room) {
    const shown = loader('Building your room');
    try {
      const { createRoom } = await import('./room/room.js');
      room ??= createRoom(dock);
      setRoom(room);
      room.onLayout((layout) => setPrefs('room', { layout }));
      room.customise(store.prefs.room);
      room.setActivity(timer.activity());
      applySettings();
    } catch (e) {
      console.error(e);
      dock.replaceChildren(h('p', { class: 'p-6 text-soft' }, 'The 3D room needs WebGL, which this browser has turned off. The timer still works.'));
    } finally {
      if (shown) loaderDone();
    }
  }
  room?.setVisible(!dock.hidden);
}

store.on((name) => {
  if (name !== 'prefs') return;
  applySettings();
  room?.customise(store.prefs.room);
  timer.refresh();
  placeRoom();
});
timer.on(() => room?.setActivity(timer.activity()));
installUiSounds(() => store.prefs.ui);
addEventListener('popstate', route);
wide.addEventListener('change', route);
prefersStill.addEventListener('change', applySettings);

try { await initStore(); } catch (e) {
  console.error(e);
  toast('Could not start Nook. Reload the page and try again.', 9000);
}
applySettings();
timer.refresh();
// The installed app opens on the page chosen in Settings, not on the landing page.
if (isLanding() && new URLSearchParams(location.search).has('app')) history.replaceState(null, '', `/${store.prefs.settings.startPage}`);
route();
// The app has woken up, so the overlay stays down from here on.
boot();
loaderDone();
keepOffline();
