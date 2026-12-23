import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { CodeError } from './codes.js';

/** `missing` lists setup steps still to do; `isHuman(token, action)` checks reCAPTCHA. */
export function authRoutes({ codes, isHuman, missing = [], limits = { request: 10, confirm: 30 } }) {
  const router = express.Router();
  const limit = (max) => rateLimit({ windowMs: 15 * 60_000, limit: max, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Wait 15 minutes, then try again.' } });
  const handle = (fn) => async (req, res) => {
    try {
      if (missing.length) throw new CodeError(`Email codes are not ready on this server. Missing: ${missing.join(', ')}.`, 503);
      await fn(req.body ?? {});
      res.json({ ok: true });
    } catch (e) {
      if (!(e instanceof CodeError)) console.error('Account request failed:', e.message);
      res.status(e.status || 500).json({ error: e instanceof CodeError ? e.message : 'Something went wrong on the server. Try again.' });
    }
  };
  router.use(express.json({ limit: '10kb' }));
  router.post('/request-code', limit(limits.request), handle(async ({ purpose, email, token }) => {
    if (!(await isHuman(token, 'request_code'))) throw new CodeError('The robot check did not pass. Reload the page and try again.', 403);
    await codes.request(purpose, email);
  }));
  router.post('/confirm-code', limit(limits.confirm), handle((body) => codes.confirm(body)));
  router.use((err, req, res, next) => res.status(400).json({ error: 'That request could not be read.' }));
  return router;
}
