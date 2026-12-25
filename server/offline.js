import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public'), modules = path.join(root, 'node_modules');

/** Where the addresses outside public/ are kept. The server serves them from here too. */
export const PACKAGES = {
  '/vendor/three': path.join(modules, 'three/build'),
  '/vendor/three-addons': path.join(modules, 'three/examples/jsm'),
  '/vendor/jspdf': path.join(modules, 'jspdf/dist'),
  '/fonts': path.join(modules, '@fontsource'),
  '/fonts-variable': path.join(modules, '@fontsource-variable'),
};

/** The file on disk behind an address of the app. */
export function fileOf(url) {
  const base = Object.keys(PACKAGES).find((b) => url.startsWith(`${b}/`));
  return base ? path.join(PACKAGES[base], url.slice(base.length)) : path.join(pub, url);
}

const walk = (dir, at = '') => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(dir, f.name), `${at}/${f.name}`) : [`${at}/${f.name}`]));

/** Every address Nook needs: all of public/, plus whatever those files load, and what that loads in turn. */
export function offlineFiles() {
  const names = JSON.parse(readFileSync(path.join(pub, 'index.html'), 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const resolve = (name, from) => {
    if (/^\.{0,2}\//.test(name)) return path.posix.resolve(path.posix.dirname(from), name);
    if (names[name]) return names[name];
    const start = Object.keys(names).find((k) => k.endsWith('/') && name.startsWith(k));
    return start ? names[start] + name.slice(start.length) : null;
  };
  const found = new Set(walk(pub).filter((f) => f !== '/sw.js'));
  for (const url of found) { // A set also visits what is added while it is being read
    if (!/\.(js|css)$/.test(url)) continue;
    const text = readFileSync(fileOf(url), 'utf8');
    const loads = url.endsWith('.css')
      ? [...text.matchAll(/url\(["']?(\/[^)"']+)["']?\)/g)].map((m) => m[1])
      : [...[...text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"\n]+)['"]/g)].map((m) => resolve(m[1], url)), ...[...text.matchAll(/['"](\/vendor\/[^'"\n]+\.js)['"]/g)].map((m) => m[1])];
    for (const f of loads) if (f && existsSync(fileOf(f))) found.add(f);
  }
  return [...found].sort();
}

/** The service worker, with the list of files and a mark that changes when any of them does. */
export function offlineWorker(version) {
  const files = offlineFiles(), hash = createHash('sha256').update(version);
  const code = readFileSync(path.join(root, 'server/offline-worker.js'), 'utf8');
  hash.update(code);
  for (const f of files) hash.update(f).update(readFileSync(fileOf(f)));
  const fill = { __HASH__: hash.digest('hex').slice(0, 16), __VERSION__: version, __FILES__: JSON.stringify(files) };
  return code.replace(/__(HASH|VERSION|FILES)__/g, (k) => fill[k]);
}

// Run by itself (npm run build), it writes the file for hosts that serve public/ without our server.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  writeFileSync(path.join(pub, 'sw.js'), offlineWorker(version));
  console.log('Wrote public/sw.js');
}
