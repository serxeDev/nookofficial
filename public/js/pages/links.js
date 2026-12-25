import { store, add, update, remove } from '../store.js';
import { h, button, iconButton, icon, labelled, modal, ask, plural, toast } from '../ui.js';
import { openMenu } from '../menu.js';

/** Accepts "example.com" too. Only web addresses pass, never javascript: or file: links. */
function cleanUrl(text) {
  const raw = text.trim();
  if (!raw) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) && !/^[\w.-]+:\d+/.test(raw) ? raw : `https://${raw}`);
    return ['http:', 'https:'].includes(u.protocol) && (u.hostname.includes('.') || u.hostname === 'localhost') ? u.href : null;
  } catch { return null; }
}
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

/** Opens one address in a new tab. Returns false when the browser blocks it. */
async function openOne(url) {
  if (store.canOpenLinks) {
    try {
      const res = await fetch('/api/open-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
      if (res.ok) return true;
    } catch { /* Try the browser instead */ }
  }
  return openTab(url);
}
function openTab(url) {
  const tab = window.open('about:blank', '_blank');
  if (!tab) return false;
  tab.opener = null; // The opened site gets no handle on this page
  tab.location.replace(url);
  return true;
}

/** Opens a group link by link, showing how far it has got. */
export function openGroup(group) {
  const list = group.links.map((l) => ({ url: cleanUrl(l.url), name: l.title || host(l.url) })).filter((l) => l.url);
  if (!list.length) return;
  let stopped = false, opened = 0;
  const fill = h('div', { class: 'dots-fill' });
  const bar = h('div', { class: 'dots-track', role: 'progressbar', 'aria-label': 'Links opened', 'aria-valuemin': 0, 'aria-valuemax': list.length, 'aria-valuenow': 0 }, fill);
  const status = h('p', { class: 'text-soft', role: 'status' }, 'Getting ready');
  const rows = list.map((l) => {
    const state = h('span', { class: 'text-sm text-muted shrink-0' }, 'Waiting');
    const el = h('li', { class: 'flex items-center justify-between gap-4 py-2.5 border-b border-line last:border-0' }, h('span', { class: 'truncate min-w-0' }, l.name), state);
    return { set(...content) { state.replaceChildren(...content); }, el };
  });
  const paint = () => { fill.style.width = `${(opened / list.length) * 100}%`; bar.setAttribute('aria-valuenow', opened); };
  const done = () => h('span', { class: 'flex items-center gap-1.5 text-fg [&_svg]:size-4' }, icon('check'), 'Opened');
  let action;
  modal(`Opening ${group.name}`, (close) => {
    action = button('Stop', close, { kind: 'w-full' });
    return h('div', { class: 'grid gap-4' }, bar, status, h('ul', { class: 'max-h-[45dvh] overflow-y-auto pr-1' }, rows.map((r) => r.el)), action);
  }, () => { stopped = true; });

  const summary = () => {
    const left = list.length - opened;
    status.textContent = left ? `${opened} of ${list.length} opened. Your browser blocked the rest: open them below, or allow pop-ups for this site.` : `All ${plural(list.length, 'link')} opened.`;
    action.textContent = 'Done';
    if (!left) { action.classList.add('btn-solid'); }
  };
  (async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(500);
    for (const [i, link] of list.entries()) {
      if (stopped) return;
      status.textContent = `Opening ${i + 1} of ${list.length}: ${link.name}`;
      rows[i].set('Opening');
      if (await openOne(link.url)) { opened++; rows[i].set(done()); }
      else rows[i].set(button('Open', () => { if (openTab(link.url)) { opened++; rows[i].set(done()); paint(); summary(); } }, { kind: '!min-h-8 !py-0' }));
      paint();
      if (i < list.length - 1) await wait(650);
    }
    summary();
  })();
}

