import express from 'express';
import { spawn } from 'node:child_process';
import { rateLimit } from 'express-rate-limit';

export const isLocalHost = (name) => ['localhost', '127.0.0.1', '[::1]', '::1'].includes(name);

/** Opens an address in this computer's default browser. No shell is involved, so the address is only ever data. */
export function openInBrowser(url) {
  const [cmd, ...args] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', url] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
  return new Promise((ok, no) => {
    const child = spawn(cmd, args, { stdio: 'ignore', windowsHide: true });
    child.once('error', no);
    child.once('spawn', () => { child.unref(); ok(); });
  });
}

/**
 * Browsers only let a page open one tab for each click. When Nook runs on your own computer
 * the server can open the rest. Only Nook's own page may ask: other sites fail the Origin check.
 */
export function openLinkRoute(open = openInBrowser) {
  const router = express.Router();
  router.post('/', rateLimit({ windowMs: 60_000, limit: 120, legacyHeaders: false }), express.json({ limit: '10kb' }), async (req, res) => {
    const host = req.headers.host || '';
    const local = isLocalHost(host.replace(/:\d+$/, '')) && /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '');
    if (!local || req.headers.origin !== `http://${host}`) return res.status(403).json({ error: 'Only Nook on this computer can open links.' });
    let url;
    try { url = new URL(req.body?.url); } catch { /* handled below */ }
    if (!url || !['http:', 'https:'].includes(url.protocol)) return res.status(400).json({ error: 'That is not a web address.' });
    try { await open(url.href); res.json({ ok: true }); }
    catch (e) { console.error('Could not open a link:', e.message); res.status(500).json({ error: 'The browser did not start.' }); }
  });
  return router;
}
