import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { openLinkRoute } from '../server/open-link.js';

test('only our own page can open web addresses', async (t) => {
  const opened = [];
  const server = express().use('/open', openLinkRoute(async (u) => { opened.push(u); })).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const { port } = server.address(), home = `localhost:${port}`;
  const post = (url, headers = {}) => new Promise((ok) => {
    const req = http.request({ port, host: '127.0.0.1', path: '/open', method: 'POST', headers: { host: home, origin: `http://${home}`, 'content-type': 'application/json', ...headers } }, (r) => { r.resume(); ok(r.statusCode); });
    req.end(JSON.stringify({ url }));
  });
  assert.equal(await post('https://example.com/?a=1&b="x"'), 200);
  assert.equal(await post('https://example.com', { origin: 'https://evil.example' }), 403);
  assert.equal(await post('https://example.com', { host: 'evil.example', origin: 'http://evil.example' }), 403);
  for (const bad of ['file:///C:/Windows/notepad.exe', 'javascript:alert(1)', 'calc.exe', '']) assert.equal(await post(bad), 400);
  assert.deepEqual(opened, ['https://example.com/?a=1&b=%22x%22']);
});
