import { store, add, update, remove } from '../store.js';
import { h, button, icon, labelled, select, modal, ask, isoDay, dayLabel } from '../ui.js';
import { openMenu } from '../menu.js';
import { richField } from '../editor-field.js';
import { toFragment } from './rich-text.js';

export const STATUSES = [['todo', 'To do'], ['doing', 'In progress'], ['review', 'Review'], ['done', 'Done']];
const PRIORITIES = [['high', 'High'], ['normal', 'Normal'], ['low', 'Low']];
const place = (t) => t.order ?? t.createdAt;
const statusPatch = (status) => ({ status, doneAt: status === 'done' ? Date.now() : null });

async function deleteTask(task) {
  if (store.prefs.settings.confirmDelete && !(await ask('Delete this task?', `"${task.title}" will be gone for good.`, 'Delete task'))) return false;
  remove('tasks', task.id);
  return true;
}
function cardMenu(e, t) {
  e.preventDefault(); e.stopPropagation();
  if (dragged) return; // A long press lifts the card
  openMenu(e, [{ title: t.title }, { label: 'Open', ico: 'edit', run: () => taskDialog(t) }, 'line',
    ...STATUSES.map(([id, name]) => ({ label: name, on: t.status === id, run: () => { if (t.status !== id) update('tasks', t.id, { order: Date.now(), ...statusPatch(id) }); } })), 'line',
    ...PRIORITIES.map(([id, name]) => ({ label: `${name} priority`, on: t.priority === id, run: () => update('tasks', t.id, { priority: id }) })), 'line',
    { label: 'Delete', ico: 'trash', danger: true, run: () => deleteTask(t) }], t.title);
}

/** Priority as dot density, the same language as the background. */
export function priority(p) {
  const n = { high: 3, normal: 2, low: 1 }[p];
  return h('span', { class: 'inline-flex gap-[3px] shrink-0', role: 'img', 'aria-label': `${p} priority`, title: `${p[0].toUpperCase()}${p.slice(1)} priority` },
    [1, 2, 3].map((i) => h('i', { class: `size-1.5 rounded-full ${i <= n ? 'bg-white' : 'bg-white/20'}` })));
}

export function taskDialog(task) {
  const t = { ...task };
  const set = (k) => (v) => { t[k] = v; };
  let details = '';
  const editor = richField({
    value: task.details || '',
    placeholder: 'Add a description. Lists, bold and italics all work.',
    label: 'Description',
    onchange: (html) => { details = html; },
  });
  modal('Edit task', (close) => h('form', { class: 'grid gap-4', onsubmit(e) {
    e.preventDefault();
    if (!t.title.trim()) return;
    update('tasks', t.id, { title: t.title.trim(), details: details.trim(), priority: t.priority, due: t.due, ...(t.status !== task.status ? statusPatch(t.status) : {}) });
    close();
  } },
    labelled('Title', h('input', { class: 'field', value: t.title, required: true, placeholder: 'What needs doing?', oninput: (e) => set('title')(e.target.value) })),
    h('div', { class: 'grid gap-2' }, h('span', { class: 'label' }, 'Description'), editor.root),
    h('div', { class: 'grid sm:grid-cols-2 gap-4' },
      labelled('Column', select(STATUSES, t.status, set('status'))),
      labelled('Priority', select(PRIORITIES, t.priority, set('priority'))),
      labelled('Due date', h('input', { class: 'field', type: 'date', value: t.due, oninput: (e) => set('due')(e.target.value) }))),
    h('div', { class: 'flex justify-between gap-2 mt-2' },
      button('Delete', async () => {
        if (await deleteTask(task)) close();
      }, { kind: 'btn-quiet -ml-3', ico: 'trash' }),
      button('Save task', null, { type: 'submit', kind: 'btn-solid' }))));
}

