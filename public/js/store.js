import { toast } from './ui.js';

const FIREBASE_CDN = 'https://www.gstatic.com/firebasejs/13.5.1';
const COLLECTIONS = ['tasks', 'sprints', 'notes', 'linkGroups', 'sessions'];

export const DEFAULTS = {
  settings: {
    dots: true, drift: true, textSize: 'medium', density: 'comfortable', reduceMotion: false,
    startPage: 'dashboard', clock: '12', volume: 60, notify: false, confirmDelete: true,
  },
  pomodoro: { focus: 25, short: 5, long: 15, every: 4, autoBreak: true, autoFocus: false },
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
let fb = null;          // Firebase handles when configured
let unsubscribe = [];
const cloud = () => fb && !store.user?.local; // Local use stays available even with Firebase set up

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
  const { firebase, recaptchaSiteKey, canOpenLinks, version } = await fetch('/api/config').then((r) => r.json());
  store.recaptchaSiteKey = recaptchaSiteKey;
  store.canOpenLinks = Boolean(canOpenLinks);
  store.version = version || '1.0.0';
  addEventListener('storage', (e) => {
    if (e.key === LOCAL_KEY && store.user?.local) { readLocal(); [...COLLECTIONS, 'prefs'].forEach(emit); }
  });
  if (!firebase) { store.user = { name: 'You', local: true }; readLocal(); return; } // No accounts set up: open straight away
  let app, auth, rtdb;
  try {
    [app, auth, rtdb] = await Promise.all(['app', 'auth', 'database'].map((m) => import(`${FIREBASE_CDN}/firebase-${m}.js`)));
  } catch (e) { resumeLocal(); throw e; } // Offline: local use still works
  store.mode = 'firebase';
  const instance = app.initializeApp(firebase);
  fb = { ...auth, ...rtdb, a: auth.getAuth(instance), db: rtdb.getDatabase(instance) };
  await new Promise((resolve) => {
    fb.onAuthStateChanged(fb.a, async (u) => {
      unsubscribe.forEach((f) => f());
      unsubscribe = [];
      store.data = blank();
      store.user = u && { uid: u.uid, name: u.displayName || u.email, email: u.email };
      if (u) await subscribe(u.uid);
      else resumeLocal();
      emitAuth();
      resolve();
    });
  });
}

/** Live listeners for this user's data. Resolves once preferences have loaded. */
function subscribe(uid) {
  const failed = (e) => toast(/permission_denied/i.test(e.code || e.message)
    ? 'The database refused access. Publish database.rules.json in your Firebase console, and check this email is verified.' : `Could not sync: ${e.message}`, 9000);
  const at = (p) => fb.ref(fb.db, `users/${uid}/${p}`);
  for (const col of COLLECTIONS) {
    // Session ids contain their end time, so the last 500 keys are the newest.
    const q = col === 'sessions' ? fb.query(at(col), fb.orderByKey(), fb.limitToLast(500)) : at(col);
    unsubscribe.push(fb.onValue(q, (snap) => {
      store.data[col] = Object.entries(snap.val() || {}).map(([id, v]) => ({ ...v, id }));
      emit(col);
    }, col === 'tasks' ? failed : () => {})); // One message is enough when access is refused
  }
  return new Promise((resolve) => {
    setTimeout(resolve, 5000); // Do not hold the app up on a slow connection
    unsubscribe.push(fb.onValue(at('prefs'), (snap) => { mergePrefs(snap.val() || {}); emit('prefs'); resolve(); }, () => resolve()));
  });
}

const syncError = (e) => toast(`That change was not saved: ${e.message}`);
/** Writes only the fields given, so edits from two devices do not overwrite each other. */
const write = (paths) => fb.update(fb.ref(fb.db, `users/${store.user.uid}`), paths).catch(syncError);

export function add(col, item) {
  const id = item.id || crypto.randomUUID();
  setMany(col, [[id, { createdAt: Date.now(), ...item, id }]]);
  return id;
}
export const update = (col, id, patch) => setMany(col, [[id, patch]]);

