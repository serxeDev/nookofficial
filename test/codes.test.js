import test from 'node:test';
import assert from 'node:assert/strict';
import { createCodes, LIMITS } from '../server/codes.js';

function setup(existing = []) {
  const users = new Map(existing.map((e) => [e, { password: 'old-password' }]));
  const mail = [], clock = { t: 1_000_000 };
  let n = 100000;
  const codes = createCodes({
    accounts: {
      find: async (e) => users.get(e) || null,
      create: async ({ email, password, name }) => { users.set(email, { password, name }); },
      setPassword: async (e, password) => { users.get(e).password = password; },
    },
    sendMail: async (kind, to, code) => { mail.push({ kind, to, code }); },
    now: () => clock.t, newCode: () => String(n++), log() {},
  });
  return { users, mail, clock, codes };
}
const A = 'a@example.com', good = 'long enough';

test('sign-up creates the account only after the right code', async () => {
  const { users, mail, codes } = setup();
  await codes.request('signup', ' A@Example.com ');
  assert.equal(users.size, 0);
  await codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good, name: 'Ann' });
  assert.deepEqual(users.get(A), { password: good, name: 'Ann' });
});
test('a code works once', async () => {
  const { mail, codes } = setup();
  await codes.request('signup', A);
  const go = () => codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good });
  const both = await Promise.allSettled([go(), go()]);
  assert.equal(both.filter((r) => r.status === 'fulfilled').length, 1);
});
test('five wrong guesses kill the code', async () => {
  const { mail, codes } = setup();
  await codes.request('signup', A);
  for (let i = 0; i < LIMITS.attempts; i++) await assert.rejects(codes.confirm({ purpose: 'signup', email: A, code: '000000', password: good }));
  await assert.rejects(codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good }), /wrong or has expired/);
});
test('codes expire', async () => {
  const { mail, clock, codes } = setup();
  await codes.request('signup', A);
  clock.t += LIMITS.ttl;
  await assert.rejects(codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good }));
});
test('a short password does not use up the code', async () => {
  const { mail, codes } = setup();
  await codes.request('signup', A);
  await assert.rejects(codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: 'short' }), /8 to 128/);
  await codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good });
});
test('reset changes the password, and a sign-up code cannot reset', async () => {
  const { users, mail, codes } = setup([A]);
  await codes.request('reset', A);
  await assert.rejects(codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good }));
  await codes.confirm({ purpose: 'reset', email: A, code: mail[0].code, password: good });
  assert.equal(users.get(A).password, good);
});
test('the answer does not reveal who has an account', async () => {
  const { mail, codes } = setup([A]);
  assert.equal(await codes.request('reset', 'nobody@example.com'), undefined);
  assert.equal(await codes.request('signup', A), undefined);
  assert.deepEqual(mail, [{ kind: 'exists', to: A, code: undefined }]);
});
test('sending is limited per address', async () => {
  const { clock, codes } = setup();
  await codes.request('signup', A);
  await assert.rejects(codes.request('signup', A), /just sent/);
  for (let i = 1; i < LIMITS.perHour; i++) { clock.t += LIMITS.cooldown; await codes.request('signup', A); }
  clock.t += LIMITS.cooldown;
  await assert.rejects(codes.request('signup', A), /in an hour/);
});
test('a new code replaces the old one', async () => {
  const { mail, clock, codes } = setup();
  await codes.request('signup', A);
  clock.t += LIMITS.cooldown;
  await codes.request('signup', A);
  await assert.rejects(codes.confirm({ purpose: 'signup', email: A, code: mail[0].code, password: good }));
  await codes.confirm({ purpose: 'signup', email: A, code: mail[1].code, password: good });
});
