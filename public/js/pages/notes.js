import { store, add, update, remove, setPrefs } from '../store.js';
import { KEY_SOUNDS, typeSounds, previewKeys } from '../key-sounds.js';
import { h, icon, button, labelled, select, segmented, ask, toast } from '../ui.js';
import { openMenu } from '../menu.js';
import { sanitise, fromText } from './rich-text.js';
import { pinCard } from './pin-card.js';

/** `joined` hands move word by word, so connected letters stay connected. */
const FONTS = [
  { id: 'everyday', name: 'Everyday', family: 'Nothing You Could Do', size: 23 },
  { id: 'cursive', name: 'Cursive', family: 'Homemade Apple', size: 20, joined: true },
  { id: 'quick', name: 'Quick pen', family: 'Reenie Beanie', size: 33 },
  { id: 'neat', name: 'Neat', family: 'Caveat', size: 29, joined: true },
  { id: 'marker', name: 'Marker', family: 'Kalam', size: 23 },
  { id: 'student', name: 'Student', family: 'Gaegu', size: 27 },
];
export const fontOf = (id) => FONTS.find((f) => f.id === id) || FONTS[0];
export const INKS = {
  black: { paper: '#1c1c20', night: '#f2f2f2', name: 'Black or white' },
  blue: { paper: '#1f3a8a', night: '#a9c1ff', name: 'Blue' },
  pencil: { paper: '#5c5c5c', night: '#a8a8a8', name: 'Pencil' },
  red: { paper: '#a8261c', night: '#ff9d91', name: 'Red' },
};
const SIZES = { small: 0.85, medium: 1, large: 1.25 };
const TONES = { paper: { bg: '#f4f1ea', rule: 'rgba(60,80,130,.22)', margin: 'rgba(190,60,60,.35)' }, night: { bg: '#1b1b1b', rule: 'rgba(255,255,255,.12)', margin: 'rgba(255,255,255,.22)' } };

const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }; // -1 to 1, repeatable
const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function metrics(note, width) {
  const f = fontOf(note.font), k = SIZES[note.size] || 1;
  const size = f.size * k, line = Math.round(38 * k);
  const narrow = width < 520;
  return { ...f, size, line, css: `${size}px "${f.family}"`, padX: narrow ? 28 : 84, padRight: narrow ? 20 : 48, padY: line * 2 };
}

const FLAGS = { B: 'bold', STRONG: 'bold', I: 'italic', EM: 'italic', U: 'under', S: 'strike', STRIKE: 'strike', DEL: 'strike' };

/** Reads where the browser placed each letter, so screen, PNG and PDF share one layout. */
function readInk(editor, m) {
  const origin = editor.getBoundingClientRect(), range = document.createRange();
  const glyphs = [], marks = [];
  const lineAt = (y) => Math.floor((y - m.padY) / m.line);
  let word = 0;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const flags = {};
    let block = editor;
    for (let p = node.parentElement; p !== editor; p = p.parentElement) {
      if (FLAGS[p.tagName]) flags[FLAGS[p.tagName]] = true;
      if (block === editor && ['DIV', 'P', 'LI'].includes(p.tagName)) block = p;
      if (p.tagName === 'LI' && p.dataset.done) flags.done = flags.strike = true;
    }
    word++;
    for (const { segment, index } of segments.segment(node.data)) {
      if (/^[\s\u200b]+$/.test(segment)) { word++; continue; }
      range.setStart(node, index); range.setEnd(node, index + segment.length);
      const r = range.getBoundingClientRect();
      glyphs.push({ ...flags, c: segment, i: index, word, block, x: r.left - origin.left, w: r.width, line: lineAt(r.top - origin.top + r.height / 2) });
    }
  }
  for (const li of editor.querySelectorAll('li')) {
    if (li.firstElementChild && /^[UO]L$/.test(li.firstElementChild.tagName) && li.firstChild === li.firstElementChild) continue; // Only wraps a nested list
    const r = li.getBoundingClientRect(), list = li.parentElement;
    marks.push({ x: r.left - origin.left, line: lineAt(r.top - origin.top + m.line / 2), done: Boolean(li.dataset.done),
      kind: list.tagName === 'OL' ? 'number' : list.dataset.list === 'check' ? 'check' : 'bullet', n: [...list.children].filter((c) => c.tagName === 'LI').indexOf(li) + 1 });
  }
  return { glyphs, marks, lines: Math.max(0, ...glyphs.map((g) => g.line), ...marks.map((k) => k.line)) + 1 };
}