export function setMany(col, changes) {
  if (!changes.length) return;
  if (cloud()) {
    write(Object.fromEntries(changes.flatMap(([id, patch]) => Object.entries(patch).map(([k, v]) => [`${col}/${id}/${k}`, v ?? null]))));
    return;
  }
  for (const [id, patch] of changes) {
    const i = store.data[col].findIndex((x) => x.id === id);
    if (i < 0) store.data[col].push({ ...patch, id });
    else store.data[col][i] = { ...store.data[col][i], ...patch };
  }
  writeLocal();
  emit(col);
}
export function remove(col, id) {
  if (cloud()) { write({ [`${col}/${id}`]: null }); return; }
  store.data[col] = store.data[col].filter((x) => x.id !== id);
  writeLocal();
  emit(col);
}

/**
 * Puts a whole list of items into a collection in one go, replacing what was
 * there. Used when a backup is imported.
 */
export function replaceAll(col, items) {
  // Firebase says no to empty values, so they are left out.
  const clean = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v === undefined ? null : v)));
  const list = items.map((x) => clean({ ...x, id: x.id || crypto.randomUUID() }));
  if (cloud()) {
    const paths = {};
    for (const old of store.data[col]) if (!list.some((x) => x.id === old.id)) paths[`${col}/${old.id}`] = null;
    for (const item of list) paths[`${col}/${item.id}`] = item;
    write(paths);
    return;
  }
  store.data[col] = list;
  writeLocal();
  emit(col);
}

/** Replaces the settings in a group, for example when a backup is imported. */
export function replacePrefs(group, values) {
  mergePrefs({ ...store.prefs, [group]: { ...DEFAULTS[group], ...values } });
  if (cloud()) write({ [`prefs/${group}`]: JSON.parse(JSON.stringify(store.prefs[group], (k, v) => (v === undefined ? null : v))) });
  else writeLocal();
  emit('prefs');
}
export function setPrefs(group, patch) {
  mergePrefs({ ...store.prefs, [group]: { ...store.prefs[group], ...patch } });
  if (cloud()) write(Object.fromEntries(Object.entries(patch).map(([k, v]) => [`prefs/${group}/${k}`, v])));
  else writeLocal();
  emit('prefs');
}

/** The settings as plain text, used by the settings page and by a backup. */
export const prefsOf = () => structuredClone(store.prefs);

async function post(path, body) {
  const res = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'The server did not answer properly. Try again.');
}

let captcha;
/** Loads reCAPTCHA only when a code is requested, so nobody else is tracked by it. */
async function humanToken(action) {
  const key = store.recaptchaSiteKey;
  if (!key) return '';
  captcha ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(key)}`;
    s.onload = () => window.grecaptcha.ready(ok);
    s.onerror = () => { captcha = null; no(new Error('The robot check did not load. Turn off your ad blocker for this site and try again.')); };
    document.head.append(s);
  });
  await captcha;
  try { return await window.grecaptcha.execute(key, { action }); }
  catch { throw new Error('reCAPTCHA refused this site key. It must be a v3 key that lists this domain.'); }
}

export const auth = {
  signIn: (email, password) => fb.signInWithEmailAndPassword(fb.a, email, password),
  google: () => fb.signInWithPopup(fb.a, new fb.GoogleAuthProvider()),
  /** Emails a code. `purpose` is 'signup' or 'reset'. */
  async requestCode(purpose, email) {
    await post('request-code', { purpose, email, token: await humanToken('request_code') });
  },
  /** Checks the code, creates the account or sets the password, then signs in. */
  async confirmCode(details) {
    await post('confirm-code', details);
    await fb.signInWithEmailAndPassword(fb.a, details.email.trim(), details.password);
  },
  local() { localStorage.setItem('nook:local-user', '1'); store.user = { name: 'You', local: true }; readLocal(); emitAuth(); },
  async signOut() {
    if (cloud()) return fb.signOut(fb.a);
    localStorage.removeItem('nook:local-user'); // Data stays, ready for next time.
    store.user = null; store.data = blank(); emitAuth();
  },
};
