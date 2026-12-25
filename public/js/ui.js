const PATHS = {
  grid: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  pen: 'M4 20l1-5L16 4l4 4L9 19l-5 1zM14 6l4 4',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  clock: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9.5 2.5h5',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  flow: 'M4 4h7v6H4zM13 14h7v6h-7zM7.5 10v7H13', arrow: 'M4 6v6h15M14 7l5 5-5 5', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', turn: 'M20 4v5h-5M19.4 9A8 8 0 1 0 20 13',
  'align-left': 'M4 6h16M4 12h10M4 18h13', 'align-center': 'M4 6h16M7 12h10M5.5 18h13', 'align-right': 'M4 6h16M10 12h10M7 18h13', 'align-top': 'M4 4h16M8 9h8M8 13h8', 'align-middle': 'M4 12h16M8 7h8M8 17h8', 'align-bottom': 'M4 20h16M8 11h8M8 15h8',
  pointer: 'M5 4l14 6.5-6 2.2-2.4 6z', hand: 'M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 11V4.8a1.5 1.5 0 0 1 3 0V11M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6c-2.8 0-4.2-1.3-5.6-3.7L3.7 13.4a1.4 1.4 0 0 1 2.4-1.4L8 14.5',
  more: 'M5 11.900h.02M12 11.900h.02M19 11.900h.02', down2: 'M7 10l5 5 5-5',
  back: 'M20 12H5M11 6l-6 6 6 6', sofa: 'M6 11V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4M4 10a2 2 0 0 1 2 2v2h12v-2a2 2 0 1 1 3 1.7V18H3v-4.3A2 2 0 0 1 4 10zM6 18v2M18 18v2',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
  minus: 'M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', skip: 'M6 5l9 7-9 7zM18 5v14', reset: 'M4 4v5h5M4.6 9A8 8 0 1 1 4 13',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.2-1.3L14 3h-4l-.4 2.5a7 7 0 0 0-2.2 1.3l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.6l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.2 1.3L10 21h4l.4-2.5a7 7 0 0 0 2.2-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z',
  bullets: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', numbers: 'M10 6h10M10 12h10M10 18h10M4 4.5l1.5-1v5M3.8 15.2c.4-1.4 2.7-1.2 2.5.3-.1.9-1.6 1.7-2.5 2.8h2.7',
  checks: 'M11 6h9M11 12h9M11 18h9M3.5 6l1.4 1.4L7.5 4.6M3.5 12l1.4 1.4 2.6-2.8M3.5 18l1.4 1.4 2.6-2.8', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3',
  down: 'M12 4v11M7 11l5 5 5-5M5 20h14', edit: 'M4 20l1-5L16 4l4 4L9 19l-5 1z',
  upload: 'M12 20V9M7 14l5 5 5-5M5 4h14', shield: 'M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z',
  sparkle: 'M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7zM18.5 15l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM19 19v2H6',
  layers: 'M12 3l8 4-8 4-8-4zM4 12l8 4 8-4M4 17l8 4 8-4',
  coffee: 'M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 9h2a2.5 2.5 0 0 1 0 5h-2M6 3v2M10 3v2M14 3v2',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const p = document.createElementNS(svg.namespaceURI, 'path');
  p.setAttribute('d', PATHS[name]);
  svg.append(p);
  return svg;
}

/** Small element builder. Strings always become text nodes, so user content is never parsed as HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (['value', 'checked', 'disabled', 'selected'].includes(k)) continue;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  for (const k of ['value', 'checked', 'disabled', 'selected']) if (props?.[k] != null) el[k] = props[k];
  return el;
}

export function button(label, onclick, { kind = '', ico, type = 'button', ...rest } = {}) {
  return h('button', { type, class: `btn ${kind}`, onclick, ...rest }, ico && icon(ico), label);
}
export function iconButton(ico, label, onclick, kind = 'btn-quiet') {
  return h('button', { type: 'button', class: `btn btn-icon ${kind}`, 'aria-label': label, title: label, onclick }, icon(ico));
}
export const labelled = (text, control) => h('label', { class: 'label' }, text, control);

export function select(options, value, onchange, props = {}) {
  return h('select', { class: 'field', onchange: (e) => onchange?.(e.target.value), ...props },
    options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
}

/** Segmented control; keeps its own pressed state. */
export function segmented(options, value, onchange, label) {
  const root = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  const buttons = options.map(([v, t]) => h('button', {
    type: 'button', 'aria-pressed': String(v === value),
    onclick() { buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === this))); onchange(v); },
  }, t));
  root.append(...buttons);
  return root;
}

export function toast(message, ms = 4500) {
  const el = h('div', { class: 'toast' }, message);
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), ms);
}

/** Opens a modal. `build(close)` returns its content. */
export function modal(title, build, onclose) {
  const dlg = h('dialog', { 'aria-label': title });
  const close = () => dlg.close();
  dlg.append(h('div', { class: 'flex items-center justify-between gap-4 mb-5' },
    h('h2', { class: 'text-xl font-semibold' }, title), iconButton('x', 'Close', close)), build(close));
  // Only a press that starts on the backdrop closes it, so dragging a text selection out is safe.
  dlg.addEventListener('mousedown', (e) => {
    const r = dlg.getBoundingClientRect();
    if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
  });
  dlg.addEventListener('close', () => { dlg.remove(); onclose?.(); });
  document.body.append(dlg);
  dlg.showModal();
  return close;
}

export function ask(title, body, yes) {
  return new Promise((resolve) => {
    let answer = false;
    modal(title, (close) => {
      const done = (v) => { answer = v; close(); };
      return h('div', {}, h('p', { class: 'text-soft mb-6' }, body),
        h('div', { class: 'flex justify-end gap-2' }, button('Cancel', () => done(false)), button(yes, () => done(true), { kind: 'btn-solid' })));
    });
    document.body.lastElementChild.addEventListener('close', () => resolve(answer));
  });
}

export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export function dayLabel(iso) {
  if (!iso) return '';
  const diff = Math.round((new Date(iso + 'T00:00') - new Date(isoDay() + 'T00:00')) / 864e5);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return new Date(iso + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
