import { store, replaceAll, replacePrefs } from '../store.js';
import { h, button, modal, ask, toast, plural } from '../ui.js';
import { buildBackup, parseBackup, mergeItems, COLLECTIONS, PREF_GROUPS } from '../data-io.js';

const NAMES = { tasks: 'task', sprints: 'sprint', notes: 'note', linkGroups: 'link group', sessions: 'focus session', boards: 'whiteboard' };

/** A sentence about what a backup holds. */
function describe(counts) {
  const parts = COLLECTIONS.filter((c) => counts[c]).map((c) => `${plural(counts[c], NAMES[c])}`);
  return parts.length ? parts.join(', ') : 'nothing yet';
}

/** Writes the backup to disk. */
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a', { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** Puts the whole of Nook into a JSON file the person can keep. */
export function exportData() {
  const backup = buildBackup({ data: store.data, prefs: store.prefs });
  const text = JSON.stringify(backup, null, 2);
  download(`nook-backup-${stamp()}.json`, text);
  const counts = Object.fromEntries(COLLECTIONS.map((c) => [c, store.data[c].length]));
  toast(`Backup saved: ${describe(counts)} and your settings.`);
}

/** Reads a backup file the person has chosen. */
function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsText(file);
  });
}

/** Shows the choices for a backup that has been read and checked. */
function importDialog(parsed, onDone) {
  const counts = parsed.counts;
  const mode = h('select', { class: 'field !w-auto' },
    h('option', { value: 'replace' }, 'Replace everything'),
    h('option', { value: 'merge' }, 'Add to what I have'));
  const prefsBox = h('input', { type: 'checkbox', class: 'switch', checked: true });
  const summary = h('p', { class: 'text-soft' }, `This backup holds ${describe(counts)}.`);
  const note = h('p', { class: 'text-sm text-muted' }, '');
  const setNote = () => {
    note.textContent = mode.value === 'replace'
      ? 'Your current tasks, notes, links, sessions and whiteboard will be replaced by the ones in the file.'
      : 'Items in the file that are already here are updated. Everything else is added.';
  };
  mode.addEventListener('change', setNote);
  setNote();

  modal('Import this backup?', (close) => {
    const go = () => {
      close();
      onDone(mode.value, prefsBox.checked);
    };
    return h('div', { class: 'grid gap-4' },
      summary,
      h('div', { class: 'grid gap-2' }, h('span', { class: 'text-sm text-soft' }, 'What to do with what is already here'), mode),
      note,
      parsed.prefs.length ? h('div', { class: 'flex items-center justify-between gap-3' },
        h('span', { class: 'text-sm text-soft' }, 'Also bring in the settings'), prefsBox) : null,
      h('div', { class: 'flex justify-end gap-2' },
        button('Cancel', () => close()),
        button('Import', go, { kind: 'btn-solid' })));
  });
}

/** Puts a backup into the app. */
export async function importData(file) {
  let parsed;
  try {
    parsed = parseBackup(await readFile(file));
  } catch (e) {
    toast(e.message);
    return;
  }
  if (!parsed.ok) { toast(parsed.error); return; }

  importDialog(parsed, (mode, withPrefs) => {
    let added = 0, changed = 0;
    for (const col of COLLECTIONS) {
      const incoming = parsed.backup.data[col];
      if (!incoming.length && mode === 'merge') continue;
      if (mode === 'merge') {
        const result = mergeItems(store.data[col], incoming);
        added += result.added; changed += result.changed;
        replaceAll(col, result.items);
      } else {
        added += incoming.filter((i) => !store.data[col].some((x) => x.id === i.id)).length;
        changed += incoming.filter((i) => store.data[col].some((x) => x.id === i.id)).length;
        replaceAll(col, incoming);
      }
    }
    if (withPrefs) for (const group of PREF_GROUPS) if (parsed.backup.prefs[group]) replacePrefs(group, parsed.backup.prefs[group]);
    const parts = [];
    if (added) parts.push(`${plural(added, 'item')} brought in`);
    if (changed) parts.push(`${plural(changed, 'item')} updated`);
    toast(parts.length ? `${parts.join(', ')}.` : 'Nothing in that file was new.');
  });
}

/** The row of buttons that starts the two jobs. */
export function dataTools() {
  const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', id: 'nook-import' });
  file.addEventListener('change', () => {
    const chosen = file.files?.[0];
    file.value = ''; // Let the same file be picked again
    if (chosen) importData(chosen);
  });
  return h('div', { class: 'grid gap-3' },
    h('div', { class: 'flex flex-wrap gap-2' },
      button('Export my data', exportData, { kind: 'btn-solid', ico: 'down' }),
      button('Import a backup', () => file.click(), { ico: 'open' })),
    file,
    h('p', { class: 'text-sm text-muted' }, 'A backup is one JSON file with your tasks, notes, whiteboard, links, focus sessions and settings. Keep it somewhere safe, or move it to another computer.'));
}
