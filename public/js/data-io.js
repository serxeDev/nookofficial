/**
 * The backup file format.
 *
 * A backup is one JSON file holding every collection the app knows about and
 * the preferences that go with them. It is plain text on purpose: you can read
 * it, keep it in a drawer and load it back on another machine.
 *
 * This module holds no DOM and no store, so it can be checked on its own.
 */

export const BACKUP_VERSION = 1;
export const COLLECTIONS = ['tasks', 'sprints', 'notes', 'linkGroups', 'sessions', 'boards'];
export const PREF_GROUPS = ['settings', 'pomodoro', 'notes', 'whiteboard', 'room'];

const isPlain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Ids are needed to merge files, so anything without one gets a fresh one. */
const makeId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Builds the file that is written to disk. */
export function buildBackup({ data, prefs } = {}, now = new Date()) {
  const backup = { app: 'nook', version: BACKUP_VERSION, exportedAt: now.toISOString(), data: {}, prefs: {} };
  for (const c of COLLECTIONS) backup.data[c] = (data?.[c] || []).map((item) => ({ ...item }));
  for (const g of PREF_GROUPS) if (isPlain(prefs?.[g])) backup.prefs[g] = { ...prefs[g] };
  return backup;
}

/**
 * Reads a file and checks it is a backup. Returns `{ ok: true, backup, counts }`
 * or `{ ok: false, error }` with a sentence to show the person.
 */
export function parseBackup(text) {
  let raw;
  try { raw = JSON.parse(text); }
  catch { return { ok: false, error: 'That file is not JSON, so it cannot be a Nook backup.' }; }
  if (!isPlain(raw)) return { ok: false, error: 'That file does not hold a Nook backup.' };
  if (!isPlain(raw.data)) return { ok: false, error: 'That file has no Nook data in it.' };

  const data = {};
  for (const c of COLLECTIONS) {
    const list = raw.data[c];
    if (list == null) { data[c] = []; continue; }
    if (!Array.isArray(list)) return { ok: false, error: `"${c}" in that file is not a list.` };
    data[c] = list.filter(isPlain).map((item) => ({ ...item, id: item.id ? String(item.id) : makeId() }));
  }
  const prefs = {};
  for (const g of PREF_GROUPS) if (isPlain(raw.prefs?.[g])) prefs[g] = { ...raw.prefs[g] };

  return {
    ok: true,
    backup: { app: raw.app || 'nook', version: raw.version || 0, exportedAt: raw.exportedAt || null, data, prefs },
    counts: countOf(data),
    prefs: Object.keys(prefs),
  };
}

/** How many of each thing a backup holds. */
export function countOf(data) {
  const out = {};
  for (const c of COLLECTIONS) out[c] = data?.[c]?.length || 0;
  return out;
}

/**
 * Puts incoming items together with the ones already here. Items that share an
 * id are joined, with the file winning, and the counts are kept for the message
 * that follows the import.
 */
export function mergeItems(current = [], incoming = []) {
  const byId = new Map(current.map((item) => [item.id, item]));
  let added = 0, changed = 0;
  for (const item of incoming) {
    if (byId.has(item.id)) changed++; else added++;
    byId.set(item.id, { ...byId.get(item.id), ...item });
  }
  return { items: [...byId.values()], added, changed };
}
