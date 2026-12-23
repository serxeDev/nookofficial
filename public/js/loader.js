/**
 * The loading overlay.
 *
 * It covers the page while Nook wakes up, and while the 3D room is built.
 * Several things can ask for it at once, so it waits for all of them before it
 * steps aside.
 *
 * The overlay is for waking up only. Once the app has booted it stays down, so
 * nothing flashes over the page later on.
 */

const DOTS = 22;
/** The overlay in the page counts as one step, so it waits for the app to wake up. */
let pending = 1;
let hideTimer = null;
const waiters = [];

/** Shared state, so the rest of the app knows the app has woken up. */
export const loaderState = { booted: false };

const box = () => document.getElementById('loader');

/** A row of dots that light up one after another, in the app's own dot language. */
function buildDots() {
  const row = box()?.querySelector('.loader-dots');
  if (!row || row.childElementCount) return;
  for (let i = 0; i < DOTS; i++) {
    const dot = document.createElement('i');
    dot.style.setProperty('--i', String(i));
    row.append(dot);
  }
}

/**
 * Shows the overlay and says what is happening.
 * Returns true when the overlay really came up, so the caller knows whether it
 * has to give the overlay back afterwards.
 */
export function loader(note) {
  const el = box();
  if (!el || loaderState.booted) return false;
  clearTimeout(hideTimer);
  pending++;
  buildDots();
  el.hidden = false;
  el.classList.remove('out');
  document.body.classList.add('loading');
  const label = el.querySelector('.loader-note');
  if (note && label) label.textContent = note;
  return true;
}

/** Moves the dotted bar along. */
export function loaderProgress(percent) {
  const bar = box()?.querySelector('.dots-fill');
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, percent))}%`;
}

/** One step is finished. The overlay goes when they all are. */
export function loaderDone() {
  const el = box();
  if (!el) return;
  pending = Math.max(0, pending - 1);
  if (pending) return;
  loaderProgress(100);
  el.classList.add('out');
  document.body.classList.remove('loading');
  hideTimer = setTimeout(() => { if (!pending) el.hidden = true; }, 450);
  waiters.splice(0).forEach((ok) => ok());
}

/**
 * Resolves once the overlay has stepped aside. The page holds still while it
 * is up, so anything that scrolls has to wait for this.
 */
export function whenReady() {
  if (!pending) return Promise.resolve();
  return new Promise((ok) => waiters.push(ok));
}

/** The app is awake. The overlay does not come back. */
export function boot() {
  loaderState.booted = true;
}
