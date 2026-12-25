import { store, setPrefs } from '../store.js';
import { h, button, select, segmented, ask, toast } from '../ui.js';
import { CATEGORIES, ITEMS, isIn, originalOf, patchOf, valueOf } from '../room/items.js';
import { PIECES, SIZES, sizeOf } from '../room/layout.js';
import { sidePanel } from './side-panel.js';

let category = 'all'; // Kept while the app is open

export const changeItem = (id, changes) => setPrefs('room', patchOf(store.prefs.room, id, changes));
async function resetRoom() {
  if (!(await ask('Put everything back?', 'All the furniture returns to where it first stood, in its first size. Colours stay as they are.', 'Put back'))) return false;
  setPrefs('room', { layout: {} });
  return true;
}

/** The panel with everything in the room. `room` is the 3D room, which also draws the pictures. */
export function itemPanel(room, onclose) {
  const { arrange } = room;
  let open = null, mine = false, scroll = 0, controls = {};
  const panel = sidePanel('Room items', onclose), { el, body } = panel;
  const note = h('p', { class: 'arrange-note', role: 'status' });

  const change = (changes) => { mine = true; changeItem(open, changes); mine = false; };
  const canvas = (px, cls) => { const c = h('canvas', { class: cls, 'aria-hidden': 'true' }); c.width = c.height = px; return c; };

  async function reset() {
    if (!(await resetRoom())) return;
    if (open) showItem(open, true);
    toast('Everything is back in its first place.');
  }

  // The list
  function showList(focus) {
    const from = open;
    open = null; room.turn(null); arrange.choose(null);
    const { room: prefs } = store.prefs;
    const chips = h('div', { class: 'items-chips', role: 'group', 'aria-label': 'Category' }, [['all', 'All'], ...CATEGORIES].map(([id, name]) => h('button', { type: 'button', 'aria-pressed': String(category === id), onclick: () => { category = id; scroll = 0; showList(); } }, name)));
    body.replaceChildren(chips, ...CATEGORIES.filter(([id]) => category === 'all' || category === id).map(([cat, name]) => h('section', {}, h('h3', { class: 'items-cat' }, name),
      h('div', { class: 'items-grid' }, Object.values(ITEMS).filter((it) => it.cat === cat).map((it) => {
        const pic = canvas(176), here = isIn(prefs, it.id);
        room.picture(it.id, pic);
        return h('button', { type: 'button', class: `item-card ${here ? '' : 'out'}`, 'data-item': it.id, onclick: () => { scroll = body.scrollTop; showItem(it.id); } }, pic, h('span', {}, it.name), !here && h('small', {}, 'Not in the room'));
      })))), button('Put all furniture back', reset, { kind: 'btn-quiet justify-self-start -ml-3', ico: 'reset' }));
    body.scrollTop = scroll;
    if (focus && from) body.querySelector(`[data-item="${from}"]`)?.focus({ preventScroll: true });
    tell();
  }

  // One item
  function colours(id, prop) {
    const row = h('div', { class: 'flex flex-wrap gap-2', role: 'group', 'aria-label': prop.name });
    const press = (v) => [...row.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value ? b.dataset.value === v : !prop.list.includes(v))));
    const other = h('input', { type: 'color', class: 'swatch', title: 'Pick any colour', 'aria-label': `${prop.name}: pick any colour`, oninput() { change({ [prop.k]: this.value }); press(this.value); } });
    row.append(...prop.list.map((c, i) => h('button', { type: 'button', class: 'swatch', 'data-value': c, style: `background:${c}`, 'aria-label': `${prop.name}, colour ${i + 1}`, onclick() { change({ [prop.k]: c }); other.value = c; press(c); } })), other);
    const now = valueOf(store.prefs.room, id, prop);
    other.value = now; press(now);
    return h('div', { class: 'prop' }, h('span', { class: 'text-sm text-soft' }, prop.name), row);
  }
  function range(name, { min, max, step, value, unit = '%', oninput, onchange }) {
    const out = h('span', { class: 'tabular-nums' }, `${value}${unit}`);
    const input = h('input', { type: 'range', min, max, step, value, oninput() { out.textContent = `${this.value}${unit}`; oninput?.(Number(this.value)); }, onchange() { onchange?.(Number(this.value)); } });
    return { input, set(v) { input.value = v; out.textContent = `${v}${unit}`; }, el: h('label', { class: 'prop' }, h('span', { class: 'flex justify-between text-sm text-soft' }, name, out), input) };
  }
  function property(id, prop) {
    const now = valueOf(store.prefs.room, id, prop), set = (v) => change({ [prop.k]: v });
    if (prop.kind === 'color') return colours(id, prop);
    if (prop.kind === 'range') return range(prop.name, { ...prop, value: now, oninput: set }).el;
    if (prop.options.length === 2) return h('div', { class: 'prop' }, h('span', { class: 'text-sm text-soft' }, prop.name), segmented(prop.options, now, set, prop.name));
    return h('label', { class: 'prop' }, h('span', { class: 'text-sm text-soft' }, prop.name), select(prop.options, now, set));
  }
  const sizeNow = (id) => Math.round(sizeOf(arrange.placeOf(id)) * 100);
  function showItem(id, keep = false) {
    const it = ITEMS[id], here = isIn(store.prefs.room, id), top = keep ? body.scrollTop : 0;
    open = id; controls = {};
    arrange.choose(here ? it.piece : null);
    const big = canvas(480, 'item-model');
    const size = it.sizes && here && range('Size', { min: SIZES.min * 100, max: SIZES.max * 100, step: 10, value: sizeNow(id), onchange(v) { if (!arrange.resize(v / 100)) size.set(sizeNow(id)); } });
    controls.size = size;
    body.replaceChildren(
      h('div', { class: 'flex items-center gap-2' }, button('All items', () => showList(true), { kind: 'btn-quiet -ml-2', ico: 'back' })),
      h('div', { class: 'item-stage' }, big),
      h('div', {}, h('h3', { class: 'text-lg font-semibold' }, it.name), h('p', { class: 'text-sm text-muted' }, `${CATEGORIES.find(([c]) => c === it.cat)[1]}${here ? '' : ', not in the room'}`)),
      h('div', { class: 'flex flex-wrap gap-2' },
        here && it.piece && !PIECES[it.piece].wall && button('Turn', arrange.rotate, { ico: 'turn', title: 'Turn (R)' }),
        here && it.piece && button('Put back', arrange.home, { ico: 'undo', title: 'Back to where it first stood' }),
        !it.always && button(here ? 'Take out' : 'Add to the room', () => { changeItem(id, { on: !here }); body.querySelector('[data-toggle]')?.focus(); }, { 'data-toggle': true, ico: here ? 'minus' : 'plus', kind: here ? '' : 'btn-solid' })),
      ...it.props.map((p) => property(id, p)), size ? size.el : '',
      button('Original look', () => { setPrefs('room', originalOf(store.prefs.room, id)); }, { kind: 'btn-quiet justify-self-start -ml-3', ico: 'undo' }));
    body.scrollTop = top;
    room.turn(id, big);
    tell();
  }

  // What the furniture says back while it is moved
  function tell(text = '', bad = false) {
    const it = open && ITEMS[open], here = it && isIn(store.prefs.room, open);
    note.textContent = text || (!it ? 'Click anything in the room, or pick it from the list.' : !here ? '' : it.piece ? `${PIECES[it.piece].name}: drag it, or pull an arrow.` : '');
    note.classList.toggle('bad', bad);
  }
  arrange.listen(({ chosen, text, bad }) => {
    if (chosen && ITEMS[open]?.piece !== chosen) showItem(chosen); // Grabbed in the room
    if (chosen && chosen === open && controls.size) controls.size.set(sizeNow(open));
    tell(text, bad);
  });
  room.onPick((id) => { if (id && id !== open) showItem(id); else if (!id) showList(); });

  const seen = () => JSON.stringify([store.prefs.room.items, Object.entries(store.prefs.room).filter(([k]) => k !== 'layout' && k !== 'items')]);
  let last = seen();
  const offStore = store.on((name) => {
    if (name !== 'prefs') return;
    const now = seen(), same = now === last;
    last = now;
    if (same || mine) return;
    if (open) showItem(open, true); else { scroll = body.scrollTop; showList(); }
  });
  return {
    el, note, showItem,
    get open() { return open; },
    start(id) { arrange.set(true); if (id) showItem(id); else showList(); },
    back: () => showList(true),
    reset,
    stop() { offStore(); room.turn(null); room.onPick(() => {}); arrange.listen(() => {}); arrange.set(false); panel.stop(); note.remove(); },
  };
}
