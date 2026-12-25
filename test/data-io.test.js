import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup, mergeItems, countOf, COLLECTIONS } from '../public/js/data-io.js';

const sample = () => ({
  data: {
    tasks: [{ id: 't1', title: 'One', status: 'todo' }, { id: 't2', title: 'Two', status: 'doing' }],
    sprints: [],
    notes: [{ id: 'n1', body: 'hello', font: 'cursive' }],
    linkGroups: [{ id: 'g1', name: 'Work', links: [{ url: 'https://example.com/', title: '' }] }],
    sessions: [{ id: 'focus-1', minutes: 25, endedAt: 1700000000000 }],
  },
  prefs: { settings: { drift: false }, pomodoro: { focus: 50 }, notes: { keySound: 'thocky' }, room: { wall: '#5f7385' } },
});

test('a backup holds every collection and every group of settings', () => {
  const backup = buildBackup(sample(), new Date('2026-01-02T03:04:05Z'));
  assert.equal(backup.app, 'nook');
  assert.equal(backup.exportedAt, '2026-01-02T03:04:05.000Z');
  assert.deepEqual(Object.keys(backup.data), COLLECTIONS);
  assert.equal(backup.data.tasks.length, 2);
  assert.equal(backup.data.notes[0].body, 'hello');
  assert.equal(backup.prefs.settings.drift, false);
  assert.equal(backup.prefs.room.wall, '#5f7385');
});

test('a backup survives a trip through text', () => {
  const backup = buildBackup(sample());
  const back = parseBackup(JSON.stringify(backup));
  assert.equal(back.ok, true);
  assert.deepEqual(back.backup.data.tasks, backup.data.tasks);
  assert.deepEqual(back.backup.data.linkGroups, backup.data.linkGroups);
  assert.deepEqual(back.counts, { tasks: 2, sprints: 0, notes: 1, linkGroups: 1, sessions: 1, boards: 0 });
});

test('a file that is not a backup is turned away with a reason', () => {
  assert.equal(parseBackup('not json at all').ok, false);
  assert.equal(parseBackup('[]').ok, false);
  assert.equal(parseBackup('{"app":"other"}').ok, false);
  assert.match(parseBackup('{"data":{"tasks":"nope"}}').error, /tasks/);
});

test('items without an id are given one, and junk is dropped', () => {
  const back = parseBackup('{"data":{"tasks":[{"title":"No id"},"string",{"id":7,"title":"Numeric id"}]}}');
  assert.equal(back.ok, true);
  assert.equal(back.backup.data.tasks.length, 2);
  assert.ok(back.backup.data.tasks[0].id);
  assert.equal(back.backup.data.tasks[1].id, '7');
  assert.equal(back.backup.data.notes.length, 0);
});

test('merging keeps what is already here and lets the file win', () => {
  const current = [{ id: 't1', title: 'Old', status: 'todo' }, { id: 't9', title: 'Mine', status: 'todo' }];
  const incoming = [{ id: 't1', title: 'New' }, { id: 't2', title: 'Added' }];
  const result = mergeItems(current, incoming);
  assert.equal(result.added, 1);
  assert.equal(result.changed, 1);
  assert.equal(result.items.length, 3);
  assert.equal(result.items.find((i) => i.id === 't1').title, 'New');
  assert.equal(result.items.find((i) => i.id === 't1').status, 'todo');
  assert.equal(result.items.find((i) => i.id === 't9').title, 'Mine');
});

test('counting an empty backup says zero of everything', () => {
  assert.deepEqual(countOf({}), { tasks: 0, sprints: 0, notes: 0, linkGroups: 0, sessions: 0, boards: 0 });
});
