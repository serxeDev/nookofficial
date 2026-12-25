import { store, setPrefs } from '../store.js';
import { h, icon, segmented } from '../ui.js';
import { sidePanel } from './side-panel.js';

const LENGTHS = [['focus', 'Focus', 'min', 180, 5], ['short', 'Short break', 'min', 60, 1], ['long', 'Long break', 'min', 120, 5], ['every', 'Focus sessions before a long break', '', 12, 1]];
const RHYTHMS = [['Classic', 25, 5, 15], ['Short', 15, 3, 10], ['Deep work', 50, 10, 30]];

/** The timer's own settings, in a panel beside the room. */
export function timerSettings(onclose) {
  const panel = sidePanel('Timer settings', onclose), save = (patch) => setPrefs('pomodoro', patch);
  const part = (title, ...body) => h('section', { class: 'grid gap-3' }, h('h3', { class: 'font-semibold' }, title), ...body);
  const paints = [];

  const rhythms = h('div', { class: 'grid grid-cols-3 gap-2', role: 'group', 'aria-label': 'Ready-made rhythms' }, RHYTHMS.map(([name, focus, short, long]) => {
    const b = h('button', { type: 'button', class: 'rhythm', onclick: () => save({ focus, short, long }) }, h('b', {}, name), h('span', {}, `${focus} / ${short} / ${long}`));
    paints.push((p) => b.setAttribute('aria-pressed', String(p.focus === focus && p.short === short && p.long === long)));
    return b;
  }));
  const steppers = LENGTHS.map(([k, name, unit, max, by]) => {
    const set = (v) => { const n = Math.min(max, Math.max(1, Math.round(v) || store.prefs.pomodoro[k])); input.value = n; if (n !== store.prefs.pomodoro[k]) save({ [k]: n }); };
    const input = h('input', { type: 'number', min: 1, max, 'aria-label': unit ? `${name}, minutes` : name, onchange() { set(Number(this.value)); } });
    // Steps land on round numbers: 25 goes to 30, and 27 goes to 30 as well
    const step = (way) => () => { const v = store.prefs.pomodoro[k]; set(way > 0 ? (Math.floor(v / by) + 1) * by : (Math.ceil(v / by) - 1) * by); };
    const less = h('button', { type: 'button', class: 'tool', 'aria-label': `${name}: less`, onclick: step(-1) }, icon('minus')), more = h('button', { type: 'button', class: 'tool', 'aria-label': `${name}: more`, onclick: step(1) }, icon('plus'));
    paints.push((p) => { if (document.activeElement !== input) input.value = p[k]; less.disabled = p[k] <= 1; more.disabled = p[k] >= max; });
    return h('div', { class: 'set-row' }, h('span', {}, name), h('div', { class: 'stepper' }, less, input, unit && h('small', {}, unit), more));
  });
  const toggle = (name, about, on, change) => h('label', { class: 'set-row' }, h('span', {}, name, h('small', {}, about)), h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: on, onchange: (e) => change(e.target.checked) }));

  const p = store.prefs.pomodoro;
  panel.body.append(
    part('Lengths', rhythms, h('div', { class: 'set-list' }, steppers)),
    part('On its own', h('div', { class: 'set-list' },
      toggle('Start breaks', 'A break begins when focus ends.', p.autoBreak, (v) => save({ autoBreak: v })),
      toggle('Start focus', 'Focus begins when a break ends.', p.autoFocus, (v) => save({ autoFocus: v })),
      toggle('Keep going', 'Runs both, one after the other.', p.autoPlay, (v) => save({ autoPlay: v })))),
    part('Look', h('div', { class: 'grid gap-2 justify-items-start' }, h('span', { class: 'text-sm text-soft' }, 'Clock size'), segmented([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large'], ['huge', 'Huge']], p.timerSize, (v) => save({ timerSize: v }), 'Clock size')),
      h('div', { class: 'set-list' }, toggle('Small room on other pages', 'Your room stays in the corner.', store.prefs.room.follow, (v) => setPrefs('room', { follow: v })))));
  const paint = () => paints.forEach((fn) => fn(store.prefs.pomodoro));
  paint();
  const off = store.on((name) => { if (name === 'prefs') paint(); });
  return { el: panel.el, stop() { off(); panel.stop(); } };
}
