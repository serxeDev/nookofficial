// Runs the real store.js against an in-memory stand-in for the Realtime Database SDK.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const FAKES = {
  app: 'export const initializeApp = () => ({});',
  auth: `export const getAuth = () => ({});
    export const onAuthStateChanged = (a, fn) => { fn({ uid: 'u1', email: 'a@example.com' }); };`,
  database: `const db = globalThis.db = { tree: {}, subs: [], writes: [] };
    const read = (p) => p.split('/').reduce((n, k) => n?.[k], db.tree) ?? null;
    const prune = (n) => { for (const k in n) { if (n[k] === null) delete n[k]; else if (typeof n[k] === 'object') { prune(n[k]); if (!Object.keys(n[k]).length) delete n[k]; } } };
    export const getDatabase = () => db, ref = (d, p) => p, query = (p) => p, orderByKey = () => 0, limitToLast = () => 0;
    export const onValue = (p, fn) => { const s = () => fn({ val: () => structuredClone(read(p)) }); db.subs.push(s); s(); return () => { db.subs = db.subs.filter((x) => x !== s); }; };
    export const update = async (base, paths) => {
      for (const [k, v] of Object.entries(paths)) {
        if (v === undefined) throw new Error('undefined at ' + k);
        const keys = (base + '/' + k).split('/'), last = keys.pop();
        let n = db.tree; for (const x of keys) n = n[x] ??= {};
        n[last] = structuredClone(v);
      }
      prune(db.tree); db.writes.push(paths); db.subs.forEach((s) => s());
    };`,
};
registerHooks({
  resolve: (s, c, next) => (s.startsWith('https://www.gstatic.com/') ? { url: s, shortCircuit: true } : next(s, c)),
  load: (u, c, next) => (u.startsWith('https://www.gstatic.com/') ? { format: 'module', source: FAKES[u.match(/firebase-(\w+)\.js/)[1]], shortCircuit: true } : next(u, c)),
});
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
globalThis.addEventListener = () => {};
globalThis.fetch = async () => ({ json: async () => ({ firebase: { apiKey: 'x' }, recaptchaSiteKey: null }) });

const { store, initStore, add, update, setMany, remove, setPrefs, DEFAULTS } = await import('../public/js/store.js');
await initStore();
const saved = () => globalThis.db.tree.users.u1;

test('items are saved under the signed-in user and come back', () => {
  const id = add('tasks', { title: 'One', status: 'todo', doneAt: null });
  assert.equal(saved().tasks[id].title, 'One');
  assert.equal(store.find('tasks', id).title, 'One');
  update('tasks', id, { status: 'done' });
  assert.deepEqual([store.find('tasks', id).title, store.find('tasks', id).status], ['One', 'done']);
  assert.deepEqual(Object.keys(globalThis.db.writes.at(-1)), [`tasks/${id}/status`]);
  remove('tasks', id);
  assert.equal(store.data.tasks.length, 0);
});
test('several changes go in one write, and link lists stay lists', () => {
  const a = add('linkGroups', { name: 'A', links: [{ url: 'https://example.com/', title: '' }] });
  assert.ok(Array.isArray(store.find('linkGroups', a).links));
  const before = globalThis.db.writes.length;
  setMany('tasks', [['x', { title: 'X' }], ['y', { title: 'Y' }]]);
  assert.equal(globalThis.db.writes.length, before + 1);
  assert.equal(store.data.tasks.length, 2);
});
test('preferences save one field and keep the other defaults', () => {
  setPrefs('settings', { drift: false });
  setPrefs('room', { wall: '#5f7385' });
  assert.deepEqual(saved().prefs, { settings: { drift: false }, room: { wall: '#5f7385' } });
  assert.deepEqual(store.prefs.settings, { ...DEFAULTS.settings, drift: false });
});
