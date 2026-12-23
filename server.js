import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createCodes } from './server/codes.js';
import { authRoutes } from './server/auth-routes.js';
import { openLinkRoute, isLocalHost } from './server/open-link.js';
import { connectAccounts, connectMail, humanCheck } from './server/services.js';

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

// Firebase web config is public by design. Access is enforced by database.rules.json.
app.get('/api/config', (req, res) => {
  const e = process.env;
  const firebase = {
    apiKey: e.FIREBASE_API_KEY,
    authDomain: e.FIREBASE_AUTH_DOMAIN,
    databaseURL: e.FIREBASE_DATABASE_URL,
    projectId: e.FIREBASE_PROJECT_ID,
    appId: e.FIREBASE_APP_ID,
    messagingSenderId: e.FIREBASE_MESSAGING_SENDER_ID,
    storageBucket: e.FIREBASE_STORAGE_BUCKET,
  };
  const ready = firebase.apiKey && firebase.authDomain && firebase.databaseURL && firebase.projectId && firebase.appId;
  res.set('Cache-Control', 'no-store').json({ firebase: ready ? firebase : null, recaptchaSiteKey: e.RECAPTCHA_SITE_KEY || null, canOpenLinks: runsLocally, version: VERSION });
});

if (runsLocally) app.use('/api/open-link', openLinkRoute());

const env = process.env;
let accounts = null;
try { accounts = connectAccounts(root, env.FIREBASE_SERVICE_ACCOUNT); }
catch (e) { console.error('The Firebase service account file could not be used:', e.message); }
const mail = connectMail(env.SMTP_EMAIL, env.SMTP_PASSWORD);
const missing = [
  !accounts && 'Firebase service account file',
  !mail && 'SMTP email and password',
  !(env.RECAPTCHA_SITE_KEY && env.RECAPTCHA_SECRET_KEY) && 'reCAPTCHA keys',
].filter(Boolean);
if (!env.FIREBASE_API_KEY) console.log('Login is off: Firebase is not set in .env, so everything is kept in the browser.');
else if (missing.length) console.warn(`Create account and Forgot password are off. Missing: ${missing.join(', ')}. See README.md.`);
mail?.verify().catch((e) => console.error('Gmail refused the SMTP login, so codes will not arrive:', e.message));
app.use('/api/auth', authRoutes({
  codes: createCodes({ accounts, sendMail: mail?.send }),
  isHuman: (token, action) => humanCheck(env.RECAPTCHA_SECRET_KEY, token, action),
  missing,
}));

app.use('/vendor/three', express.static(path.join(modules, 'three/build')));
app.use('/vendor/three-addons', express.static(path.join(modules, 'three/examples/jsm')));
app.use('/vendor/jspdf', express.static(path.join(modules, 'jspdf/dist')));
app.use('/fonts', express.static(path.join(modules, '@fontsource')));
app.use('/fonts-variable', express.static(path.join(modules, '@fontsource-variable')));
app.use(express.static(path.join(root, 'public')));

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || 'localhost';
app.listen(port, host, (err) => {
  if (err) { console.error(err.message); process.exit(1); }
  console.log(`Nook is running at http://${host}:${port}`);
});
