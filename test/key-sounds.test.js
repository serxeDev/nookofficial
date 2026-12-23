import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY_SOUNDS, renderKey } from '../public/js/key-sounds.js';

const RATE = 16000;
/** Average pitch of a sound: low is deep, high is bright. */
function brightness(x) {
  let sum = 0, weighted = 0;
  for (let f = 80; f < 7000; f += 80) {
    let re = 0, im = 0;
    x.forEach((v, i) => { re += v * Math.cos((2 * Math.PI * f * i) / RATE); im += v * Math.sin((2 * Math.PI * f * i) / RATE); });
    const p = re * re + im * im; sum += p; weighted += p * f;
  }
  return weighted / sum;
}
test('five key sounds, all clean, short and clearly different', () => {
  assert.equal(Object.keys(KEY_SOUNDS).length, 5);
  const pitch = {};
  for (const id in KEY_SOUNDS) {
    for (const kind of ['key', 'big', 'up']) {
      const x = renderKey(id, kind, 1, RATE);
      assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) <= 1.0001));
      assert.ok(Math.max(...x.slice(RATE * 0.15).map(Math.abs)) < 0.03, `${id} ${kind} rings too long`);
    }
    pitch[id] = brightness(renderKey(id, 'key', 1, RATE));
  }
  console.log(pitch);
  assert.ok(pitch.thocky < pitch.creamy && pitch.creamy < pitch.clacky && pitch.creamy < pitch.clicky);
});
