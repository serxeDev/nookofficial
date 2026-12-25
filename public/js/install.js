import { h, button, toast } from './ui.js';

/** Nook as an app of its own: the copy that works offline, and the button that installs it. */

let offer = null, installed = matchMedia('(display-mode: standalone)').matches, ready = false;
const listeners = new Set();
const tell = () => { for (const fn of [...listeners]) fn(); };

/** Runs `paint` now and after every change, until its element has left the page. */
function follow(el, paint) {
  let shown = false;
  const run = () => { shown ||= el.isConnected; if (shown && !el.isConnected) listeners.delete(run); else paint(); };
  listeners.add(run); paint();
  return el;
}

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; installed = false; tell(); });
addEventListener('appinstalled', () => { offer = null; installed = true; tell(); toast('Nook is installed. Find it in your Start menu or among your apps.', 6000); });

async function install() {
  if (!offer) { toast('In Chrome or Edge, open the browser menu, look for "Install Nook" or "Apps", and choose it there.', 9000); return; }
  const asked = offer;
  offer = null; // A browser lets each offer be used once
  await asked.prompt();
  tell();
}

/** Saves the copy of Nook, and asks the browser not to clear your work when space runs low. */
export async function keepOffline() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    await navigator.serviceWorker.ready;
    ready = true; tell();
    await navigator.storage?.persist?.();
  } catch (e) { console.warn('Nook could not save its offline copy:', e.message); }
}

/** For the landing page: only there when this browser can install Nook right now. */
export function installButton(kind = '') {
  const el = button('Install the app', install, { kind, ico: 'down' });
  return follow(el, () => { el.hidden = !offer; });
}

/** For Settings. */
export function installControl() {
  const el = h('div');
  return follow(el, () => el.replaceChildren(installed && !offer ? h('p', { class: 'text-sm text-soft' }, 'Installed') : button('Install Nook', install, { ico: 'down' })));
}
export function offlineStatus() {
  const el = h('p', { class: 'text-sm text-soft', role: 'status' });
  return follow(el, () => { el.textContent = ready ? 'Ready' : 'serviceWorker' in navigator ? 'Not saved yet' : 'Not possible in this browser'; });
}
