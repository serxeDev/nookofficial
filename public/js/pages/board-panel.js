import { store, add, setMany, remove } from '../store.js';
import { h, icon, button, iconButton, modal, ask, toast, plural } from '../ui.js';
import { openMenu } from '../menu.js';
import { download, fileNameOf } from '../download.js';
import { exportBoard } from './board-image.js';
import { outline, route, linePath, boundsOf, readBoard, readBoardFile } from '../board-math.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };
export const nameOf = (b) => b?.name || 'My board';

/** A small picture of a board, drawn from its own shapes. */
function picture({ nodes, arrows }) {
  const b = boundsOf(nodes), pic = s('svg', { 'aria-hidden': 'true' });
  if (!b) return pic;
  pic.setAttribute('viewBox', `${b.x - 24} ${b.y - 24} ${b.w + 48} ${b.h + 48}`);
  const by = new Map(nodes.map((n) => [n.id, n]));
  arrows.forEach((a) => pic.append(s('path', { class: 'line', d: linePath(route(by.get(a.from), by.get(a.to)).points) })));
  nodes.forEach((n) => pic.append(n.type === 'text'
    ? s('path', { class: 'line', d: `M${n.x} ${n.y + n.h / 2}H${n.x + n.w * 0.8}` })
    : s('path', { d: outline(n.type, n.w, n.h), transform: `translate(${n.x} ${n.y})`, 'data-color': n.color })));
  return pic;
}

const askName = (title, value, yes, done) => modal(title, (close) => {
  const field = h('input', { class: 'field', value, maxlength: 60, required: true, 'aria-label': 'Name', autofocus: true });
  setTimeout(() => field.select());
  return h('form', { class: 'grid gap-5', onsubmit(e) { e.preventDefault(); const name = field.value.trim(); if (!name) return; close(); done(name); } }, field,
    h('div', { class: 'flex justify-end gap-2' }, button('Cancel', close), button(yes, null, { type: 'submit', kind: 'btn-solid' })));
});
const freshName = () => { const taken = new Set(store.data.boards.map(nameOf)); let n = store.data.boards.length + 1; while (taken.has(`Board ${n}`)) n++; return `Board ${n}`; };
const make = (name, doc = { nodes: [], arrows: [] }) => add('boards', { name, nodes: doc.nodes, arrows: doc.arrows, updatedAt: Date.now() });

/**
 * Everything about having more than one whiteboard: the panel that lists them, and new, open, rename, copy and delete.
 * `current()` gives the id of the open board, `open(id)` changes to another one, and `settle()` ends any typing first.
 */
export function boardPanel({ current, open, settle, onclose }) {
  const list = h('div', { class: 'wb-list' });
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, async onchange() {
    const [f] = this.files; this.value = '';
    if (!f) return;
    const read = f.size > 1e7 ? null : readBoardFile(await f.text());
    if (!read) { toast('That file does not hold a whiteboard.'); return; }
    open(make(read.name || f.name.replace(/\.[^.]*$/, '').slice(0, 60) || freshName(), read));
    toast('Whiteboard opened from your file.');
  } });
  const el = h('aside', { class: 'wb-side', 'aria-label': 'Whiteboards', hidden: true },
    h('div', { class: 'items-head' }, h('h2', { class: 'text-xl font-semibold mr-auto' }, 'Whiteboards'), iconButton('x', 'Close', onclose)),
    h('div', { class: 'items-body' }, h('div', { class: 'grid grid-cols-2 gap-2' }, button('New board', create, { ico: 'plus', kind: 'btn-solid' }), button('Open a file', () => file.click(), { ico: 'open' })), file, list));

  function create() { askName('New whiteboard', freshName(), 'Create board', (name) => { settle(); open(make(name)); }); }
  /** The open board is only saved once something is drawn, so it may not be in the list yet. */
  const all = () => {
    const boards = [...store.data.boards].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    return boards.some((b) => b.id === current()) ? boards : [{ id: current() }, ...boards];
  };
  const rename = (b) => askName('Rename whiteboard', nameOf(b), 'Rename', (name) => setMany('boards', [[b.id, { name, ...(!b.nodes && { nodes: [], arrows: [] }) }]]));
  function save(b) {
    settle();
    const doc = readBoard(store.find('boards', b.id));
    download(new Blob([JSON.stringify({ app: 'nook', type: 'whiteboard', name: nameOf(b), ...doc }, null, 1)], { type: 'application/json' }), `${fileNameOf(nameOf(b), 'whiteboard')}.json`);
  }
  /** The ways to save a board, as entries for a menu. */
  const exports = (id) => {
    const picture = (kind) => { settle(); const b = store.find('boards', id); exportBoard(readBoard(b), nameOf(b), kind); };
    return [{ label: 'Save as PNG', ico: 'down', run: () => picture('png') }, { label: 'Save as PDF', ico: 'down', run: () => picture('pdf') },
      { label: 'Save as a Nook file', ico: 'down', run: () => save(store.find('boards', id) || { id }) }];
  };
  async function drop(b) {
    if (b.nodes?.length && !(await ask('Delete this whiteboard?', `"${nameOf(b)}" and everything on it will be gone for good.`, 'Delete board'))) return;
    settle();
    const next = all().find((x) => x.id !== b.id);
    if (b.id === current()) open(next?.id || 'main');
    remove('boards', b.id);
  }
  const options = (e, b) => openMenu(e, [{ title: nameOf(b) }, { label: 'Open', ico: 'open', run: () => open(b.id) }, { label: 'Rename', ico: 'edit', run: () => rename(b) },
    { label: 'Duplicate', ico: 'copy', run: () => { settle(); open(make(`${nameOf(b)} copy`.slice(0, 60), readBoard(store.find('boards', b.id)))); } }, 'line', ...exports(b.id), 'line',
    { label: 'Delete', ico: 'trash', danger: true, off: !store.find('boards', b.id), run: () => drop(b) }], nameOf(b));

  function draw() {
    if (el.hidden) return;
    list.replaceChildren(...all().map((b) => {
      const doc = readBoard(b), here = b.id === current(), when = b.updatedAt || b.createdAt;
      const about = [doc.nodes.length ? plural(doc.nodes.length, 'shape') : 'Empty', when && new Date(when).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })].filter(Boolean).join(', ');
      return h('div', { class: 'wb-card', 'data-here': here ? 'true' : null, oncontextmenu: (e) => options(e, b) },
        h('button', { type: 'button', class: 'wb-open', 'aria-label': `Open ${nameOf(b)}`, 'aria-current': here ? 'true' : null, onclick: () => open(b.id) }),
        h('div', { class: 'wb-thumb' }, picture(doc)),
        h('div', { class: 'min-w-0 flex-1' }, h('p', { class: 'font-semibold truncate' }, nameOf(b)), h('p', { class: 'text-sm text-muted' }, about)),
        h('button', { type: 'button', class: 'tool', title: 'More', 'aria-label': `More for ${nameOf(b)}`, 'aria-haspopup': 'menu', onclick(e) { const r = this.getBoundingClientRect(); options({ preventDefault() { e.preventDefault(); }, clientX: r.right, clientY: r.bottom + 4 }, b); } }, icon('more')));
    }));
  }
  return { el, create, draw, exports, show(on) { el.hidden = !on; draw(); if (on) el.querySelector('.btn-solid').focus({ preventScroll: true }); }, get shown() { return !el.hidden; } };
}
