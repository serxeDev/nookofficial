import { h, toast } from '../ui.js';
import { store } from '../store.js';
import { alignOf, outline, wireOf, linePath, headPath, pageFor } from '../board-math.js';
import { download, fileNameOf, loadPdf } from '../download.js';

const NS = 'http://www.w3.org/2000/svg';
const PAD = 32;

/** The lines of text in an element, where the browser put them. */
function linesOf(el, origin) {
  const lines = [], range = document.createRange(), text = el.firstChild;
  if (!text) return lines;
  let at = 0;
  for (const c of text.data) {
    range.setStart(text, at); range.setEnd(text, at += c.length);
    const r = c === '\n' ? null : range.getClientRects()[0];
    if (!r) continue;
    const x = r.left - origin.left, y = r.top - origin.top, last = lines.at(-1);
    if (last && Math.abs(last.y - y) < r.height / 2) { last.text += c; last.x = Math.min(last.x, x); } else lines.push({ text: c, x, y });
  }
  return lines;
}

/**
 * Lays a board out of sight with the same styles as the real one, and reads back every outline,
 * colour and line of text. That way a picture always matches the screen, and any board can be drawn.
 */
function measure(doc) {
  const world = h('div', { class: 'wb-world' }), wires = document.createElementNS(NS, 'svg');
  wires.setAttribute('class', 'wb-wires'); world.append(wires);
  const stage = h('div', { class: 'wb', 'data-tone': store.prefs.whiteboard.tone, 'aria-hidden': 'true', style: 'position:fixed;left:0;top:0;width:10px;height:10px;visibility:hidden;pointer-events:none' }, world);
  const wirePath = (cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); wires.append(p); return p; };
  const line = wirePath('wb-line'), head = wirePath('wb-head');
  const nodes = doc.nodes.map((n) => {
    const pic = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'), text = h('div', { class: 'wb-text' }, n.text);
    pic.append(path);
    const el = h('div', { class: 'wb-node', style: `left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px` }, pic, text);
    Object.assign(el.dataset, { type: n.type, color: n.color, ...alignOf(n) });
    world.append(el);
    return { n, path, text };
  });
  const by = new Map(doc.nodes.map((n) => [n.id, n]));
  const arrows = doc.arrows.map((a) => {
    const w = wireOf(a, doc.arrows, by), label = a.text ? h('div', { class: 'wb-label', style: `left:${w.label[0]}px;top:${w.label[1]}px` }, a.text) : null;
    if (label) world.append(label);
    return { ...w, label };
  });
  document.body.append(stage);
  try {
    const origin = world.getBoundingClientRect(), css = getComputedStyle;
    const words = (el) => { const c = css(el), r = el.getBoundingClientRect(); return { lines: linesOf(el, origin), font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, color: c.color, box: [r.left - origin.left, r.top - origin.top, r.width, r.height] }; };
    const out = {
      paper: css(stage).getPropertyValue('--paper').trim(), wire: css(line).stroke, tip: css(head).fill,
      nodes: nodes.map(({ n, path, text }) => ({ x: n.x, y: n.y, d: outline(n.type, n.w, n.h), fill: css(path).fill, rim: css(path).stroke, words: words(text) })),
      arrows: arrows.map((a) => ({ line: linePath(a.drawn), head: headPath(a.points), words: a.label && words(a.label) })),
    };
    // The frame around everything, arrows and their labels too
    const xs = [], ys = [], take = (x, y, w = 0, hgt = 0) => { xs.push(x, x + w); ys.push(y, y + hgt); };
    doc.nodes.forEach((n) => take(n.x, n.y, n.w, n.h));
    arrows.forEach((a, i) => { a.points.forEach((p) => take(...p)); if (a.label) take(...out.arrows[i].words.box); });
    const x = Math.min(...xs) - PAD, y = Math.min(...ys) - PAD;
    out.frame = { x, y, w: Math.max(...xs) + PAD - x, h: Math.max(...ys) + PAD - y };
    return out;
  } finally { stage.remove(); }
}

function paint(ctx, m) {
  const write = ({ lines, font, color, box }) => {
    if (!lines.length) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(...box); ctx.clip(); // Long text is cut off where the shape cuts it
    ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
    const up = ctx.measureText('x').fontBoundingBoxAscent;
    for (const l of lines) ctx.fillText(l.text, l.x, l.y + up);
    ctx.restore();
  };
  ctx.lineJoin = 'round';
  for (const a of m.arrows) {
    ctx.strokeStyle = m.wire; ctx.lineWidth = 2; ctx.stroke(new Path2D(a.line));
    ctx.fillStyle = m.tip; ctx.fill(new Path2D(a.head));
  }
  for (const n of m.nodes) {
    if (n.d) {
      ctx.save(); ctx.translate(n.x, n.y);
      const p = new Path2D(n.d);
      ctx.fillStyle = n.fill; ctx.fill(p); ctx.strokeStyle = n.rim; ctx.lineWidth = 1.6; ctx.stroke(p);
      ctx.restore();
    }
    write(n.words);
  }
  for (const { words } of m.arrows) if (words) {
    ctx.fillStyle = m.paper; ctx.beginPath(); ctx.roundRect(...words.box, 6); ctx.fill();
    write(words);
  }
}

/** Draws a part of the board on a canvas, as sharp as a browser can hold. */
function toCanvas(m, frame, scale) {
  const k = Math.min(scale, 12000 / frame.w, 12000 / frame.h, Math.sqrt(6e7 / (frame.w * frame.h)));
  const c = h('canvas');
  c.width = Math.round(frame.w * k); c.height = Math.round(frame.h * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = m.paper; ctx.fillRect(0, 0, c.width, c.height);
  ctx.scale(k, k); ctx.translate(-frame.x, -frame.y);
  paint(ctx, m);
  return c;
}

/** Saves a whole board as a 'png' picture, or as a 'pdf' of one A4 page. */
export async function exportBoard(doc, name, kind) {
  if (!doc.nodes.length) { toast('This whiteboard is empty. Add a shape first.'); return; }
  try {
    await document.fonts.ready;
    const m = measure(doc), file = fileNameOf(name, 'whiteboard');
    if (kind === 'png') {
      const blob = await new Promise((ok) => { toCanvas(m, m.frame, 2).toBlob(ok, 'image/png'); });
      if (!blob) throw new Error('The board is too big for one picture.');
      download(blob, `${file}.png`);
    } else {
      const JsPDF = await loadPdf(), page = pageFor(m.frame);
      const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: page.wide ? 'landscape' : 'portrait' });
      const long = Math.max(page.w, page.h), canvas = toCanvas(m, page, Math.max(2, 3500 / long));
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, page.wide ? 297 : 210, page.wide ? 210 : 297);
      pdf.setProperties({ title: name });
      download(pdf.output('blob'), `${file}.pdf`);
    }
    toast(`Whiteboard saved as a ${kind.toUpperCase()}.`);
  } catch (e) { console.error(e); toast(`Could not save the whiteboard. ${e.message}`); }
}
