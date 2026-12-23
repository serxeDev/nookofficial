import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { authRoutes } from '../server/auth-routes.js';

async function serve(t, options) {
  const app = express().use('/api/auth', authRoutes(options));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  return (path, body) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
}
const codes = { request: async () => {}, confirm: async () => { throw new Error('secret detail'); } };

test('no code is sent when the robot check fails', async (t) => {
  let sent = 0;
  const post = await serve(t, { codes: { ...codes, request: async () => { sent++; } }, isHuman: async (token) => token === 'ok' });
  assert.equal((await post('request-code', { purpose: 'signup', email: 'a@b.co', token: 'bad' })).status, 403);
  assert.equal(sent, 0);
  assert.equal((await post('request-code', { purpose: 'signup', email: 'a@b.co', token: 'ok' })).status, 200);
  assert.equal(sent, 1);
});
test('setup problems, bad JSON and internal errors are answered safely', async (t) => {
  const off = await serve(t, { codes, isHuman: async () => true, missing: ['x'] });
  assert.equal((await off('request-code', {})).status, 503);
  const on = await serve(t, { codes, isHuman: async () => true });
  assert.equal((await on('confirm-code', '{')).status, 400);
  const res = await on('confirm-code', {});
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes('secret detail'));
});
test('repeated requests from one address are cut off', async (t) => {
  const post = await serve(t, { codes, isHuman: async () => true, limits: { request: 2, confirm: 2 } });
  const seen = [];
  for (let i = 0; i < 3; i++) seen.push((await post('request-code', {})).status);
  assert.deepEqual(seen, [200, 200, 429]);
});
