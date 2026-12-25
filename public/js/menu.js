import { h, icon } from './ui.js';

let shut = null;
export const closeMenu = () => shut?.();

/** Text you can type in keeps the browser's own menu, for spelling and pasting. So do pop-up windows. */
export const keepsOwnMenu = (el) => Boolean(el.closest?.('input, textarea, select, dialog, [contenteditable]:not([contenteditable="false"])'));

/**
 * Opens a menu at the pointer. Entries, with empty ones left out:
 *   'line', { title }, { label, ico, hint, run, on, off, danger }, { icons: [{ ico, label, on, run }] }, or { colours: [{ name, value, css | color, on }], run(value) }
 */
export function openMenu(e, entries, label = 'Options') {
  e.preventDefault();
  closeMenu();
  const before = document.activeElement;
  const act = (run) => () => { close(); run(); };
  const list = entries.filter(Boolean).filter((x, i, all) => x !== 'line' || (i > 0 && i < all.length - 1 && all[i - 1] !== 'line'));
  const menu = h('div', { class: 'menu', role: 'menu', 'aria-label': label, tabindex: '-1' }, list.map((x) => {
    if (x === 'line') return h('div', { class: 'menu-line', role: 'separator' });
    if (x.title) return h('p', { class: 'menu-title' }, x.title);
    if (x.colours) return h('div', { class: 'menu-colours', role: 'group', 'aria-label': 'Colour' }, x.colours.map((c) => h('button', {
      type: 'button', class: 'swatch', role: 'menuitemradio', 'aria-checked': String(Boolean(c.on)), 'aria-pressed': String(Boolean(c.on)), title: c.name, 'aria-label': c.name, 'data-color': c.color, style: c.css && `background:${c.css}`, onclick: act(() => x.run(c.value)) })));
    if (x.icons) return h('div', { class: 'menu-icons', role: 'group', 'aria-label': x.label }, x.icons.map((c) => h('button', { type: 'button', class: 'tool', role: 'menuitemradio', 'aria-checked': String(Boolean(c.on)), 'aria-pressed': String(Boolean(c.on)), title: c.label, 'aria-label': c.label, onclick: act(c.run) }, icon(c.ico))));
    return h('button', { type: 'button', class: `menu-item ${x.danger ? 'danger' : ''}`, role: x.on == null ? 'menuitem' : 'menuitemradio', 'aria-checked': x.on == null ? null : String(x.on), disabled: x.off, onclick: act(x.run) },
      x.on ? icon('check') : x.ico ? icon(x.ico) : h('i'), h('span', {}, x.label), x.hint && h('kbd', {}, x.hint));
  }));
  function close() {
    if (!shut) return;
    shut = null;
    menu.remove();
    removeEventListener('pointerdown', outside, true); removeEventListener('wheel', outside, true);
    for (const n of ['resize', 'blur', 'popstate']) removeEventListener(n, close);
    if (before?.isConnected) before.focus?.({ preventScroll: true });
  }
  const outside = (ev) => { if (!menu.contains(ev.target)) close(); };
  menu.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); });
  menu.addEventListener('keydown', (ev) => {
    ev.stopPropagation(); // The page's own shortcuts wait until the menu is gone
    const all = [...menu.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i < 0 ? all.length - 1 : i - 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[ev.key];
    if (to != null) { ev.preventDefault(); all[(to + all.length) % all.length].focus(); }
    if (ev.key === 'Escape' || ev.key === 'Tab') { ev.preventDefault(); close(); }
  });
  document.body.append(menu);
  shut = close;
  const r = menu.getBoundingClientRect(), pad = 8;
  menu.style.left = `${Math.max(pad, e.clientX + r.width + pad > innerWidth ? e.clientX - r.width : e.clientX)}px`;
  menu.style.top = `${Math.max(pad, Math.min(e.clientY, innerHeight - r.height - pad))}px`;
  menu.focus({ preventScroll: true });
  addEventListener('pointerdown', outside, true); addEventListener('wheel', outside, true);
  for (const n of ['resize', 'blur', 'popstate']) addEventListener(n, close);
}