function paint(ctx, note, m, ink, { width, height, from = 0, to = Infinity }) {
  const tone = TONES[note.tone], { glyphs, marks } = ink;
  ctx.fillStyle = tone.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.font = m.css;
  ctx.textBaseline = 'alphabetic';
  const box = ctx.measureText('x'), asc = box.fontBoundingBoxAscent, desc = box.fontBoundingBoxDescent;
  const baseline = (line) => m.padY + (line - from) * m.line + (m.line - asc - desc) / 2 + asc;
  const shown = (o) => o.line >= from && o.line < to;

  ctx.strokeStyle = ctx.fillStyle = tone.rule;
  ctx.lineWidth = 1;
  const first = baseline(from) + 5;
  const rule = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  if (note.paper === 'ruled') {
    for (let y = first; y < height - 8; y += m.line) rule(0, y, width, y);
    ctx.strokeStyle = tone.margin;
    rule(m.padX - 14, 0, m.padX - 14, height);
  } else if (note.paper === 'grid' || note.paper === 'dots') {
    const step = m.line / 2;
    for (let y = first % step; y < height; y += step) {
      if (note.paper === 'grid') rule(0, y, width, y);
      else for (let x = step / 2; x < width; x += step) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, 7); ctx.fill(); }
    }
    if (note.paper === 'grid') for (let x = step / 2; x < width; x += step) rule(x, 0, x, height);
  }

  ctx.fillStyle = ctx.strokeStyle = INKS[note.ink][note.tone];
  ctx.lineCap = ctx.lineJoin = 'round';
  const letter = (g) => {
    const seed = m.joined ? g.word * 7.3 : g.i * 1.7 + g.c.codePointAt(0);
    const amount = m.joined ? 0.7 : 1;
    // The hand wanders slowly along a line, and each stroke lands slightly off.
    const drift = Math.sin(g.x * 0.011 + g.line * 1.9) * 1.3;
    ctx.save();
    ctx.globalAlpha = ((note.ink === 'pencil' ? 0.78 : 0.9) + rand(seed + 5) * 0.1) * (g.done ? 0.5 : 1);
    ctx.translate(g.x + g.w / 2, baseline(g.line) + drift + rand(seed) * 1.2 * amount);
    if (g.italic) ctx.transform(1, 0, -0.24, 1, 0, 0);
    if (!m.joined) ctx.rotate(rand(seed + 1) * 0.045);
    const s = 1 + rand(seed + 2) * 0.035 * amount;
    ctx.scale(s, s);
    ctx.fillText(g.c, -g.w / 2, 0);
    if (g.bold) { ctx.lineWidth = m.size * 0.055; ctx.strokeText(g.c, -g.w / 2, 0); } // Pressed harder
    ctx.restore();
  };
  glyphs.filter(shown).forEach(letter);

  const stroke = (x1, x2, y, seed, weight = 1.6) => {
    ctx.lineWidth = weight;
    ctx.beginPath(); ctx.moveTo(x1, y + rand(seed));
    ctx.bezierCurveTo(x1 + (x2 - x1) * 0.3, y - 1.5 + rand(seed + 1), x1 + (x2 - x1) * 0.7, y + 1.5 + rand(seed + 2), x2, y + rand(seed + 3));
    ctx.stroke();
  };
  // Underlines and strikethroughs: one pen stroke for each unbroken run on a line.
  for (const [flag, lift] of [['under', 5], ['strike', -m.size * 0.24]]) {
    let run = null;
    const end = () => { if (run && shown(run)) { ctx.globalAlpha = run.done ? 0.5 : 0.85; stroke(run.x - 1, run.x2 + 1, baseline(run.line) + lift, run.x + run.line * 3); } run = null; };
    for (const g of glyphs) {
      if (run && (!g[flag] || g.line !== run.line || g.block !== run.block)) end();
      if (g[flag]) { run ??= { ...g }; run.x2 = g.x + g.w; }
    }
    end();
  }
  for (const k of marks.filter(shown)) {
    const y = baseline(k.line), s = m.size, seed = k.line * 5.1;
    ctx.globalAlpha = k.done ? 0.6 : 0.9;
    if (k.kind === 'bullet') { ctx.beginPath(); ctx.ellipse(k.x - s * 0.55, y - s * 0.24, s * 0.095, s * 0.08, rand(seed), 0, 7); ctx.fill(); }
    if (k.kind === 'number') {
      const text = `${k.n}.`;
      let x = k.x - s * 0.3 - ctx.measureText(text).width;
      [...text].forEach((c, i) => { const w = ctx.measureText(c).width; letter({ c, i, word: k.line, line: k.line, x, w, done: k.done }); x += w; });
    }
    if (k.kind === 'check') {
      const a = s * 0.52, x = k.x - s * 0.98, t = y - a * 0.92;
      stroke(x, x + a, t, seed, 1.4); stroke(x, x + a, t + a, seed + 4, 1.4);
      ctx.lineWidth = 1.4; rule(x + rand(seed) * 0.8, t - 1, x, t + a + 1); rule(x + a, t, x + a + rand(seed + 2) * 0.8, t + a);
      if (k.done) { ctx.globalAlpha = 1; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + a * 0.15, t + a * 0.45); ctx.lineTo(x + a * 0.45, t + a * 0.85); ctx.lineTo(x + a * 1.2, t - a * 0.25); ctx.stroke(); }
    }
  }
  // A one-line heading gets underlined by hand.
  const head = glyphs.filter((g) => g.line === 0), next = glyphs.find((g) => g.line > 0);
  if (from === 0 && head.length && next && next.block !== head[0].block && head[0].block.tagName !== 'LI' && !head.some((g) => g.under)) {
    ctx.globalAlpha = 0.85;
    stroke(head[0].x - 3, head.at(-1).x + head.at(-1).w + 6, baseline(0) + 7, 9);
  }
  ctx.globalAlpha = 1;
}

