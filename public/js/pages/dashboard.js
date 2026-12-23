import { store, update } from '../store.js';
import { h, button, isoDay, dayLabel, plural } from '../ui.js';
import { timer } from '../timer.js';
import { priority, taskDialog, STATUSES } from './tasks.js';
import { openGroup } from './links.js';
import { fontOf, INKS } from './notes.js';

const RANK = { high: 0, normal: 1, low: 2 };
const card = (title, href, action, ...body) => h('section', { class: 'card flex flex-col gap-4 min-w-0' },
  h('div', { class: 'flex items-center justify-between gap-3' }, h('h2', { class: 'font-semibold' }, title),
    href && h('a', { href, class: 'text-sm text-soft hover:underline' }, action)), ...body);

function nextUp() {
  const open = store.data.tasks.filter((t) => t.status !== 'done');
  open.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || RANK[a.priority] - RANK[b.priority]);
  return h('div', { class: 'grid' }, open.length ? open.slice(0, 7).map((t) => h('div', { class: 'flex items-center gap-3 py-2.5 border-b border-line last:border-0' },
    h('input', { type: 'checkbox', class: 'check', 'aria-label': `Mark "${t.title}" done`, onchange: () => update('tasks', t.id, { status: 'done', doneAt: Date.now() }) }),
    h('button', { class: 'flex-1 min-w-0 text-left truncate hover:underline', onclick: () => taskDialog(t) }, t.title),
    priority(t.priority),
    h('span', { class: `text-sm w-20 text-right shrink-0 ${t.due && t.due < isoDay() ? 'text-fg font-bold' : 'text-muted'}` }, t.due ? (t.due < isoDay() ? 'Late' : dayLabel(t.due)) : '')))
    : h('p', { class: 'text-muted py-4' }, store.data.tasks.length ? 'Everything is done.' : 'No tasks yet. Add one on the Tasks page.'));
}

/** Seven days of focus minutes. One series, so no legend; values show on hover and in the hidden table. */
function focusWeek() {
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 6 + i); return d; });
  const totals = days.map((d) => store.data.sessions.filter((s) => isoDay(new Date(s.endedAt)) === isoDay(d)).reduce((n, s) => n + s.minutes, 0));
  const max = Math.max(60, ...totals);
  const name = (d) => d.toLocaleDateString(undefined, { weekday: 'short' });
  const readout = h('p', { class: 'text-sm text-muted' });
  const rest = () => { readout.textContent = `${plural(totals.reduce((a, b) => a + b, 0), 'minute')} in the last 7 days`; };
  rest();
  return h('div', { class: 'flex flex-col gap-3 grow' }, readout,
    h('div', { class: 'grid grid-cols-7 h-36 grow border-b border-line', 'aria-hidden': 'true', onmouseleave: rest },
      totals.map((m, i) => h('div', { class: 'flex items-end justify-center h-full group', onmouseenter: () => { readout.textContent = `${name(days[i])}: ${plural(m, 'minute')}`; } },
        h('div', { class: `w-5 rounded-t ${i === 6 ? 'bg-white' : 'bg-white/45'} group-hover:bg-white`, style: `height:${m ? Math.max(3, (m / max) * 100) : 0}%` })))),
    h('div', { class: 'grid grid-cols-7 text-center text-xs text-muted', 'aria-hidden': 'true' }, days.map((d) => h('span', {}, name(d)))),
    h('table', { class: 'sr-only' }, h('caption', {}, 'Focus minutes by day'), days.map((d, i) => h('tr', {}, h('th', {}, name(d)), h('td', {}, String(totals[i]))))));
}

function progressCard() {
  const all = store.data.tasks, count = (s) => all.filter((t) => t.status === s).length;
  return card('Progress', '#/tasks', 'Open board',
    h('div', { class: 'dots-track mt-auto' }, h('div', { class: 'dots-fill', style: `width:${all.length ? (count('done') / all.length) * 100 : 0}%` })),
    h('p', { class: 'text-sm text-muted' }, STATUSES.map(([id, name]) => `${count(id)} ${name.toLowerCase()}`).join(', ')));
}

export function dashboard(root) {
  const clock = h('span', { class: 'font-dots font-black text-6xl sm:text-7xl leading-none tabular-nums' });
  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: store.prefs.settings.clock === '12' }); };
  const interval = setInterval(tick, 1000);

  const timerText = h('span', { class: 'font-dots font-black text-5xl leading-none tabular-nums' });
  const timerLabel = h('span', { class: 'text-soft text-sm' });
  const timerButton = button('Start', timer.toggle, { kind: 'btn-solid' });
  const paintTimer = () => {
    timerText.textContent = timer.text(); timerLabel.textContent = timer.label();
    timerButton.textContent = timer.state.running ? 'Pause' : 'Start';
  };

  const draw = () => {
    const hour = new Date().getHours();
    const hello = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const first = store.user.local ? '' : `, ${store.user.name.split(/[\s@]/)[0]}`;
    const recent = [...store.data.notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 2);
    const groups = [...store.data.linkGroups].sort((a, b) => a.createdAt - b.createdAt).slice(0, 5);
    root.replaceChildren(h('div', { class: 'max-w-[84rem] mx-auto px-5 lg:px-7 py-8 grid gap-(--gap)' },
      h('div', { class: 'flex flex-wrap items-end justify-between gap-6 pb-4' },
        h('div', {}, h('h1', { class: 'text-3xl font-semibold' }, hello + first),
          h('p', { class: 'text-soft mt-1' }, new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))), clock),
      h('div', { class: 'grid gap-(--gap) lg:grid-cols-[1.7fr_1fr]' },
        card('Next up', '#/tasks', 'All tasks', nextUp()),
        h('div', { class: 'grid gap-(--gap)' },
          h('section', { class: 'card flex items-center justify-between gap-4', 'aria-label': 'Timer' }, h('div', { class: 'grid gap-2' }, timerLabel, timerText), timerButton),
          progressCard())),
      h('div', { class: 'grid gap-(--gap) md:grid-cols-2 lg:grid-cols-3' },
        card('Focus this week', '#/pomodoro', 'Open room', focusWeek()),
        card('Recent notes', '#/notes', 'All notes', recent.length ? recent.map((n) => h('a', {
          href: '#/notes', onclick: () => sessionStorage.setItem('nook:note', n.id),
          class: 'block p-4 rounded h-24 overflow-hidden whitespace-pre-line leading-snug',
          style: `background:${n.tone === 'night' ? '#1b1b1b' : '#f4f1ea'};color:${INKS[n.ink][n.tone]};font:${fontOf(n.font).size}px/1.35 "${fontOf(n.font).family}"`,
        }, n.body.slice(0, 160) || 'Empty note')) : h('p', { class: 'text-muted' }, 'Nothing written yet.')),
        card('Quick links', '#/links', 'Edit groups', groups.length ? h('div', { class: 'grid gap-2' }, groups.map((g) => h('button', {
          class: 'btn justify-between w-full', onclick: () => openGroup(g),
        }, h('span', { class: 'truncate' }, g.name), h('span', { class: 'text-muted font-normal' }, `Open ${g.links.length}`)))) : h('p', { class: 'text-muted' }, 'Group the sites you open together and launch them here.')))));
    tick(); paintTimer();
  };
  draw();
  const offStore = store.on(draw), offTimer = timer.on(paintTimer);
  return () => { clearInterval(interval); offStore(); offTimer(); };
}