function groupDialog(group) {
  modal(group ? 'Edit group' : 'New group', (close) => {
    const name = h('input', { class: 'field', value: group?.name || '', required: true, placeholder: 'Morning, Client work, Study' });
    const rows = h('div', { class: 'grid gap-2' });
    const error = h('p', { class: 'text-sm', role: 'alert' });
    const addRow = (link = { title: '', url: '' }) => {
      const url = h('input', { class: 'field', 'data-url': true, value: link.url, placeholder: 'example.com', 'aria-label': 'Address', inputmode: 'url',
        onpaste(e) { // Pasting a list of links fills one row each
          const found = e.clipboardData.getData('text').split(/\s+/).filter((t) => /^https?:\/\//.test(t));
          if (found.length < 2) return;
          e.preventDefault();
          url.value = found[0];
          found.slice(1).forEach((u) => addRow({ title: '', url: u }));
        } });
      const row = h('div', { class: 'grid grid-cols-[1.5fr_1fr_auto] gap-2', 'data-row': true }, url,
        h('input', { class: 'field', 'data-title': true, value: link.title, placeholder: 'Name (optional)', 'aria-label': 'Name' }), iconButton('x', 'Remove link', () => row.remove()));
      rows.append(row);
      return url;
    };
    (group?.links.length ? group.links : [undefined, undefined]).forEach((l) => addRow(l));
    return h('form', { class: 'grid gap-4', onsubmit(e) {
      e.preventDefault();
      const links = [];
      for (const row of rows.children) {
        const input = row.querySelector('[data-url]');
        if (!input.value.trim()) continue;
        const url = cleanUrl(input.value);
        if (!url) { error.textContent = `"${input.value}" is not a web address.`; input.focus(); return; }
        links.push({ url, title: row.querySelector('[data-title]').value.trim() });
      }
      if (!links.length) { error.textContent = 'Add at least one link.'; return; }
      const data = { name: name.value.trim() || 'Untitled', links };
      if (group) update('linkGroups', group.id, data); else add('linkGroups', data);
      close();
    } }, labelled('Group name', name), h('div', { class: 'grid gap-2' }, h('p', { class: 'text-sm text-soft' }, 'Links. Paste several at once to fill the rows.'), rows),
    error, h('div', { class: 'flex justify-between' }, button('Add link', () => addRow().focus(), { kind: 'btn-quiet -ml-3', ico: 'plus' }), button('Save group', null, { type: 'submit', kind: 'btn-solid' })));
  });
}

async function deleteGroup(g) {
  if (store.prefs.settings.confirmDelete && !(await ask(`Delete ${g.name}?`, `${plural(g.links.length, 'link')} will be removed.`, 'Delete group'))) return;
  remove('linkGroups', g.id);
}

function groupMenu(e, g) {
  const i = e.target.closest('[data-link]')?.dataset.link, link = i && g.links[i], url = link && cleanUrl(link.url);
  openMenu(e, [
    ...(url ? [{ title: link.title || host(url) }, { label: 'Open', ico: 'open', run: () => openTab(url) },
      { label: 'Copy address', ico: 'copy', run: () => navigator.clipboard.writeText(url).then(() => toast('Address copied.'), () => toast('The browser did not allow copying.')) },
      { label: 'Remove from the group', ico: 'minus', run: () => { update('linkGroups', g.id, { links: g.links.filter((l) => l !== link) }); toast(`Removed from ${g.name}.`); } }, 'line'] : []),
    { title: g.name }, { label: g.links.length === 1 ? 'Open link' : `Open all ${g.links.length}`, ico: 'open', off: !g.links.length, run: () => openGroup(g) },
    { label: 'Edit group', ico: 'edit', run: () => groupDialog(g) }, { label: 'New group', ico: 'plus', run: () => groupDialog() }, 'line',
    { label: 'Delete group', ico: 'trash', danger: true, run: () => deleteGroup(g) }], g.name);
}

export function links(root) {
  const draw = () => {
    const groups = [...store.data.linkGroups].sort((a, b) => a.createdAt - b.createdAt);
    root.replaceChildren(h('div', { class: 'max-w-[84rem] mx-auto px-5 lg:px-7 py-8 grid gap-6' },
      h('div', { class: 'flex items-center justify-between gap-4' }, h('h1', { class: 'text-3xl font-semibold' }, 'Quick links'), button('New group', () => groupDialog(), { kind: 'btn-solid', ico: 'plus' })),
      groups.length ? h('div', { class: 'grid gap-(--gap) sm:grid-cols-2 xl:grid-cols-3' }, groups.map((g) => h('section', { class: 'card flex flex-col gap-3 min-w-0', oncontextmenu: (e) => groupMenu(e, g) },
        h('div', { class: 'flex items-center gap-1' }, h('h2', { class: 'font-semibold text-lg flex-1 min-w-0 truncate' }, g.name),
          iconButton('edit', `Edit ${g.name}`, () => groupDialog(g)), iconButton('trash', `Delete ${g.name}`, () => deleteGroup(g))),
        h('ul', { class: 'grid grow content-start' }, g.links.map((l, i) => h('li', { 'data-link': String(i) }, h('a', { href: cleanUrl(l.url), target: '_blank', rel: 'noopener noreferrer', class: 'flex items-baseline gap-3 px-2 -mx-2 py-1.5 rounded-lg hover:bg-wash min-w-0' },
          h('span', { class: 'truncate' }, l.title || host(l.url)), l.title && h('span', { class: 'text-sm text-muted truncate ml-auto' }, host(l.url)))))),
        h('button', { type: 'button', class: 'btn btn-solid w-full mt-1', onclick: () => openGroup(g) }, icon('open'), g.links.length === 1 ? 'Open link' : `Open all ${g.links.length}`))))
        : h('div', { class: 'card max-w-lg grid gap-4 justify-items-start' }, h('h2', { class: 'text-xl font-semibold' }, 'Open a whole set of sites at once'),
          h('p', { class: 'text-soft' }, 'Put the links you use together in one group. One click opens every link in its own tab.'), button('New group', () => groupDialog(), { kind: 'btn-solid', ico: 'plus' }))));
  };
  draw();
  return store.on((name) => { if (name === 'linkGroups') draw(); });
}
