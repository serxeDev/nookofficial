import { auth } from '../store.js';
import { h, button } from '../ui.js';

/**
 * The welcome screen.
 *
 * Nook keeps everything in this browser, so there is no account to make and no
 * password to remember. The only thing to do is open it.
 */
export function login(root) {
  root.replaceChildren(h('main', { class: 'min-h-dvh grid place-items-center page-in' },
    h('div', { class: 'w-full max-w-md px-6 grid gap-7 justify-items-center text-center' },
      h('p', { class: 'font-dots font-black text-6xl' }, 'nook'),
      h('h1', { class: 'text-soft text-lg' }, 'Your tasks, notes and links, with a warm room to work in.'),
      h('p', { class: 'text-sm text-muted' }, 'Everything is kept in this browser, so nothing is sent anywhere. You can back it up whenever you like.'),
      button('Open Nook', () => auth.local(), { kind: 'btn-solid w-full', ico: 'open' }),
      h('p', { class: 'text-xs text-muted' }, 'Your data stays on this device.'))));
  return () => {};
}
