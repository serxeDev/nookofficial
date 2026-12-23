// Runs the real store.js against a stand-in for the browser's localStorage.
import test from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
globalThis.addEventListener = () => {};
globalThis.fetch = async () => ({ json: async () => ({ canOpenLinks: false, version: '1.0.0' }) });

const { store, initStore, add, update, setMany, remove, setPrefs, replaceAll, replacePrefs, DEFAULTS } = await import('../public/js/store.js');
await initStore();
const saved = () => JSON.parse(kept.get('nook:data'));

test('items are saved and come back', () => {
  const id = add('tasks', { title: 'One', status: 'todo', doneAt: null });
  assert.equal(saved().data.tasks[0].title, 'One');
  assert.equal(store.find('tasks', id).title, 'One');
  update('tasks', id, { status: 'done' });
  assert.deepEqual([store.find('tasks', id).title, store.find('tasks', id).status], ['One', 'done']);
  remove('tasks', id);
  assert.equal(store.data.tasks.length, 0);
});

test('several changes go in one write, and link lists stay lists', () => {
  const a = add('linkGroups', { name: 'A', links: [{ url: 'https://example.com/', title: '' }] });
  assert.ok(Array.isArray(store.find('linkGroups', a).links));
  setMany('tasks', [['x', { title: 'X' }], ['y', { title: 'Y' }]]);
  assert.equal(store.data.tasks.length, 2);
});

test('preferences save one field and keep the other defaults', () => {
  setPrefs('settings', { drift: false });
  setPrefs('room', { wall: '#5f7385' });
  assert.deepEqual(saved().prefs.settings, { ...DEFAULTS.settings, drift: false });
  assert.deepEqual(store.prefs.room, { ...DEFAULTS.room, wall: '#5f7385' });
});

test('a whole collection can be replaced, as an import does', () => {
  replaceAll('notes', [{ id: 'n1', body: 'one' }, { id: 'n2', body: 'two' }]);
  assert.equal(store.data.notes.length, 2);
  assert.equal(saved().data.notes.length, 2);
  replaceAll('notes', [{ id: 'n3', body: 'three' }]);
  assert.equal(store.data.notes.length, 1);
  assert.equal(saved().data.notes[0].id, 'n3');
});

test('a group of settings can be replaced, as an import does', () => {
  replacePrefs('pomodoro', { focus: 50 });
  assert.equal(store.prefs.pomodoro.focus, 50);
  assert.equal(store.prefs.pomodoro.short, DEFAULTS.pomodoro.short);
});

test('the app opens straight away, with no account', () => {
  assert.deepEqual(store.user, { name: 'You', local: true });
  assert.equal(store.mode, 'local');
});
