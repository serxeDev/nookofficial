import { store, setMany, setPrefs } from '../store.js';
import { h, icon, button, iconButton, ask } from '../ui.js';
import { openMenu, keepsOwnMenu } from '../menu.js';
import { SHAPES, MIN_SIZE, ALIGN, VALIGN, alignOf, outline, route, wireOf, linePath, headPath, boundsOf, readBoard, inBox } from '../board-math.js';
import { boardPanel, nameOf } from './board-panel.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };
const COLOURS = [['plain', 'Plain'], ['white', 'White'], ['grey', 'Grey'], ['amber', 'Amber'], ['red', 'Red'], ['green', 'Green'], ['blue', 'Blue']];
const PLACES = [...ALIGN.map((v) => ['align', v, `Text ${v === 'center' ? 'in the centre' : `on the ${v}`}`]), ...VALIGN.map((v) => ['valign', v, `Text ${v === 'middle' ? 'in the middle' : `at the ${v}`}`])];
const GRID = 8, SIZE = 16; // Sizes go in double steps, so middles line up too
const snap = (v) => Math.round(v / GRID) * GRID;
const sized = (v) => Math.round(v / SIZE) * SIZE;
const clampZoom = (z) => Math.min(2.5, Math.max(0.2, z));
const views = new Map(); // Where you were looking on each board, kept while the app is open
let tool = matchMedia('(pointer: coarse)').matches ? 'hand' : 'select'; // What dragging the empty board does