const card = (t) => {
  const extras = [
    t.priority !== 'normal' && priority(t.priority),
    t.due && h('span', { class: `ml-auto whitespace-nowrap ${t.due < isoDay() && t.status !== 'done' ? 'font-bold text-fg' : ''}` }, dayLabel(t.due)),
  ].filter(Boolean);
  return h('button', { type: 'button', 'data-id': t.id, class: 'card !p-4 text-left grid gap-1.5 w-full select-none cursor-grab hover:border-white/40', onclick: () => { if (!dragged) taskDialog(t); }, onpointerdown: (e) => startDrag(e, t.id), oncontextmenu: (e) => cardMenu(e, t) },
    h('span', { class: `font-semibold leading-snug break-words min-w-0 ${t.status === 'done' ? 'text-muted line-through' : ''}` }, t.title),
    t.details && h('span', { class: 'task-details text-sm text-soft leading-snug break-words min-w-0' }, toFragment(t.details)),
    extras.length > 0 && h('span', { class: 'flex items-center gap-2.5 text-xs text-muted min-w-0 mt-1.5' }, extras));
};

let dragged = false; // True from the moment a card lifts until the click that follows the drop
const tasksIn = (status) => store.data.tasks.filter((t) => t.status === status).sort((a, b) => place(a) - place(b));

/** Lifts a card and drops it into any column, at any height. Mouse: just drag. Touch: hold, then drag. */
function startDrag(e, id) {
  if (e.button !== 0 || !e.isPrimary) return;
  dragged = false;
  const el = e.currentTarget, box = el.getBoundingClientRect(), touch = e.pointerType !== 'mouse';
  const grab = { x: e.clientX - box.left, y: e.clientY - box.top }, start = { x: e.clientX, y: e.clientY };
  const line = h('div', { class: 'drop-line' });
  let ghost = null, zone = null, at = start, frame = 0;

  const lift = () => {
    dragged = true;
    ghost = el.cloneNode(true);
    ghost.className += ' drag-ghost';
    ghost.style.width = `${box.width}px`;
    document.body.append(ghost);
    el.classList.add('dragging');
    follow();
  };
  const nextCard = () => [...zone.querySelectorAll('[data-id]')].find((c) => { const r = c.getBoundingClientRect(); return c.dataset.id !== id && at.y < r.top + r.height / 2; });
  const follow = () => {
    ghost.style.transform = `translate(${at.x - grab.x}px, ${at.y - grab.y}px) rotate(1.5deg)`;
    const over = document.elementFromPoint(at.x, at.y)?.closest('[data-status]') || null;
    if (over !== zone) { zone?.classList.remove('drop-on'); over?.classList.add('drop-on'); zone = over; }
    if (zone) zone.querySelector('[data-cards]').insertBefore(line, nextCard() || null); else line.remove();
  };
  // Near an edge, the board or page keeps scrolling so far columns can be reached.
  const edgeScroll = () => {
    const board = document.querySelector('[data-board]');
    if (ghost && board) {
      const r = board.getBoundingClientRect();
      const dx = at.x > Math.min(r.right, innerWidth) - 50 ? 12 : at.x < Math.max(r.left, 0) + 50 ? -12 : 0, dy = at.y > innerHeight - 60 ? 12 : at.y < 60 ? -12 : 0;
      if (dx || dy) { board.scrollLeft += dx; scrollBy(0, dy); follow(); }
    }
    frame = requestAnimationFrame(edgeScroll);
  };
  const move = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    at = { x: ev.clientX, y: ev.clientY };
    if (!ghost) {
      if (Math.hypot(at.x - start.x, at.y - start.y) < 6) return;
      if (touch) { end(); return; } // Moving before the hold is up means scrolling
      lift();
    }
    follow();
  };
  const end = () => {
    clearTimeout(hold); cancelAnimationFrame(frame);
    removeEventListener('pointermove', move); removeEventListener('pointerup', drop); removeEventListener('pointercancel', end);
    removeEventListener('touchmove', noScroll); removeEventListener('keydown', escape, true);
    ghost?.remove(); line.remove(); el.classList.remove('dragging'); zone?.classList.remove('drop-on');
    ghost = null;
    setTimeout(() => { dragged = false; }, 0);
  };
  const drop = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    const task = store.find('tasks', id);
    if (ghost && zone && task) {
      const { status } = zone.dataset, rest = tasksIn(status).filter((t) => t.id !== id), next = rest.findIndex((t) => t.id === nextCard()?.dataset.id);
      const i = next < 0 ? rest.length : next, before = rest[i - 1], after = rest[i];
      const order = before && after ? (place(before) + place(after)) / 2 : before ? place(before) + 1000 : after ? place(after) - 1000 : Date.now();
      end();
      update('tasks', id, { order, ...(task.status !== status ? statusPatch(status) : {}) });
    } else end();
  };
  const noScroll = (ev) => { if (ghost) ev.preventDefault(); };
  const escape = (ev) => { if (ev.key === 'Escape' && ghost) { ev.stopPropagation(); end(); } };
  const hold = touch ? setTimeout(lift, 260) : 0;
  addEventListener('pointermove', move); addEventListener('pointerup', drop); addEventListener('pointercancel', end);
  addEventListener('touchmove', noScroll, { passive: false }); addEventListener('keydown', escape, true);
  frame = requestAnimationFrame(edgeScroll);
}

