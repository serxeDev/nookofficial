import { store, initStore, auth } from './store.js';
import { h, icon, iconButton, toast } from './ui.js';
import { setDither } from './dither.js';
import { timer } from './timer.js';
import { login } from './pages/login.js';
import { landing } from './pages/landing.js';
import { dashboard } from './pages/dashboard.js';
import { tasks } from './pages/tasks.js';
import { notes } from './pages/notes.js';
import { links } from './pages/links.js';
import { settings } from './pages/settings.js';
import { pomodoro } from './pages/pomodoro.js';
import { loader, loaderDone, boot } from './loader.js';
import { installUiSounds } from './ui-sounds.js';

const PAGES = {
  dashboard: { label: 'Dashboard', ico: 'grid', render: dashboard, focus: [0.95, 0.02] },
  tasks: { label: 'Tasks', ico: 'board', render: tasks, focus: [0.5, -0.1] },
  notes: { label: 'Notes', ico: 'pen', render: notes, focus: [0.98, 0.5] },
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

/** The landing page is the front door, so it shows before anyone signs in. */
const isLanding = () => !location.hash || location.hash === '#/' || location.hash.startsWith('#/#');
/** A section of the landing page to scroll to, like "features". */
const anchorOf = () => (location.hash.startsWith('#/#') ? location.hash.slice(3) : '');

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

function route() {
  cleanup?.();
  cleanup = null;
  // The landing page comes first, so a new visitor lands on it.
  if (isLanding()) {
    current = 'landing';
    document.body.classList.remove('on-pomodoro');
    document.title = 'Nook, a quiet corner for your work';
    app.replaceChildren();
    cleanup = landing(app, anchorOf());
    dock.hidden = true;
    return;
  }
  if (!store.user) {
    current = 'login';
    document.body.classList.remove('on-pomodoro');
    setDither({ target: [0.78, 0.35], fill: 0.5 });
    document.title = 'Sign in to Nook';
    app.replaceChildren();
    cleanup = login(app);
    placeRoom();
    return;
  }
  const wanted = location.hash.slice(2);
  current = PAGES[wanted] ? wanted : store.prefs.settings.startPage;
  const page = PAGES[current];
  const nav = h('nav', { class: `nav ${wide.matches ? 'flex gap-1' : 'bottom-nav'}`, 'aria-label': 'Main' },
    Object.entries(PAGES).map(([id, p]) => h('a', { href: `#/${id}`, 'aria-current': id === current ? 'page' : null }, icon(p.ico), p.label)));
  const chip = h('a', { href: '#/pomodoro', class: 'font-dots font-black text-xl tabular-nums px-2', 'aria-label': 'Open the timer' });
  const main = h('main', { id: 'main', class: 'page-in' });
  app.replaceChildren(
    h('header', { class: 'h-16 px-5 lg:px-7 flex items-center justify-between gap-4 border-b border-line bg-bg/85' },
      h('a', { href: '#/dashboard', class: 'font-dots font-black text-2xl', 'aria-label': 'Nook, dashboard' }, 'nook'),
      wide.matches && nav,
      h('div', { class: 'flex items-center gap-1' }, chip,
        store.mode === 'firebase' && iconButton('out', `Sign out (${store.user.local ? 'this device' : store.user.email})`, () => auth.signOut().catch((e) => toast(e.message))))),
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
  if (visible && !room) {
    const shown = loader('Building your room');
    try {
      const { createRoom } = await import('./room/room.js');
      room ??= createRoom(dock);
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
store.onAuth((user) => {
  applySettings();
  if (!user) timer.reset();
  // Signing in from the landing page goes straight to the app.
  if (user && isLanding()) { location.hash = '#/dashboard'; return; }
  route();
});
addEventListener('hashchange', route);
wide.addEventListener('change', route);
prefersStill.addEventListener('change', applySettings);

try { await initStore(); } catch (e) {
  console.error(e);
  toast('Could not reach Firebase. Check your connection and .env values. You can still use Nook on this device.', 9000);
}
applySettings();
timer.refresh();
route();
// The app has woken up, so the overlay stays down from here on.
boot();
loaderDone();