function toCanvas(width, height, scale, draw) {
  const c = h('canvas');
  const k = Math.min(scale, 16000 / height); // Browsers cap canvas height
  c.width = Math.round(width * k); c.height = Math.round(height * k);
  const ctx = c.getContext('2d');
  ctx.scale(k, k);
  draw(ctx);
  return c;
}
function save(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export const titleOf = (n) => n.body.trim().split('\n')[0].slice(0, 60) || 'Empty note';
/** A note as a pinned card: its own words, in its own hand. */
export function noteCard(n, more) {
  const f = fontOf(n.font), text = n.body.trim();
  return pinCard({ label: titleOf(n), text: text.slice(0, 400) || 'Empty note', style: `color:${text ? (INKS[n.ink] || INKS.black).night : 'var(--muted)'};font-size:${f.size * 0.7}px;font-family:"${f.family}"`, ...more });
}
const fileName = (n) => titleOf(n).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'note';

let jspdf;
const loadPdf = () => (jspdf ??= new Promise((ok, no) => {
  document.head.append(h('script', { src: '/vendor/jspdf/jspdf.umd.min.js', onload: () => ok(window.jspdf.jsPDF), onerror: () => { jspdf = null; no(new Error('The PDF tool did not load.')); } }));
}));

export function notes(root) {
  const sorted = () => [...store.data.notes].sort((a, b) => b.updatedAt - a.updatedAt);
  document.execCommand('defaultParagraphSeparator', false, 'div');
  document.execCommand('styleWithCSS', false, false);
  let styleOpen = false;
  let id = sessionStorage.getItem('nook:note'), note = null, dirty = null, view = null;
  let query = '';
  const list = h('div', { class: 'note-list' });
  const editor = h('div', { class: 'min-w-0' });
  const empty = h('p', { class: 'text-sm text-muted px-3.5 py-3' });

  /** The search box, which shows how many notes match. */
  const search = h('input', {
    class: 'field max-w-xs', type: 'search', value: query, placeholder: 'Search notes',
    'aria-label': 'Search notes', oninput: (e) => { query = e.target.value; drawList(); },
  });
  const count = h('span', { class: 'text-sm text-muted tabular-nums' });

  const flush = () => { if (!dirty) return; clearTimeout(dirty.timer); const d = dirty; dirty = null; if (store.find('notes', d.id)) update('notes', d.id, d.patch); };
  const change = (patch, wait = 0) => {
    Object.assign(note, patch);
    if (dirty) clearTimeout(dirty.timer);
    dirty = { id: note.id, patch: { ...dirty?.patch, ...patch, updatedAt: Date.now() } };
    dirty.timer = setTimeout(flush, wait);
    view?.layout();
  };
  const create = () => {
    flush();
    id = add('notes', { body: '', html: '', font: 'student', ink: 'black', paper: 'ruled', tone: 'night', size: 'medium', updatedAt: Date.now() });
    open(id, true);
  };

  /** The notes that match the search, or all of them when there is no search. */
  const matching = () => {
    const all = sorted();
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((n) => `${titleOf(n)} ${n.body || ''}`.toLowerCase().includes(q));
  };

  function drawList() {
    const found = matching();
    count.textContent = query.trim() ? `${found.length} of ${store.data.notes.length}` : '';
    if (!found.length) {
      empty.textContent = store.data.notes.length ? 'No note matches that search.' : 'No notes yet.';
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...found.map((n) => {
      const show = () => { flush(); open(n.id); };
      return noteCard(n, { current: n.id === id, open: show,
        oncontextmenu: (e) => openMenu(e, [{ title: titleOf(n) }, { label: 'Open', ico: 'pen', run: show }, { label: 'Duplicate', ico: 'copy', run: () => copyNote(n.id) }, { label: 'New note', ico: 'plus', run: create }, 'line',
          { label: 'Delete', ico: 'trash', danger: true, run: () => deleteNote(n.id) }], titleOf(n)) });
    }));
  }

  async function deleteNote(gone) {
    flush();
    const it = store.find('notes', gone);
    if (!it || (store.prefs.settings.confirmDelete && !(await ask('Delete this note?', `"${titleOf(it)}" will be gone for good.`, 'Delete note')))) return;
    if (note?.id !== gone) { remove('notes', gone); return; }
    if (dirty) { clearTimeout(dirty.timer); dirty = null; }
    note = null; id = sorted().find((n) => n.id !== gone)?.id || null;
    remove('notes', gone);
    open(id);
  }
  function copyNote(from) {
    flush();
    const { id: _, createdAt, ...rest } = store.find('notes', from);
    open(add('notes', { ...rest, updatedAt: Date.now() }));
  }

  function open(next, focus) {
    view?.stop(); view = null;
    id = next; note = store.find('notes', id) ? { ...store.find('notes', id) } : null;
    if (id) sessionStorage.setItem('nook:note', id);
    drawList();
    if (!note) {
      editor.replaceChildren(store.data.notes.length ? '' : h('div', { class: 'card max-w-lg grid gap-4 justify-items-start' }, h('h2', { class: 'text-xl font-semibold' }, 'Write your first note'),
        h('p', { class: 'text-soft' }, 'Type as usual and it comes out in handwriting. Save any page as a PNG or a PDF.'), button('New note', create, { kind: 'btn-solid', ico: 'plus' })));
      return;
    }
    const canvas = h('canvas');
    const area = h('div', { class: 'paper-text', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note', spellcheck: 'false' });
    area.append(sanitise(note.html ?? fromText(note.body)));
    const edited = () => change({ html: sanitise(area.innerHTML, true), body: area.innerText.replace(/\n{3,}/g, '\n\n') }, 600);
    const currentItem = () => { const n = getSelection().anchorNode; const li = (n?.nodeType === 1 ? n : n?.parentElement)?.closest('li'); return li && area.contains(li) ? li : null; };
    const isCheck = (li) => li?.parentElement.dataset.list === 'check';
    const toggleDone = (li) => { if (li.dataset.done) delete li.dataset.done; else li.dataset.done = '1'; edited(); };
    area.addEventListener('input', () => {
      // Pressing Enter on a ticked item copies its tick to the new empty one.
      const li = currentItem();
      if (li?.dataset.done && !li.textContent.trim()) delete li.dataset.done;
      if (area.innerHTML === '<br>') area.replaceChildren();
      edited();
    });
    typeSounds(area, () => store.prefs.notes);
    area.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    area.addEventListener('drop', (e) => e.preventDefault());
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && currentItem()) { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); keepListKind(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && isCheck(currentItem())) { e.preventDefault(); toggleDone(currentItem()); }
    });
    area.addEventListener('pointerdown', (e) => {
      const hit = [...area.querySelectorAll('ul[data-list="check"] > li')].find((li) => { const r = li.getBoundingClientRect(); return e.clientX < r.left && e.clientX > r.left - m.size * 1.4 && e.clientY > r.top && e.clientY < r.top + m.line; });
      if (hit) { e.preventDefault(); toggleDone(hit); }
    });
    /** A list indented inside a checklist is a checklist too. */
    const keepListKind = () => { area.querySelectorAll('ul[data-list="check"] ul').forEach((u) => { u.dataset.list = 'check'; }); edited(); };

    const tools = {};
    const listKind = () => { const li = currentItem(); return !li ? null : li.parentElement.tagName === 'OL' ? 'number' : isCheck(li) ? 'check' : 'bullet'; };
    const setList = (kind) => {
      const now = listKind();
      if (kind === now) { document.execCommand(kind === 'number' ? 'insertOrderedList' : 'insertUnorderedList'); return; }
      if (kind === 'number') { if (now) currentItem().parentElement.removeAttribute('data-list'); document.execCommand('insertOrderedList'); return; }
      if (now !== 'bullet' && now !== 'check') document.execCommand('insertUnorderedList');
      const list = currentItem()?.parentElement;
      if (list) { if (kind === 'check') list.dataset.list = 'check'; else { delete list.dataset.list; [...list.children].forEach((li) => delete li.dataset.done); } }
      edited();
    };
    const run = (fn) => () => { if (document.activeElement !== area) area.focus(); fn(); showState(); };
    const tool = (key, label, content, fn) => (tools[key] = h('button', { type: 'button', class: 'tool', 'aria-label': label, title: label, 'aria-pressed': 'false', onmousedown: (e) => e.preventDefault(), onclick: run(fn) }, content));
    const command = (name) => () => document.execCommand(name);
    const showState = () => {
      const inside = area.contains(getSelection().anchorNode), kind = inside ? listKind() : null;
      for (const c of ['bold', 'italic', 'underline', 'strikeThrough']) tools[c].setAttribute('aria-pressed', String(inside && document.queryCommandState(c)));
      for (const k of ['bullet', 'number', 'check']) tools[k].setAttribute('aria-pressed', String(kind === k));
    };
    document.addEventListener('selectionchange', showState);
    const divider = () => h('span', { class: 'w-px self-stretch my-1.5 bg-white/15' });
    const paper = h('div', { class: 'paper max-w-[52rem] focus-within:ring-2 ring-white/60' }, canvas, area);
    let m, ink = { glyphs: [], marks: [], lines: 1 }, height = 0, width = 0;

    const layout = () => {
      width = paper.clientWidth;
      if (!width) return;
      m = metrics(note, width);
      area.style.cssText = `font:${m.css};line-height:${m.line}px;padding:${m.padY}px ${m.padRight}px ${m.padY}px ${m.padX}px;min-height:${Math.round(width * (width < 520 ? 1.1 : 1))}px;caret-color:${INKS[note.ink][note.tone]}`;
      height = area.offsetHeight;
      paper.style.height = `${height}px`;
      ink = readInk(area, m);
      const dpr = Math.min(Math.max(devicePixelRatio, 1), 16000 / height);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      paint(ctx, note, m, ink, { width, height });
    };
    const fontReady = () => document.fonts.load(`20px "${fontOf(note.font).family}"`).then(layout);

    const png = () => toCanvas(width, height, 3, (ctx) => paint(ctx, note, m, ink, { width, height }))
      .toBlob((b) => (b ? save(b, `${fileName(note)}.png`) : toast('This note is too long for one PNG. Save it as a PDF instead.')), 'image/png');
    const pdf = async () => {
      try {
        const JsPDF = await loadPdf();
        const doc = new JsPDF({ unit: 'mm', format: 'a4' });
        const pageH = Math.round((width * 297) / 210), perPage = Math.floor((pageH - m.padY * 2) / m.line);
        const pages = Math.max(1, Math.ceil(ink.lines / perPage));
        for (let p = 0; p < pages; p++) {
          if (p) doc.addPage();
          const c = toCanvas(width, pageH, 2.5, (ctx) => paint(ctx, note, m, ink, { width, height: pageH, from: p * perPage, to: (p + 1) * perPage }));
          doc.addImage(c.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 210, 297);
        }
        doc.setProperties({ title: titleOf(note) });
        save(doc.output('blob'), `${fileName(note)}.pdf`);
      } catch (e) { toast(`Could not make the PDF. ${e.message}`); }
    };
    const del = () => deleteNote(note.id);

    const sound = store.prefs.notes;
    const volume = h('input', { type: 'range', min: 0, max: 100, step: 5, value: sound.keyVolume, onchange: (e) => { setPrefs('notes', { keyVolume: Number(e.target.value) }); previewKeys(store.prefs.notes.keySound, store.prefs.notes.keyVolume); } });
    const pageStyle = h('div', { class: 'grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 border-t border-line', hidden: !styleOpen },
      labelled('Handwriting', select(FONTS.map((f) => [f.id, f.name]), note.font, (v) => { change({ font: v }); fontReady(); })),
      labelled('Ink', select(Object.entries(INKS).map(([k, v]) => [k, v.name]), note.ink, (v) => change({ ink: v }))),
      labelled('Lines', select([['ruled', 'Ruled'], ['grid', 'Grid'], ['dots', 'Dots'], ['blank', 'Blank']], note.paper, (v) => change({ paper: v }))),
      labelled('Size', select([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']], note.size, (v) => change({ size: v }))),
      labelled('Keyboard sound', select([['off', 'Off'], ...Object.entries(KEY_SOUNDS).map(([k, v]) => [k, v.name])], sound.keySound, (v) => { setPrefs('notes', { keySound: v }); previewKeys(v, store.prefs.notes.keyVolume); })),
      labelled('Sound volume', volume),
      h('div', { class: 'col-span-full flex flex-wrap items-center justify-between gap-3' }, segmented([['night', 'Dark paper'], ['paper', 'Light paper']], note.tone, (v) => change({ tone: v }), 'Paper colour'),
        h('div', { class: 'flex gap-2' }, button('Save as PNG', png, { ico: 'down' }), button('Save as PDF', pdf, { ico: 'down' }))));
    editor.replaceChildren(h('div', { class: 'grid gap-4' },
      h('div', { class: 'card !p-2 max-w-[52rem] grid gap-2 sticky top-2 z-10' },
        h('div', { class: 'flex flex-wrap items-center gap-1', role: 'toolbar', 'aria-label': 'Formatting' },
          tool('bold', 'Bold (Ctrl+B)', h('b', {}, 'B'), command('bold')), tool('italic', 'Italic (Ctrl+I)', h('i', { class: 'font-serif' }, 'I'), command('italic')),
          tool('underline', 'Underline (Ctrl+U)', h('u', {}, 'U'), command('underline')), tool('strikeThrough', 'Strikethrough', h('s', {}, 'S'), command('strikeThrough')), divider(),
          tool('bullet', 'Bullet list', icon('bullets'), () => setList('bullet')), tool('number', 'Numbered list', icon('numbers'), () => setList('number')), tool('check', 'Checklist (Ctrl+Enter ticks an item)', icon('checks'), () => setList('check')), divider(),
          tool('undo', 'Undo (Ctrl+Z)', icon('undo'), command('undo')), tool('redo', 'Redo (Ctrl+Y)', icon('redo'), command('redo')), h('span', { class: 'grow' }),
          h('button', { type: 'button', class: 'tool', 'aria-label': 'Note settings', title: 'Note settings', 'aria-expanded': String(styleOpen), onclick() { styleOpen = !styleOpen; this.setAttribute('aria-expanded', String(styleOpen)); pageStyle.hidden = !styleOpen; } }, icon('gear')),
          h('button', { type: 'button', class: 'tool', 'aria-label': 'Delete note', title: 'Delete note', onclick: del }, icon('trash'))), pageStyle),
      paper));
    const observer = new ResizeObserver(() => { if (paper.clientWidth !== width) layout(); });
    observer.observe(paper);
    view = { layout, area, stop: () => { observer.disconnect(); document.removeEventListener('selectionchange', showState); } };
    layout(); fontReady();
    if (focus) area.focus();
  }

  root.replaceChildren(h('div', { class: 'max-w-[84rem] mx-auto px-5 lg:px-7 py-8 grid gap-6' },
    h('div', { class: 'flex flex-wrap items-center justify-between gap-4' }, h('h1', { class: 'text-3xl font-semibold' }, 'Notes'),
      h('div', { class: 'flex items-center gap-3' }, count, search, button('New note', create, { kind: 'btn-solid', ico: 'plus' }))),
    h('div', { class: 'grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] items-start' }, list, editor)));
  open(store.find('notes', id) ? id : sorted()[0]?.id || null);

  const off = store.on((name) => {
    if (name !== 'notes') return;
    const saved = id && store.find('notes', id);
    if (!note && (saved || store.data.notes.length)) { open(saved ? id : sorted()[0].id, !!saved); return; }
    if (note && !saved) { open(sorted()[0]?.id || null); return; }
    // Take in edits from another device, unless this one has unsaved typing.
    if (note && !dirty && saved.updatedAt > note.updatedAt && saved.body !== note.body) { Object.assign(note, saved); view.area.replaceChildren(sanitise(note.html ?? fromText(note.body))); view.layout(); }
    drawList();
  });
  addEventListener('pagehide', flush);
  return () => { flush(); off(); view?.stop(); removeEventListener('pagehide', flush); };
}