function column([status, name], redraw) {
  const tasks = tasksIn(status);
  const list = h('div', { class: 'grid gap-2.5', 'data-cards': true }, tasks.map(card));

  // The whole column takes the drop, so there is no small target to hit.
  return h('section', { 'data-status': status, class: 'rounded-[14px] bg-bg/85 border border-line p-3 flex flex-col gap-3 min-h-[60dvh]', 'aria-label': name },
    h('h2', { class: 'flex justify-between px-1 font-semibold' }, name, h('span', { class: 'text-muted font-normal' }, String(tasks.length))),
    list,
    h('button', { type: 'button', class: 'btn btn-quiet justify-start w-full', 'aria-label': `Add a card to ${name}`, onclick: () => newTaskDialog(status) }, icon('plus'), 'Add a card'));
}

/** Opens the window for a new card, with room for a long description. */
export function newTaskDialog(status) {
  const t = { title: '', due: '', priority: 'normal' };
  const set = (k) => (v) => { t[k] = v; };
  let details = '';
  const editor = richField({
    placeholder: 'Add a description. Lists, bold and italics all work.',
    label: 'Description',
    onchange: (html) => { details = html; },
  });
  modal(`New card in ${STATUSES.find(([id]) => id === status)?.[1] ?? 'To do'}`, (close) => h('form', { class: 'grid gap-4', onsubmit(e) {
    e.preventDefault();
    const title = t.title.trim();
    if (!title) return;
    add('tasks', { title, details: details.trim(), ...statusPatch(status), priority: t.priority, due: t.due, order: Date.now() });
    close();
  } },
    labelled('Title', h('input', { class: 'field', value: t.title, required: true, autofocus: true, placeholder: 'What needs doing?', oninput: (e) => set('title')(e.target.value) })),
    h('div', { class: 'grid gap-2' }, h('span', { class: 'label' }, 'Description'), editor.root),
    h('div', { class: 'grid sm:grid-cols-2 gap-4' },
      labelled('Priority', select(PRIORITIES, t.priority, set('priority'))),
      labelled('Due date', h('input', { class: 'field', type: 'date', value: t.due, oninput: (e) => set('due')(e.target.value) }))),
    h('div', { class: 'flex justify-end gap-2' },
      button('Cancel', () => close(), { kind: 'btn-quiet' }),
      button('Add card', null, { type: 'submit', kind: 'btn-solid' }))));
  setTimeout(() => editor.focus(), 60);
}

export function tasks(root) {
  const redraw = () => {
    const left = root.querySelector('[data-board]')?.scrollLeft || 0;
    root.replaceChildren(h('div', { class: 'max-w-[96rem] mx-auto px-5 lg:px-7 py-8 grid gap-6' },
      h('h1', { class: 'text-3xl font-semibold' }, 'Tasks'),
      h('div', { 'data-board': true, class: 'grid gap-(--gap) grid-cols-[repeat(4,minmax(16rem,1fr))] overflow-x-auto pb-3' }, STATUSES.map((s) => column(s, redraw)))));
    root.querySelector('[data-board]').scrollLeft = left;
  };
  redraw();
  const off = store.on((name) => { if (name === 'tasks') redraw(); });
  return () => off();
}
