import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, alignOf, outline, route, headPath, boundsOf, readBoard, readBoardFile, inBox } from '../public/js/board-math.js';

const at = (x, y, type = 'box', w = 100, h = 60) => ({ type, x, y, w, h });

test('an arrow leaves and arrives on the sides that face each other', () => {
  assert.deepEqual(route(at(0, 0), at(300, 0)).points, [[100, 30], [300, 30]]);
  assert.deepEqual(route(at(300, 0), at(0, 0)).points, [[300, 30], [100, 30]]);
  assert.deepEqual(route(at(0, 0), at(0, 200)).points, [[50, 60], [50, 200]]);
  const bent = route(at(0, 0), at(300, 200));
  assert.deepEqual(bent.points, [[100, 30], [200, 30], [200, 230], [300, 230]]);
  assert.deepEqual(bent.label, [200, 130]);
});

test('arrows touch the outline of slanted and round shapes', () => {
  const [x] = route(at(0, 0, 'diamond'), at(300, 0), 15).points[0];
  assert.equal(x, 75);
  assert.ok(route(at(0, 0, 'circle'), at(300, 0), 15).points[0][0] < 100);
});

test('every shape has an outline, and arrow heads are finite', () => {
  for (const [t, d] of Object.entries(SHAPES)) assert.ok(t === 'text' || !/NaN|undefined/.test(outline(t, d.w, d.h)) && outline(t, d.w, d.h).endsWith('Z'));
  assert.ok(!headPath([[5, 5], [5, 5]]).includes('NaN'));
});

test('text stands where the shape suits it, until something else is chosen', () => {
  assert.deepEqual(alignOf({ type: 'box' }), { align: 'center', valign: 'middle' });
  assert.deepEqual(alignOf({ type: 'note' }), { align: 'left', valign: 'top' });
  const [n] = readBoard({ nodes: [{ id: 'a', ...at(0, 0), align: 'right', valign: 'roof' }] }).nodes;
  assert.deepEqual([n.align, 'valign' in n, alignOf(n).valign], ['right', false, 'middle']);
});

test('broken boards are cleaned when read', () => {
  assert.deepEqual(readBoard(undefined), { nodes: [], arrows: [] });
  const b = readBoard({ nodes: [{ id: 'a', ...at(0, 0) }, { id: 'a', ...at(9, 9) }, { id: 'b', ...at(1, 1) }, { id: 'c', type: 'cloud', x: 0, y: 0, w: 1, h: 1 }, null], arrows: [{ id: '1', from: 'a', to: 'b' }, { id: '2', from: 'a', to: 'gone' }, { id: '3', from: 'a', to: 'a' }] });
  assert.deepEqual([b.nodes.map((n) => n.id), b.arrows.map((a) => a.id)], [['a', 'b'], ['1']]);
  assert.deepEqual(boundsOf(b.nodes), { x: 0, y: 0, w: 101, h: 61 });
});

test('a selection box picks up what it touches', () => {
  const doc = { nodes: [{ id: 'a', ...at(0, 0) }, { id: 'b', ...at(300, 0) }, { id: 'c', ...at(0, 400) }], arrows: [{ id: '1', from: 'a', to: 'b' }, { id: '2', from: 'a', to: 'c' }] };
  assert.deepEqual(inBox(doc, { x: 90, y: 50, w: 250, h: 20 }), ['a', 'b', '1']);
  assert.deepEqual(inBox(doc, { x: 150, y: 10, w: 20, h: 40 }), ['1']);
  assert.deepEqual(inBox(doc, { x: 150, y: 100, w: 20, h: 40 }), []);
});

test('a whiteboard comes back from its file, and other files are turned away', () => {
  const file = readBoardFile(JSON.stringify({ name: ' Plan ', nodes: [{ id: 'a', ...at(0, 0) }], arrows: [] }));
  assert.deepEqual([file.name, file.nodes.length], ['Plan', 1]);
  for (const bad of ['hello', '[]', 'null', '{"data":{}}', '{"nodes":[{"id":1}]}']) assert.equal(readBoardFile(bad), null);
});
