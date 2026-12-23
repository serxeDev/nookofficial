import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { CodeError } from './codes.js';

/** Firebase accounts, through the Admin SDK. Null until the private key file is in place. */
export function connectAccounts(root, file = './service-account.json') {
  const full = path.resolve(root, file);
  if (!fs.existsSync(full)) return null;
  const auth = getAuth(initializeApp({ credential: cert(JSON.parse(fs.readFileSync(full, 'utf8'))) }));
  const find = async (email) => {
    try { return await auth.getUserByEmail(email); }
    catch (e) { if (e.code === 'auth/user-not-found') return null; throw e; }
  };
  return {
    find,
    async create({ email, password, name }) {
      try { await auth.createUser({ email, password, displayName: name || undefined, emailVerified: true }); }
      catch (e) { if (e.code === 'auth/email-already-exists') throw new CodeError('An account with this email already exists. Sign in instead.', 409); throw e; }
    },
    async setPassword(email, password) {
      const user = await find(email);
      if (!user) throw new CodeError('That account no longer exists.', 404);
      await auth.updateUser(user.uid, { password, emailVerified: true });
      await auth.revokeRefreshTokens(user.uid); // Signs out every other device
    },
  };
}

const MAIL = {
  signup: { subject: (c) => `${c} is your Nook code`, title: 'Confirm your email', body: 'Enter this code to finish creating your Nook account.' },
  reset: { subject: (c) => `${c} is your Nook password code`, title: 'Reset your password', body: 'Enter this code to choose a new password.' },
  exists: { subject: () => 'You already have a Nook account', title: 'You already have an account', body: 'Someone tried to create a Nook account with this email, but one already exists. Sign in, or choose Forgot password if you need a new one.' },
};

export function connectMail(user, password) {
  if (!user || !password) return null;
  const transport = nodemailer.createTransport({ service: 'gmail', auth: { user, pass: password.replace(/\s/g, '') }, connectionTimeout: 15_000 });
  const send = (kind, to, code) => {
    const m = MAIL[kind];
    const after = code ? 'It works for 10 minutes. If you did not ask for it, ignore this email and never share the code.' : 'If this was not you, there is nothing to do.';
    return transport.sendMail({
      from: { name: 'Nook', address: user }, to, subject: m.subject(code),
      text: `${m.title}\n\n${m.body}\n\n${code ? `${code}\n\n` : ''}${after}`,
      html: `<div style="background:#0a0a0a;padding:32px 16px;font-family:Arial,sans-serif;color:#f0f0f0"><div style="max-width:440px;margin:auto;background:#141414;border:1px solid #333;border-radius:14px;padding:32px"><h1 style="font-size:22px;margin:0 0 12px">${m.title}</h1><p style="color:#ccc;line-height:1.5;margin:0 0 24px">${m.body}</p>${code ? `<p style="font:bold 34px monospace;letter-spacing:10px;background:#fff;color:#0a0a0a;border-radius:10px;padding:16px;text-align:center;margin:0 0 24px">${code}</p>` : ''}<p style="color:#999;font-size:13px;line-height:1.5;margin:0">${after}</p></div></div>`,
    });
  };
  return { send, verify: () => transport.verify() };
}

/** reCAPTCHA v3: scores each request from 0 (bot) to 1 (person). */
export async function humanCheck(secret, token, action, minScore = 0.5) {
  if (typeof token !== 'string' || !token || token.length > 5000) return false;
  const res = await fetch('https://www.google.com/recaptcha/api/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token }), signal: AbortSignal.timeout(10_000) });
  const r = await res.json();
  return r.success === true && r.action === action && r.score >= minScore;
}
