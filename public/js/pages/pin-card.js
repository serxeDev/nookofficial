import { h } from '../ui.js';

/** A plain card held up by a pin, with text written straight on it. `open` makes the whole card one button. */
export function pinCard({ text, label, open, current, ...rest }) {
  return h('article', { class: 'pin-card', 'data-current': current ? 'true' : null, ...rest },
    h('i', { class: 'pin', 'aria-hidden': 'true' }), h('div', { class: 'pin-text' }, text),
    open && h('button', { type: 'button', class: 'pin-open', 'aria-label': `Open ${label}`, 'aria-current': current ? 'true' : null, onclick: open }));
}

/** A pile of pinned cards. The front one opens; the others peek out and come forward when clicked. */
export function pinPile(items, { card, nameOf, front, onfront }) {
  let order = [...items];
  const at = order.findIndex((x) => x.id === front);
  if (at > 0) order = [...order.slice(at), ...order.slice(0, at)];
  const places = new Map(order.map((x) => [x.id, h('div', { class: 'pile-place' }, card(x),
    h('button', { type: 'button', class: 'pile-raise', 'aria-label': `Bring ${nameOf(x)} to the front`, onclick: () => bring(x) }))]));
  function place() {
    order.forEach((x, i) => {
      const el = places.get(x.id), [body, raise] = el.children;
      el.dataset.depth = Math.min(i, 4); el.style.zIndex = order.length - i;
      body.inert = i > 0; raise.hidden = i === 0 || i > 3;
    });
  }
  function bring(x) {
    const i = order.indexOf(x);
    order = [...order.slice(i), ...order.slice(0, i)];
    place(); onfront(x.id);
    places.get(x.id).querySelector('.pin-open').focus({ preventScroll: true });
  }
  place();
  return h('div', { class: 'pile' }, [...places.values()]);
}
