import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, ITEMS, isIn, looksOf, originalOf, patchOf } from '../public/js/room/items.js';
import { PIECES, clash, homes, keepIn, extent, readLayout } from '../public/js/room/layout.js';
import { DEFAULTS } from '../public/js/store.js';

const room = () => structuredClone(DEFAULTS.room);
const hex = /^#[0-9a-f]{6}$/;

test('every piece of furniture can be opened, and every item belongs to a category', () => {
  for (const id of Object.keys(PIECES)) assert.ok(ITEMS[id], id);
  const cats = CATEGORIES.map(([c]) => c);
  for (const it of Object.values(ITEMS)) { assert.ok(it.name && cats.includes(it.cat), it.id); assert.ok(it.props.length, it.id); }
});

test('the originals in the catalogue are the defaults of the app', () => {
  for (const it of Object.values(ITEMS)) for (const p of it.props) {
    if (p.pref) assert.equal(p.def, DEFAULTS.room[p.pref], `${it.id}.${p.k}`);
    if (p.kind === 'color') { assert.match(p.def, hex); assert.ok(p.list.includes(p.def), `${it.id}.${p.k}`); p.list.forEach((c) => assert.match(c, hex)); }
    if (p.kind === 'pick') assert.ok(p.options.some(([v]) => v === p.def), `${it.id}.${p.k}`);
  }
});

test('changing one item leaves the others alone, and it can go back', () => {
  let r = room();
  r = { ...r, ...patchOf(r, 'plantBig', { leaf: '#111111' }) };
  assert.equal(looksOf(r, 'plantBig').leaf, '#111111');
  assert.equal(looksOf(r, 'plantSmall').leaf, ITEMS.plantSmall.props[0].def);
  r = { ...r, ...patchOf(r, 'desk', { top: '#222222', mug: '#333333' }) };
  assert.equal(r.desk, '#222222');
  r = { ...r, ...patchOf(r, 'plantBig', { on: false }) };
  r = { ...r, ...originalOf(r, 'plantBig') }; r = { ...r, ...originalOf(r, 'desk') };
  assert.deepEqual(looksOf(r, 'plantBig'), looksOf(room(), 'plantBig'));
  assert.deepEqual(looksOf(r, 'desk'), looksOf(room(), 'desk'));
  assert.equal(isIn(r, 'plantBig'), false, 'the look goes back, not the place in the room');
});

test('older switches still count until an item has its own say', () => {
  let r = { ...room(), pictures: false, lights: false };
  assert.equal(isIn(r, 'picture1'), false); assert.equal(isIn(r, 'lights'), false);
  r = { ...r, ...patchOf(r, 'picture1', { on: true }) };
  assert.equal(isIn(r, 'picture1'), true); assert.equal(isIn(r, 'picture2'), false);
  assert.equal(looksOf({ ...room(), lightColor: '#7fc4ff' }, 'lamp').glow, '#7fc4ff');
});

test('a bigger piece takes more room, stays inside, and keeps its size when saved', () => {
  const all = () => true, l = homes();
  const small = extent('beanbag', [0, 0, 0]), big = extent('beanbag', [0, 0, 0, 1.4]);
  assert.ok(big[1] - big[0] > small[1] - small[0]);
  const e = extent('shelf', keepIn('shelf', [-9, -9, 1, 1.4]));
  assert.ok(e[0] >= -3.002 && e[4] >= -2.502);
  const back = readLayout({ beanbag: [0.4, 1.6, 0, 1.4], clock: ['left', -0.62, 2.2, 99], bed: [-1.73, -1.76, 0, 1.4] }, all);
  assert.equal(back.beanbag[3], 1.4); assert.equal(back.clock[3], 1.4); assert.equal(back.bed.length, 3);
  for (const id of Object.keys(PIECES)) assert.equal(clash(id, back[id], back, all), null, id);
  assert.equal(l.beanbag.length, 3);
});
