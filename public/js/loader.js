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

import { pickQuote } from './quotes.js';

/** The overlay in the page counts as one step, so it waits for the app to wake up. */
let pending = 1;
let hideTimer = null;
const waiters = [];
/** The quote for this visit. It stays the same for as long as the app is loading. */
let quote = null;

/** Shared state, so the rest of the app knows the app has woken up. */
export const loaderState = { booted: false };

const box = () => document.getElementById('loader');

/** Puts a quote on the screen. A new one is chosen for each visit. */
function showQuote() {
  const el = box();
  if (!el) return;
  quote ??= pickQuote();
  const text = el.querySelector('.loader-quote-text');
  const by = el.querySelector('.loader-quote-by');
  if (text) text.textContent = quote.text;
  if (by) by.textContent = quote.by;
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
  showQuote();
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

// The overlay is already on screen when this file runs, so put a quote on it
// straight away, in case nothing else asks for the overlay.
showQuote();
