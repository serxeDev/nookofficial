import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, ROOM, homes, isShown, clash, extent, keepIn, problem, freeSpot, readLayout, walkway, boxesOf, spotsFor } from '../public/js/room/layout.js';

const all = () => true;

test('the room starts with everything inside it, nothing overlapping, and a way to the bed', () => {
  const l = homes();
  for (const id of Object.keys(PIECES)) {
    assert.equal(clash(id, l[id], l, all), null, `${id} overlaps`);
    assert.deepEqual(keepIn(id, l[id]), l[id], `${id} sticks out`);
  }
  assert.ok(walkway(l, all));
  assert.deepEqual(readLayout({}, all), l);
});

test('a taken place is refused with a reason, and a free one is not', () => {
  const l = homes();
  assert.match(problem('beanbag', [-1.7, -1.7, 0], l, all), /bed/);
  assert.match(problem('shelf', [0, -2.29, 1], l, all), /window|desk/);
  assert.match(problem('picture1', ['back', -0.75, 1.8], l, all), /window/);
  assert.equal(problem('beanbag', [0.6, 1.9, 0], { ...l, cat: [2, 1, 0] }, all, true) === null, clash('beanbag', [0.6, 1.9, 0], { ...l, cat: [2, 1, 0] }, all) === null);
  assert.equal(problem('rug', keepIn('rug', [-1.7, -1.7, 0]), l, all, true), null, 'a rug may lie under furniture');
});

test('walls hold pieces in, turned or not', () => {
  for (const id of Object.keys(PIECES)) for (const p of PIECES[id].wall ? [['back', 99, 99], ['left', -99, -99]] : [0, 1, 2, 3].map((r) => [99, -99, r])) {
    const e = extent(id, keepIn(id, p));
    assert.ok(e[0] >= ROOM.x0 - 0.002 && e[1] <= ROOM.x1 + 0.002 && e[4] >= ROOM.z0 - 0.002 && e[5] <= ROOM.z1 + 0.002 && e[3] <= ROOM.top + 0.002, id);
  }
});

test('hidden things take no room, and find another place when theirs is gone', () => {
  const l = homes(), noLounge = isShown(new Proxy({ lounge: false }, { get: (t, k) => t[k] ?? true }));
  const taken = { ...l, desk: [2, 0.8, 0] };
  assert.equal(clash('desk', taken.desk, taken, noLounge), null);
  const back = readLayout(taken, all);
  assert.deepEqual(back.desk, taken.desk);
  for (const id of Object.keys(PIECES)) assert.equal(clash(id, back[id], back, all), null, id);
});

test('broken saved layouts fall back to the start', () => {
  assert.deepEqual(readLayout({ desk: 'x', bed: [null, 1, 0], clock: ['roof', 1, 1], lamp: [1, 1, 7], nope: [1, 2, 3] }, all), homes());
  assert.deepEqual(readLayout(null, all), homes());
});

test('the walk goes round furniture, and a closed way is noticed', () => {
  const l = readLayout({ ...homes(), shelf: [-0.6, -0.2, 0], bed: [-1.77, 1.5, 0] }, all);
  const way = walkway(l, all);
  assert.ok(way);
  const solid = Object.keys(PIECES).filter((id) => !PIECES[id].wall && !PIECES[id].flat && !PIECES[id].small).flatMap((id) => boxesOf(id, l[id]).filter((b) => b[2] < 1.3));
  for (const [x, z] of way) assert.ok(!solid.some((b) => x > b[0] && x < b[1] && z > b[4] && z < b[5]), `walks through something at ${x}, ${z}`);
  for (let i = 1; i < way.length; i++) assert.ok(Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]) < 0.31);

  // Bed in the front left corner, shut in by the shelf and the beanbag.
  const only = (id) => ['desk', 'bed', 'shelf', 'beanbag'].includes(id);
  const shut = { ...homes(), bed: [-1.77, 1.8, 0], shelf: [-1.77, 0.85, 1], beanbag: [0.6, 1.2, 0] };
  assert.ok(walkway(shut, only), 'still open at the foot of the bed');
  shut.beanbag = [0, 1.95, 0];
  assert.equal(walkway(shut, only), null);
  assert.match(problem('beanbag', shut.beanbag, { ...shut, beanbag: [0.6, 1.2, 0] }, only, true), /blocks the way/);
  assert.ok(spotsFor(shut, null).way.length === 2);
});

test('small things move aside for furniture', () => {
  const l = homes(), at = keepIn('beanbag', [1.35, 1.95, 0]);
  assert.equal(problem('beanbag', at, l, all, true), null);
  assert.match(problem('bowl', [2.05, 1.15, 0], l, all), /beanbag/);
  const after = readLayout({ ...l, beanbag: at }, all);
  assert.deepEqual(after.beanbag, at);
  assert.notDeepEqual(after.bowl, l.bowl);
  assert.equal(clash('bowl', after.bowl, after, all), null);
});

test('the closest free place really is free', () => {
  const l = homes(), p = freeSpot('beanbag', [-1.7, -1.7, 0], l, all, { needWay: true });
  assert.equal(problem('beanbag', p, l, all, true), null);
});