export function whiteboard(root) {
  const latest = () => [...store.data.boards].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0]?.id || 'main';
  let boardId = store.find('boards', store.prefs.whiteboard.board) ? store.prefs.whiteboard.board : latest();
  let view = views.get(boardId) || null, space = false;
  let doc = readBoard(store.find('boards', boardId));
  let kept = JSON.stringify(doc), saving = false;
  const past = [], future = [];
  const chosen = new Set();
  const shapes = new Map(), lines = new Map();
  let connecting = null; // null, or { from } while the arrow tool is on
  let editing = null, act = null;
  const fingers = new Map();

  const node = (id) => doc.nodes.find((n) => n.id === id);
  const arrow = (id) => doc.arrows.find((a) => a.id === id);

  // The board
  const wires = s('svg', { class: 'wb-wires', 'aria-hidden': 'true' }), draft = s('path', { class: 'wb-draft' });
  wires.append(draft);
  const world = h('div', { class: 'wb-world' });
  world.append(wires);
  const hint = h('div', { class: 'wb-hint' }, h('p', { class: 'text-lg font-semibold' }, 'Start with a shape'), h('p', {}, 'Drag one onto the board, or click it. Then pull a dot from its edge to another shape to join them with an arrow.'));
  const band = h('div', { class: 'wb-band', hidden: true });
  const board = h('div', { class: 'wb-board', tabindex: '-1' }, world, hint, band);

  // Bars
  const palette = h('div', { class: 'wb-bar wb-shapes', role: 'toolbar', 'aria-label': 'Tools and shapes' });
  const tools = [['select', 'pointer', 'Select: drag a box around things (V)'], ['hand', 'hand', 'Move around the board (H, or hold Space)']].map(([k, ico, label]) => {
    const b = h('button', { type: 'button', class: 'tool wb-tool', title: label, 'aria-label': label, onclick: () => setTool(k) }, icon(ico));
    b.dataset.tool = k; return b;
  });
  palette.append(...tools, h('i', { class: 'wb-split' }));
  for (const [type, d] of Object.entries(SHAPES)) {
    const w = 26, hgt = { diamond: 20, circle: 22, note: 22, box: 18, pill: 14, slant: 16 }[type];
    const pic = s('svg', { viewBox: `0 0 ${type === 'circle' || type === 'note' ? 22 : w} ${hgt || 22}`, 'aria-hidden': 'true' });
    if (type === 'text') { pic.setAttribute('viewBox', '0 0 24 24'); pic.append(s('path', { d: 'M5 7V5h14v2M12 5v14M9 19h6' })); }
    else pic.append(s('path', { d: outline(type, type === 'circle' || type === 'note' ? 22 : w, hgt, 1) }));
    const b = h('button', { type: 'button', class: 'tool', title: d.name, 'aria-label': `Add: ${d.name}` }, pic);
    let dragged = false;
    b.addEventListener('pointerdown', (e) => { dragged = false; if (e.button === 0) dragNew(e, type, () => { dragged = true; }); });
    b.addEventListener('click', () => { if (!dragged) addShape(type); });
    palette.append(b);
  }
  const arrowTool = h('button', { type: 'button', class: 'tool', title: 'Arrow: click one shape, then another', 'aria-label': 'Arrow tool', 'aria-pressed': 'false', onclick: () => setConnecting(connecting ? null : { from: null }) }, icon('arrow'));
  palette.append(h('i', { class: 'wb-split' }), arrowTool);

  const undoB = iconButton('undo', 'Undo', () => step(past, future)), redoB = iconButton('redo', 'Redo', () => step(future, past));
  const percent = h('button', { type: 'button', class: 'btn btn-quiet !px-2 tabular-nums', title: 'Back to 100%', onclick: () => zoomTo(1) });
  const toneB = h('button', { type: 'button', class: 'btn btn-quiet', onclick: swapTone });
  const viewBar = h('div', { class: 'wb-bar wb-view', role: 'toolbar', 'aria-label': 'View' }, undoB, redoB, h('i', { class: 'wb-split' }),
    iconButton('minus', 'Zoom out', () => zoomTo(view.z / 1.25)), percent, iconButton('plus', 'Zoom in', () => zoomTo(view.z * 1.25)), iconButton('fit', 'Show everything', fit), h('i', { class: 'wb-split' }), toneB,
    iconButton('trash', 'Clear the board', clearBoard));
  const pickBar = h('div', { class: 'wb-bar wb-pick', role: 'toolbar', 'aria-label': 'Selected' });
  const panel = boardPanel({ current: () => boardId, open: openBoard, settle: () => stopEditing(), onclose: () => { showBoards(false); nameB.focus(); } });
  const nameText = h('span', { class: 'truncate' });
  const nameB = h('button', { type: 'button', class: 'btn btn-quiet', title: 'Open another whiteboard', 'aria-expanded': 'false', onclick: () => showBoards(!panel.shown) }, icon('layers'), nameText, icon('down2'));
  const exportB = h('button', { type: 'button', class: 'btn btn-quiet', title: 'Save this whiteboard as a PNG or a PDF', 'aria-label': 'Export this whiteboard', 'aria-haspopup': 'menu', onclick(e) {
    const r = this.getBoundingClientRect();
    openMenu({ preventDefault() { e.preventDefault(); }, clientX: r.left, clientY: r.bottom + 8 }, panel.exports(boardId), 'Export');
  } }, icon('down'), h('span', { class: 'wb-word' }, 'Export'));
  const boardBar = h('div', { class: 'wb-bar wb-boards', role: 'toolbar', 'aria-label': 'Whiteboards' }, nameB, iconButton('plus', 'New whiteboard', panel.create), exportB);
  const say = h('p', { class: 'wb-say', role: 'status' });
  const area = h('div', { class: 'wb' }, h('h1', { class: 'sr-only' }, 'Whiteboard'), board, boardBar, palette, pickBar, viewBar, say, panel.el);
  root.replaceChildren(area);

  // Saving and undo
  function commit() {
    const now = JSON.stringify(doc);
    if (now !== kept) {
      past.push(kept); if (past.length > 100) past.shift();
      future.length = 0; kept = now; save();
    }
    paint();
  }
  function save() { saving = true; setMany('boards', [[boardId, { ...JSON.parse(kept), updatedAt: Date.now() }]]); saving = false; panel.draw(); }

  // More than one board
  function showBoards(on) { panel.show(on); area.classList.toggle('side', on); nameB.setAttribute('aria-expanded', String(on)); }
  function openBoard(id) {
    if (id === boardId) return;
    stopEditing();
    views.set(boardId, view);
    boardId = id; view = views.get(id) || null; connecting = null;
    setPrefs('whiteboard', { board: id });
    takeIn();
    if (view) look(); else fit();
  }
  /** Reads the open board from what is saved, and starts its history again. */
  function takeIn() { doc = readBoard(store.find('boards', boardId)); kept = JSON.stringify(doc); past.length = future.length = 0; chosen.clear(); paint(); panel.draw(); }
  function setTool(k) { tool = k; connecting = null; paint(); }
  /** Marks what the selection box touches, without redrawing the board. */
  function pickInside(a, b) {
    const box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
    chosen.clear(); [...act.base, ...inBox(doc, box)].forEach((id) => chosen.add(id));
    shapes.forEach((v, id) => v.el.classList.toggle('chosen', chosen.has(id))); lines.forEach((v, id) => v.g.classList.toggle('chosen', chosen.has(id)));
  }
  function step(from, to) {
    stopEditing();
    if (!from.length) return;
    to.push(kept); kept = from.pop(); doc = JSON.parse(kept); chosen.clear(); save(); paint();
  }

  // Looking around
  const toWorld = (e) => { const r = board.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.z, y: (e.clientY - r.top - view.y) / view.z }; };
  function look() {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
    percent.textContent = `${Math.round(view.z * 100)}%`;
  }
  function zoomTo(z, cx = board.clientWidth / 2, cy = board.clientHeight / 2) {
    z = clampZoom(z);
    view.x = cx - ((cx - view.x) / view.z) * z; view.y = cy - ((cy - view.y) / view.z) * z; view.z = z; look();
  }
  function fit() {
    const b = boundsOf(doc.nodes), wide = board.clientWidth, H = board.clientHeight, W = wide - (panel.shown && panel.el.offsetWidth < wide ? panel.el.offsetWidth : 0);
    if (!b) view = { x: W / 2, y: H / 2, z: 1 };
    else {
      const z = Math.min(1, clampZoom(Math.min((W - (W < 700 ? 40 : 200)) / b.w, (H - (W < 700 ? 260 : 180)) / b.h)));
      view = { z, x: W / 2 - (b.x + b.w / 2) * z, y: H / 2 - (b.y + b.h / 2) * z };
    }
    look();
  }

  // Drawing
  function makeShape(n) {
    const pic = s('svg', { 'aria-hidden': 'true' }), path = s('path'); pic.append(path);
    const text = h('div', { class: 'wb-text' });
    const el = h('div', { class: 'wb-node', tabindex: '0', role: 'group' }, pic, text,
      ['top', 'right', 'bottom', 'left'].map((side) => h('span', { class: `wb-dot ${side}`, title: 'Pull to another shape to join them' })), h('span', { class: 'wb-size', title: 'Resize' }));
    el.dataset.node = n.id;
    text.addEventListener('input', () => { node(n.id).text = text.innerText.replace(/\n$/, ''); grow(node(n.id)); });
    text.addEventListener('blur', () => { if (editing === n.id) stopEditing(); });
    world.append(el);
    const made = { el, pic, path, text };
    shapes.set(n.id, made);
    return made;
  }
  /** A shape gets taller when its text needs the room. */
  function grow(n) {
    const { text } = shapes.get(n.id), need = Math.ceil(text.scrollHeight / ({ diamond: 0.5, circle: 0.68 }[n.type] || 1));
    if (text.scrollHeight > text.clientHeight + 1) n.h = Math.ceil(Math.max(n.h, need) / SIZE) * SIZE;
    paintShape(n); paintLines();
  }
  function paintShape(n) {
    const { el, pic, path, text } = shapes.get(n.id) || makeShape(n);
    Object.assign(el.style, { left: `${n.x}px`, top: `${n.y}px`, width: `${n.w}px`, height: `${n.h}px` });
    el.dataset.type = n.type; el.dataset.color = n.color; Object.assign(el.dataset, alignOf(n));
    el.setAttribute('aria-label', `${SHAPES[n.type].name}${n.text ? `: ${n.text}` : ''}`);
    el.classList.toggle('chosen', chosen.has(n.id));
    el.classList.toggle('from', connecting?.from === n.id);
    pic.setAttribute('viewBox', `0 0 ${n.w} ${n.h}`);
    path.setAttribute('d', outline(n.type, n.w, n.h));
    if (editing !== n.id && text.innerText !== n.text) text.textContent = n.text;
    text.dataset.empty = n.type === 'text' && !n.text && editing !== n.id ? 'Text' : '';
  }
  function paintLines() {
    const live = new Set(doc.arrows.map((a) => a.id)), by = new Map(doc.nodes.map((n) => [n.id, n]));
    for (const [id, l] of lines) if (!live.has(id)) { l.g.remove(); l.label.remove(); lines.delete(id); }
    for (const a of doc.arrows) {
      let l = lines.get(a.id);
      if (!l) {
        const g = s('g'), hit = s('path', { class: 'wb-hit' }), line = s('path', { class: 'wb-line' }), head = s('path', { class: 'wb-head' });
        g.dataset.arrow = a.id; g.append(hit, line, head); wires.append(g);
        const label = h('div', { class: 'wb-label' }); label.dataset.arrow = a.id;
        label.addEventListener('input', () => { arrow(a.id).text = label.innerText.replace(/\n/g, ' ').trim(); });
        label.addEventListener('blur', () => { if (editing === a.id) stopEditing(); });
        world.append(label);
        lines.set(a.id, l = { g, hit, line, head, label });
      }
      const { points, label, drawn } = wireOf(a, doc.arrows, by);
      l.line.setAttribute('d', linePath(drawn)); l.hit.setAttribute('d', linePath(points)); l.head.setAttribute('d', headPath(points));
      l.g.classList.toggle('chosen', chosen.has(a.id));
      l.label.style.left = `${label[0]}px`; l.label.style.top = `${label[1]}px`;
      if (editing !== a.id) l.label.textContent = a.text;
      l.label.hidden = !a.text && editing !== a.id;
    }
  }
  function paint() {
    const live = new Set(doc.nodes.map((n) => n.id));
    for (const [id, v] of shapes) if (!live.has(id)) { v.el.remove(); shapes.delete(id); }
    for (const id of [...chosen]) if (!node(id) && !arrow(id)) chosen.delete(id);
    doc.nodes.forEach(paintShape);
    // Later shapes lie on top. The page only has to follow when that order changed.
    const els = doc.nodes.map((n) => shapes.get(n.id).el), there = [...world.children].filter((c) => c.dataset.node);
    if (els.some((el, i) => el !== there[i])) world.append(...els);
    paintLines(); paintBars();
  }
  function paintBars() {
    const light = store.prefs.whiteboard.tone === 'light';
    area.dataset.tone = light ? 'light' : 'dark';
    toneB.textContent = light ? 'Dark board' : 'Light board';
    undoB.disabled = !past.length; redoB.disabled = !future.length;
    hint.hidden = doc.nodes.length > 0;
    nameText.textContent = nameOf(store.find('boards', boardId));
    tools.forEach((b) => b.setAttribute('aria-pressed', String(!connecting && b.dataset.tool === tool)));
    board.classList.toggle('hand', tool === 'hand' || space);
    arrowTool.setAttribute('aria-pressed', String(Boolean(connecting)));
    area.classList.toggle('joining', Boolean(connecting));
    say.textContent = connecting ? (connecting.from ? 'Now click the shape the arrow should point to' : 'Click the shape the arrow starts from') : '';
    const nodes = doc.nodes.filter((n) => chosen.has(n.id)), one = chosen.size === 1 ? [...chosen][0] : null;
    pickBar.hidden = !chosen.size || Boolean(connecting) || act?.kind === 'band';
    pickBar.replaceChildren(...[
      ...(nodes.length ? COLOURS.map(([c, name]) => h('button', { type: 'button', class: 'swatch', 'data-color': c, title: name, 'aria-label': `Colour: ${name}`, 'aria-pressed': String(nodes.every((n) => n.color === c)), onclick() { nodes.forEach((n) => { n.color = c; }); commit(); } })) : []),
      ...(nodes.length ? PLACES.map(([k, v, label], i) => [i % 3 === 0 && h('i', { class: 'wb-split' }), h('button', { type: 'button', class: 'tool', title: label, 'aria-label': label, 'aria-pressed': String(nodes.every((n) => alignOf(n)[k] === v)), onclick: () => setAlign(k, v) }, icon(`align-${v}`))]).flat() : []),
      nodes.length > 0 && h('i', { class: 'wb-split' }),
      one && iconButton('edit', node(one) ? 'Edit text' : 'Add a label', () => edit(one)),
      nodes.length > 0 && iconButton('copy', 'Duplicate', duplicate),
      iconButton('trash', 'Delete', removeChosen)].filter(Boolean));
  }

  // Changing things
  function addShape(type, at) {
    stopEditing();
    const d = SHAPES[type], r = board.getBoundingClientRect(), p = at || toWorld({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    const n = { id: crypto.randomUUID(), type, x: snap(p.x - d.w / 2), y: snap(p.y - d.h / 2), w: d.w, h: d.h, text: '', color: type === 'note' ? 'amber' : 'plain' };
    while (!at && doc.nodes.some((o) => Math.abs(o.x - n.x) < 12 && Math.abs(o.y - n.y) < 12)) { n.x += 24; n.y += 24; }
    doc.nodes.push(n); choose(n.id); setConnecting(null); commit(); edit(n.id);
  }
  function join(from, to) {
    if (!from || !to || from === to || doc.arrows.some((a) => a.from === from && a.to === to)) return;
    const a = { id: crypto.randomUUID(), from, to, text: '' };
    doc.arrows.push(a); choose(a.id); commit();
  }
  function removeChosen() {
    doc.nodes = doc.nodes.filter((n) => !chosen.has(n.id));
    doc.arrows = doc.arrows.filter((a) => !chosen.has(a.id) && node(a.from) && node(a.to));
    chosen.clear(); commit(); board.focus();
  }
  function setAlign(k, v) { doc.nodes.forEach((n) => { if (chosen.has(n.id)) n[k] = v; }); commit(); }
  async function clearBoard() {
    if (!doc.nodes.length || !(await ask('Clear the whole board?', 'Every shape and arrow will be removed. You can still press Undo until you leave this page.', 'Clear board'))) return;
    doc = { nodes: [], arrows: [] }; chosen.clear(); commit();
  }
  function swapTone() { setPrefs('whiteboard', { tone: store.prefs.whiteboard.tone === 'light' ? 'dark' : 'light' }); }
  function chooseAll() { doc.nodes.forEach((n) => chosen.add(n.id)); paint(); }
  /** Moves the chosen shapes in front of the others, or behind them. */
  function restack(front) {
    const mine = doc.nodes.filter((n) => chosen.has(n.id)), rest = doc.nodes.filter((n) => !chosen.has(n.id));
    doc.nodes = front ? [...rest, ...mine] : [...mine, ...rest]; commit();
  }
  function duplicate() {
    const ids = new Map(), copies = doc.nodes.filter((n) => chosen.has(n.id)).map((n) => { const id = crypto.randomUUID(); ids.set(n.id, id); return { ...n, id, x: n.x + 24, y: n.y + 24 }; });
    if (!copies.length) return;
    doc.arrows.push(...doc.arrows.filter((a) => ids.has(a.from) && ids.has(a.to)).map((a) => ({ ...a, id: crypto.randomUUID(), from: ids.get(a.from), to: ids.get(a.to) })));
    doc.nodes.push(...copies); chosen.clear(); copies.forEach((n) => chosen.add(n.id)); commit();
  }
  function choose(id, more = false) {
    if (!more) chosen.clear();
    if (id) { if (more && chosen.has(id)) chosen.delete(id); else chosen.add(id); }
    paint();
  }
  function setConnecting(v) { connecting = v; paint(); }
  function edit(id) {
    stopEditing();
    editing = id; choose(id);
    const el = node(id) ? shapes.get(id).text : lines.get(id).label;
    el.contentEditable = 'plaintext-only'; el.focus();
    const range = document.createRange(); range.selectNodeContents(el);
    getSelection().removeAllRanges(); getSelection().addRange(range);
  }
  function stopEditing() {
    if (!editing) return;
    const id = editing, el = node(id) ? shapes.get(id)?.text : lines.get(id)?.label;
    editing = null;
    if (el) { el.contentEditable = 'false'; el.scrollTop = 0; if (document.activeElement === el) el.blur(); }
    commit();
  }

  /** Pulls a new shape out of the palette. */
  function dragNew(e, type, lifted) {
    const d = SHAPES[type], from = { x: e.clientX, y: e.clientY };
    let ghost = null;
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!ghost && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) > 6) {
        lifted();
        ghost = h('div', { class: 'wb-ghost' }); const pic = s('svg', { viewBox: `0 0 ${d.w} ${d.h}` }); pic.append(s('path', { d: outline(type === 'text' ? 'box' : type, d.w, d.h) })); ghost.append(pic);
        Object.assign(ghost.style, { width: `${d.w * view.z}px`, height: `${d.h * view.z}px` }); document.body.append(ghost);
      }
      if (ghost) ghost.style.transform = `translate(${ev.clientX - (d.w * view.z) / 2}px, ${ev.clientY - (d.h * view.z) / 2}px)`;
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      ghost?.remove();
      if (ghost && ev.type === 'pointerup' && board.contains(document.elementFromPoint(ev.clientX, ev.clientY))) addShape(type, toWorld(ev));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }

  // Pointer on the board
  const under = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node]')?.dataset.node || null;
  board.addEventListener('contextmenu', (e) => {
    if (keepsOwnMenu(e.target)) return;
    if (act) { e.preventDefault(); return; } // A long press while dragging
    stopEditing(); connecting = null;
    const id = e.target.closest('[data-node]')?.dataset.node, wire = e.target.closest('[data-arrow]')?.dataset.arrow, spot = toWorld(e);
    if ((id || wire) && !chosen.has(id || wire)) choose(id || wire); else if (!id && !wire) choose(null);
    const nodes = doc.nodes.filter((n) => chosen.has(n.id)), many = chosen.size > 1;
    if (id) openMenu(e, [
      { title: many ? `${chosen.size} selected` : SHAPES[node(id).type].name },
      { colours: COLOURS.map(([c, name]) => ({ name, value: c, color: c, on: nodes.every((n) => n.color === c) })), run: (c) => { nodes.forEach((n) => { n.color = c; }); commit(); } },
      ...['align', 'valign'].map((key) => ({ label: 'Text position', icons: PLACES.filter(([k]) => k === key).map(([k, v, label]) => ({ ico: `align-${v}`, label, on: nodes.every((n) => alignOf(n)[k] === v), run: () => setAlign(k, v) })) })),
      !many && { label: 'Edit text', ico: 'edit', hint: 'Enter', run: () => edit(id) },
      !many && { label: 'Draw an arrow from here', ico: 'arrow', run: () => setConnecting({ from: id }) },
      { label: 'Duplicate', ico: 'copy', hint: 'Ctrl+D', run: duplicate }, 'line',
      { label: 'Bring to front', ico: 'layers', run: () => restack(true) }, { label: 'Send to back', run: () => restack(false) }, 'line',
      { label: 'Delete', ico: 'trash', hint: 'Del', danger: true, run: removeChosen }], 'Shape');
    else if (wire) openMenu(e, [
      { title: many ? `${chosen.size} selected` : 'Arrow' },
      !many && { label: arrow(wire).text ? 'Edit label' : 'Add a label', ico: 'edit', run: () => edit(wire) },
      !many && { label: 'Point the other way', ico: 'turn', off: doc.arrows.some((a) => a.from === arrow(wire).to && a.to === arrow(wire).from), run: () => { const a = arrow(wire); [a.from, a.to] = [a.to, a.from]; commit(); } }, 'line',
      { label: 'Delete', ico: 'trash', hint: 'Del', danger: true, run: removeChosen }], 'Arrow');
    else openMenu(e, [
      { title: 'Add here' }, ...Object.entries(SHAPES).map(([type, d]) => ({ label: d.name, ico: 'plus', run: () => addShape(type, spot) })), 'line',
      { label: 'Undo', ico: 'undo', hint: 'Ctrl+Z', off: !past.length, run: () => step(past, future) }, { label: 'Redo', ico: 'redo', hint: 'Ctrl+Y', off: !future.length, run: () => step(future, past) }, 'line',
      { label: 'Select everything', ico: 'checks', hint: 'Ctrl+A', off: !doc.nodes.length, run: chooseAll }, { label: 'Show everything', ico: 'fit', run: fit },
      { label: store.prefs.whiteboard.tone === 'light' ? 'Dark board' : 'Light board', ico: 'board', run: swapTone }, 'line',
      ...panel.exports(boardId).slice(0, 2), 'line',
      { label: 'Clear the board', ico: 'trash', danger: true, off: !doc.nodes.length, run: clearBoard }], 'Board');
  });
  board.addEventListener('pointerdown', (e) => {
    if (e.button > 1) return; // The right button opens the menu
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      if (act?.undo) act.undo();
      const [a, b] = [...fingers.values()];
      act = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: view.z };
      return;
    }
    if (fingers.size > 2) return;
    const el = e.target, id = el.closest('[data-node]')?.dataset.node, wire = el.closest('[data-arrow]')?.dataset.arrow, at = toWorld(e);
    if (editing && (editing === id || editing === wire)) return; // Let the text field have it
    stopEditing();
    const start = { x: e.clientX, y: e.clientY };
    if (e.button === 1 || space) { e.preventDefault(); act = { kind: 'pan', start, x: view.x, y: view.y }; }
    else if (connecting) {
      if (id && connecting.from && connecting.from !== id) { const { from } = connecting; connecting = null; join(from, id); paint(); return; }
      if (id) { setConnecting({ from: id }); act = { kind: 'join', from: id, at, start }; }
      else act = { kind: 'pan', start, x: view.x, y: view.y };
    }
    else if (el.closest('.wb-dot')) act = { kind: 'join', from: id, at, start };
    else if (el.closest('.wb-size')) { const n = node(id), was = { ...n }; act = { kind: 'size', id, at, was, undo: () => { Object.assign(n, was); paint(); } }; }
    else if (id) {
      if (e.shiftKey) choose(id, true); else if (!chosen.has(id)) choose(id);
      const was = doc.nodes.filter((n) => chosen.has(n.id)).map((n) => ({ id: n.id, x: n.x, y: n.y }));
      act = { kind: 'move', at, was, undo: () => { was.forEach((w) => Object.assign(node(w.id), w)); paint(); } };
      shapes.get(id).el.focus({ preventScroll: true });
    }
    else if (wire) choose(wire, e.shiftKey);
    else {
      const was = [...chosen];
      if (tool === 'hand') act = { kind: 'pan', start, x: view.x, y: view.y, empty: !e.shiftKey };
      else act = { kind: 'band', start, at, base: e.shiftKey ? was : [], empty: !e.shiftKey, undo: () => { band.hidden = true; chosen.clear(); was.forEach((x) => chosen.add(x)); paint(); } };
      board.focus({ preventScroll: true });
    }
    if (act) { e.preventDefault(); board.setPointerCapture(e.pointerId); board.classList.toggle('panning', act.kind === 'pan'); }
  });
  board.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!act) return;
    if (act.kind === 'pinch') {
      if (fingers.size < 2) return;
      const [a, b] = [...fingers.values()], r = board.getBoundingClientRect();
      zoomTo(act.z * (Math.hypot(a.x - b.x, a.y - b.y) / act.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    const p = toWorld(e);
    if (act.kind === 'pan') { view.x = act.x + e.clientX - act.start.x; view.y = act.y + e.clientY - act.start.y; look(); }
    if (act.kind === 'band' && (act.pulled || Math.hypot(e.clientX - act.start.x, e.clientY - act.start.y) >= 4)) {
      const r = board.getBoundingClientRect(), from = act.start;
      if (!act.pulled) { act.pulled = true; band.hidden = false; pickBar.hidden = true; }
      Object.assign(band.style, { left: `${Math.min(from.x, e.clientX) - r.left}px`, top: `${Math.min(from.y, e.clientY) - r.top}px`, width: `${Math.abs(e.clientX - from.x)}px`, height: `${Math.abs(e.clientY - from.y)}px` });
      pickInside(act.at, p);
    }
    if (act.kind === 'move') {
      for (const w of act.was) { const n = node(w.id); n.x = snap(w.x + p.x - act.at.x); n.y = snap(w.y + p.y - act.at.y); paintShape(n); }
      paintLines();
    }
    if (act.kind === 'size') {
      const n = node(act.id);
      n.w = Math.max(MIN_SIZE, sized(act.was.w + p.x - act.at.x)); n.h = Math.max(MIN_SIZE, sized(act.was.h + p.y - act.at.y));
      paintShape(n); paintLines();
    }
    if (act.kind === 'join' && Math.hypot(e.clientX - act.start.x, e.clientY - act.start.y) > 5) {
      const id = under(e), to = id && id !== act.from ? node(id) : { type: 'box', x: p.x, y: p.y, w: 0, h: 0 }, { points } = route(node(act.from), to);
      draft.setAttribute('d', `${linePath(points)}${headPath(points)}`);
      shapes.forEach((v, k) => v.el.classList.toggle('target', k === id && id !== act.from));
      act.pulled = true;
    }
  });
  const release = (e) => {
    fingers.delete(e.pointerId);
    if (!act) return;
    const done = act; act = null;
    board.classList.remove('panning');
    if (e.type === 'pointercancel') { done.undo?.(); draft.setAttribute('d', ''); shapes.forEach((v) => v.el.classList.remove('target')); return; }
    if (done.kind === 'move' || done.kind === 'size') commit();
    if (done.kind === 'band') { band.hidden = true; if (done.pulled) paint(); else if (done.empty) choose(null); }
    if (done.kind === 'pan' && done.empty && Math.hypot(e.clientX - done.start.x, e.clientY - done.start.y) < 4) choose(null);
    if (done.kind === 'join') {
      draft.setAttribute('d', ''); shapes.forEach((v) => v.el.classList.remove('target'));
      if (done.pulled) { connecting = null; join(done.from, under(e)); paint(); }
    }
  };
  board.addEventListener('pointerup', release);
  board.addEventListener('pointercancel', release);
  board.addEventListener('dblclick', (e) => { const id = e.target.closest('[data-node]')?.dataset.node || e.target.closest('[data-arrow]')?.dataset.arrow; if (id && id !== editing && !connecting) edit(id); });
  board.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = board.getBoundingClientRect(), k = e.deltaMode ? 24 : 1;
    if (e.ctrlKey || e.metaKey) zoomTo(view.z * Math.exp(-e.deltaY * k * 0.004), e.clientX - r.left, e.clientY - r.top);
    else { view.x -= (e.shiftKey ? e.deltaY : e.deltaX) * k; view.y -= (e.shiftKey ? 0 : e.deltaY) * k; look(); }
  }, { passive: false });

  const onKey = (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (editing) { if (e.key === 'Escape' || (e.key === 'Enter' && arrow(editing))) { e.preventDefault(); const id = editing; stopEditing(); shapes.get(id)?.el.focus(); } return; }
    if (e.target.matches('input, select, textarea')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), focused = e.target.closest?.('[data-node]')?.dataset.node;
    const run = (fn) => { e.preventDefault(); fn(); };
    if (mod && k === 'z') run(() => (e.shiftKey ? step(future, past) : step(past, future)));
    else if (mod && k === 'y') run(() => step(future, past));
    else if (mod && k === 'd') run(duplicate);
    else if (mod && k === 'a') run(chooseAll);
    else if (mod) return;
    else if (k === 'delete' || k === 'backspace') { if (chosen.size) run(removeChosen); }
    else if (k === 'escape' && act?.kind === 'band') run(() => { const { undo } = act; act = null; undo(); });
    else if (k === 'escape' && panel.shown && !chosen.size && !connecting) run(() => { showBoards(false); nameB.focus(); });
    else if (k === 'v' || k === 'h') run(() => setTool(k === 'v' ? 'select' : 'hand'));
    else if (k === ' ' && !focused && !e.target.closest?.('button, a')) run(() => { if (!space) { space = true; paintBars(); } });
    else if (k === 'escape') run(() => { connecting = null; choose(null); });
    else if (focused && (k === 'enter' || k === ' ')) run(() => {
      if (!connecting) { edit(focused); return; }
      const { from } = connecting;
      if (from && from !== focused) { connecting = null; join(from, focused); } else setConnecting({ from: focused });
    });
    else if (k.startsWith('arrow')) {
      if (focused && !chosen.has(focused)) choose(focused);
      const by = e.shiftKey ? GRID * 5 : GRID, dx = { arrowleft: -by, arrowright: by }[k] || 0, dy = { arrowup: -by, arrowdown: by }[k] || 0, moved = doc.nodes.filter((n) => chosen.has(n.id));
      if (moved.length) run(() => { moved.forEach((n) => { n.x += dx; n.y += dy; }); commit(); });
    }
  };
  const letGo = (e) => { if (space && (e.type === 'blur' || e.key === ' ')) { space = false; paintBars(); } };
  addEventListener('keydown', onKey); addEventListener('keyup', letGo); addEventListener('blur', letGo);

  if (view) look(); else fit();
  paint();
  const off = store.on((name) => {
    if (name === 'prefs') paintBars();
    if (name === 'boards' && !saving && !act && !editing) {
      if (!store.find('boards', boardId) && store.data.boards.length) { openBoard(latest()); return; } // Deleted, or replaced by a backup
      const now = JSON.stringify(readBoard(store.find('boards', boardId)));
      if (now === kept) { paintBars(); panel.draw(); } else takeIn(); // A new name does not cost you your undo steps
    }
  });
  return () => { stopEditing(); views.set(boardId, view); off(); removeEventListener('keydown', onKey); removeEventListener('keyup', letGo); removeEventListener('blur', letGo); };
}
