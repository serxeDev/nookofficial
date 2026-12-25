import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileOf, offlineFiles, offlineWorker } from '../server/offline.js';

test('the offline copy holds everything the app loads', () => {
  const files = offlineFiles();
  for (const f of ['/index.html', '/manifest.webmanifest', '/js/main.js', '/js/room/room.js', '/vendor/three/three.module.js', '/vendor/three/three.core.js', '/vendor/three-addons/geometries/RoundedBoxGeometry.js', '/vendor/jspdf/jspdf.umd.min.js']) assert.ok(files.includes(f), f);
  for (const f of files) assert.ok(existsSync(fileOf(f)), f);
  assert.ok(!files.includes('/sw.js'));
  for (const [, font] of readFileSync('src/input.css', 'utf8').matchAll(/url\(["']?(\/fonts[^)"']+)/g)) if (existsSync('public/css/app.css')) assert.ok(files.includes(font), font);
});

test('the icons and pages in the manifest exist', () => {
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  for (const i of m.icons) {
    const png = readFileSync(fileOf(i.src));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes);
  }
});

test('the worker is complete code and stays the same until a file changes', () => {
  const code = offlineWorker('1.2.3');
  assert.doesNotThrow(() => new Function('self', 'caches', 'location', code));
  assert.ok(!/__(HASH|FILES|VERSION)__/.test(code));
  assert.equal(code, offlineWorker('1.2.3'));
  assert.notEqual(code, offlineWorker('1.2.4'));
});
