import { store, update } from '../store.js';
import { h, icon, dayLabel, isoDay, plural, toast } from '../ui.js';
import { openMenu } from '../menu.js';
import { timer } from '../timer.js';
import { newTaskDialog, taskDialog } from './tasks.js';
import { toFragment } from './rich-text.js';
import { pinCard } from './pin-card.js';

const COLUMNS = { todo: 'To do', doing: 'In progress', review: 'Review' };

/** The task you are working on, written on paper and pinned up beside the clock. */
export function taskPaper() {
  const root = h('section', { class: 'paper-spot', 'aria-label': 'Working on' });
  const open = () => store.data.tasks.filter((t) => t.status !== 'done').sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt));
  const picked = () => store.data.tasks.find((t) => t.id === timer.state.taskId && t.status !== 'done');
  let shown = null;

  function pick(e) {
    const r = e.currentTarget.getBoundingClientRect(), list = open(), now = picked();
    openMenu({ preventDefault() {}, clientX: r.left, clientY: r.bottom + 4 }, [
      { title: list.length ? 'Pin a task' : 'No open tasks yet' },
      ...list.map((t) => ({ label: t.title, on: t.id === now?.id, run: () => timer.setTask(t.id) })), 'line',
      { label: 'Write a new task', ico: 'plus', run: () => newTaskDialog('todo') },
      now && { label: 'Take the paper down', ico: 'x', run: () => timer.setTask('') }], 'Pin a task');
  }
  function finish(t) {
    update('tasks', t.id, { status: 'done', doneAt: Date.now() });
    timer.setTask('');
    toast(`Done: ${t.title}`);
  }
  function draw() {
    const t = picked(), sessions = store.data.sessions, today = sessions.filter((x) => isoDay(new Date(x.endedAt)) === isoDay()), mine = t ? sessions.filter((x) => x.taskId === t.id).length : 0;
    const now = JSON.stringify([t, today.length, mine]);
    if (now === shown) return;
    const fresh = shown !== null && JSON.parse(shown)[0]?.id !== t?.id;
    shown = now;
    const facts = t ? [COLUMNS[t.status], t.due && `due ${dayLabel(t.due).toLowerCase()}`, mine > 0 && `${plural(mine, 'session')} so far`].filter(Boolean).join(', ') : 'Working on';
    root.replaceChildren(pinCard({ 'data-task': 'true', 'data-fresh': fresh ? 'true' : null, text: [
      t ? h('div', { class: 'paper-task' }, h('button', { type: 'button', class: 'paper-box', 'aria-label': 'Mark as done', title: 'Mark as done', onclick: () => finish(t) }, icon('check')),
        h('button', { type: 'button', class: 'paper-title', title: 'Open this task', onclick: () => taskDialog(t) }, t.title)) : h('p', { class: 'paper-title' }, 'Nothing pinned yet'),
      t?.details ? h('div', { class: 'paper-more' }, toFragment(t.details)) : !t && h('p', { class: 'paper-more' }, 'Pick one task and give it your whole session.'),
      h('div', { class: 'paper-foot' }, h('span', {}, facts), h('button', { type: 'button', class: 'paper-pick', 'aria-haspopup': 'menu', onclick: pick }, t ? 'Change task' : 'Pick a task'))].filter(Boolean) }),
    h('p', { class: 'text-sm text-muted pomo-today' }, today.length ? `${plural(today.length, 'session')} today, ${plural(today.reduce((n, s) => n + s.minutes, 0), 'minute')} of focus.` : 'No focus sessions yet today.'));
  }
  draw();
  const offTimer = timer.on(draw), offStore = store.on((name) => { if (name === 'tasks' || name === 'sessions') draw(); });
  return { root, stop() { offTimer(); offStore(); } };
}
