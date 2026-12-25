import { h, icon, iconButton } from '../ui.js';
import { timer } from '../timer.js';

/** The panel on the right of the timer page. It covers the big clock, so it carries a small one. */
export function sidePanel(title, onclose) {
  const clock = h('button', { type: 'button', class: 'btn btn-quiet tabular-nums', onclick: timer.toggle });
  const body = h('div', { class: 'items-body' });
  const el = h('aside', { class: 'items', 'aria-label': title }, h('div', { class: 'items-head' }, h('h2', { class: 'text-xl font-semibold mr-auto' }, title), clock, iconButton('x', 'Close', onclose)), body);
  const paint = () => { clock.replaceChildren(icon(timer.state.running ? 'pause' : 'play'), timer.text()); clock.title = timer.state.running ? 'Pause the timer' : 'Start the timer'; };
  const off = timer.on(paint);
  paint();
  return { el, body, stop() { off(); el.remove(); } };
}
