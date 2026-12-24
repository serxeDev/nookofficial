import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { openLinkRoute, isLocalHost } from './server/open-link.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const modules = path.join(root, 'node_modules');
const app = express();
app.disable('x-powered-by');
const runsLocally = isLocalHost(process.env.HOST || 'localhost');

/** The version comes from package.json, so the app and the package always agree. */
const VERSION = (() => {
  try { return JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version || '1.0.0'; }
  catch { return '1.0.0'; }
})();

app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  next();
});

app.get('/api/config', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ canOpenLinks: runsLocally, version: VERSION });
});

if (runsLocally) app.use('/api/open-link', openLinkRoute());

app.use('/vendor/three', express.static(path.join(modules, 'three/build')));
app.use('/vendor/three-addons', express.static(path.join(modules, 'three/examples/jsm')));
app.use('/vendor/jspdf', express.static(path.join(modules, 'jspdf/dist')));
app.use('/fonts', express.static(path.join(modules, '@fontsource')));
app.use('/fonts-variable', express.static(path.join(modules, '@fontsource-variable')));
app.use(express.static(path.join(root, 'public')));

// Every other address is a page of the app, so the same file is sent for all
// of them. That way the address bar shows /notes rather than /#/notes.
app.get('/{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(root, 'public', 'index.html'));
});

const port = Number(process.env.PORT) || 3000;
// Vercel and other hosts reach the app through the network, so listen on every
// interface there. On your own computer, localhost keeps it to this machine.
const host = process.env.HOST || (process.env.VERCEL ? '0.0.0.0' : 'localhost');
app.listen(port, host, (err) => {
  if (err) { console.error(err.message); process.exit(1); }
  console.log(`Nook is running at http://${host}:${port}`);
});
