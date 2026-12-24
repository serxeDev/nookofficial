import { toast } from './ui.js';

const COLLECTIONS = ['tasks', 'sprints', 'notes', 'linkGroups', 'sessions'];

export const DEFAULTS = {
  settings: {
    dots: true, drift: true, textSize: 'medium', density: 'comfortable', reduceMotion: false,
    startPage: 'dashboard', clock: '12', volume: 60, notify: false, confirmDelete: true,
  },
  pomodoro: { focus: 25, short: 5, long: 15, every: 4, autoBreak: true, autoFocus: false, autoPlay: false, timerSize: 'large' },
  notes: { keySound: 'creamy', keyVolume: 60 },
  ui: { on: false, volume: 50 },
  room: {
    wall: '#b98a68', floor: '#8a5a3c', bed: '#c9583f', rug: '#e2b877', light: 'lamp', lightColor: '#ffbd80', view: 'stars',
    setup: 'both', desk: '#c69365', deskStyle: 'classic', chair: '#d9703f',
    skin: '#f0c4a0', hair: '#3b2418', hairStyle: 'bob', top: '#e8d9c0',
    plant: true, cat: true, lights: true, pictures: true, shelf: true, showRug: true, lounge: true, guitar: true, wallShelf: true, clock: true, moon: true, photos: true, hanging: true, floorBits: true, follow: false,
  },
};

const listeners = new Set();
const authListeners = new Set();
const LOCAL_KEY = 'nook:data';

const blank = () => Object.fromEntries(COLLECTIONS.map((c) => [c, []]));

export const store = {
  mode: 'local',
  recaptchaSiteKey: null,
  canOpenLinks: false,
  version: '1.0.0',
  user: null,
  data: blank(),
  prefs: structuredClone(DEFAULTS),
  /** fn(name) runs after a collection, or 'prefs', changes. Returns an unsubscribe function. */
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  onAuth(fn) { authListeners.add(fn); },
  find: (col, id) => store.data[col].find((x) => x.id === id),
};

const emit = (name) => [...listeners].forEach((fn) => fn(name));
const emitAuth = () => authListeners.forEach((fn) => fn(store.user));

function mergePrefs(saved = {}) {
  // Settings that no longer exist are dropped, so old saves do not linger.
  store.prefs = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => {
    const merged = { ...d, ...saved[k] };
    for (const key of Object.keys(saved[k] || {})) if (!(key in d)) delete merged[key];
    return [k, merged];
  }));
  // Kept on the device too, so the login screen and first paint match your settings.
  try { localStorage.setItem('nook:settings', JSON.stringify(store.prefs.settings)); } catch {}
}

function readLocal() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(LOCAL_KEY)) || {}; } catch {}
  store.data = { ...blank(), ...saved.data };
  mergePrefs(saved.prefs);
}
function writeLocal() {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ data: store.data, prefs: store.prefs })); }
  catch { toast('This browser is out of storage, so the last change was not saved.'); }
}

function resumeLocal() {
  if (localStorage.getItem('nook:local-user')) { store.user = { name: 'You', local: true }; readLocal(); }
}

export async function initStore() {
  try { mergePrefs({ settings: JSON.parse(localStorage.getItem('nook:settings')) || {} }); } catch {}
  const { recaptchaSiteKey, canOpenLinks, version } = await fetch('/api/config').then((r) => r.json());
  store.recaptchaSiteKey = recaptchaSiteKey;
  store.canOpenLinks = Boolean(canOpenLinks);
  store.version = version || '1.0.0';
  addEventListener('storage', (e) => {
    if (e.key === LOCAL_KEY && store.user?.local) { readLocal(); [...COLLECTIONS, 'prefs'].forEach(emit); }
  });
  // Everything lives in this browser, so Nook opens straight away.
  store.user = { name: 'You', local: true };
  readLocal();
}

export function add(col, item) {
  const id = item.id || crypto.randomUUID();
  setMany(col, [[id, { createdAt: Date.now(), ...item, id }]]);
  return id;
}
export const update = (col, id, patch) => setMany(col, [[id, patch]]);

export function setMany(col, changes) {
  if (!changes.length) return;
  for (const [id, patch] of changes) {
    const i = store.data[col].findIndex((x) => x.id === id);
    if (i < 0) store.data[col].push({ ...patch, id });
    else store.data[col][i] = { ...store.data[col][i], ...patch };
  }
  writeLocal();
  emit(col);
}
export function remove(col, id) {
  store.data[col] = store.data[col].filter((x) => x.id !== id);
  writeLocal();
  emit(col);
}

/**
 * Puts a whole list of items into a collection in one go, replacing what was
 * there. Used when a backup is imported.
 */
export function replaceAll(col, items) {
  store.data[col] = items.map((x) => ({ ...x, id: x.id || crypto.randomUUID() }));
  writeLocal();
  emit(col);
}

/** Replaces the settings in a group, for example when a backup is imported. */
export function replacePrefs(group, values) {
  mergePrefs({ ...store.prefs, [group]: { ...DEFAULTS[group], ...values } });
  writeLocal();
  emit('prefs');
}
export function setPrefs(group, patch) {
  mergePrefs({ ...store.prefs, [group]: { ...store.prefs[group], ...patch } });
  writeLocal();
  emit('prefs');
}

/** The settings as plain text, used by the settings page and by a backup. */
export const prefsOf = () => structuredClone(store.prefs);

export const auth = {
  /** Marks this browser as the one holding the work. */
  local() { localStorage.setItem('nook:local-user', '1'); store.user = { name: 'You', local: true }; readLocal(); emitAuth(); },
  async signOut() {
    localStorage.removeItem('nook:local-user'); // Data stays, ready for next time.
    store.user = null; store.data = blank(); emitAuth();
  },
};
