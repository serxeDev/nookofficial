/** The geometry of the whiteboard: outlines of shapes, and the way an arrow runs between two of them. No DOM. */

export const SHAPES = {
  box: { name: 'Box', w: 160, h: 80 },
  pill: { name: 'Start or end', w: 160, h: 64 },
  diamond: { name: 'Decision', w: 176, h: 112 },
  circle: { name: 'Circle', w: 112, h: 112 },
  slant: { name: 'Input or output', w: 176, h: 80 },
  note: { name: 'Sticky note', w: 144, h: 144 },
  text: { name: 'Text', w: 160, h: 48 },
};
export const MIN_SIZE = 32;
export const ALIGN = ['left', 'center', 'right'], VALIGN = ['top', 'middle', 'bottom'];
/** Where the text of a shape stands: what was chosen, or what suits the kind of shape. */
export const alignOf = (n) => ({ align: n.align || (n.type === 'note' || n.type === 'text' ? 'left' : 'center'), valign: n.valign || (n.type === 'note' ? 'top' : 'middle') });
const slantOf = (w, h) => Math.min(w * 0.2, h * 0.4);

/** The outline of a shape as an SVG path. */
export function outline(type, w, h, i = 1) {
  const r = w - i, b = h - i;
  const rounded = (c) => `M${i + c} ${i}H${r - c}Q${r} ${i} ${r} ${i + c}V${b - c}Q${r} ${b} ${r - c} ${b}H${i + c}Q${i} ${b} ${i} ${b - c}V${i + c}Q${i} ${i} ${i + c} ${i}Z`;
  if (type === 'diamond') return `M${w / 2} ${i}L${r} ${h / 2}L${w / 2} ${b}L${i} ${h / 2}Z`;
  if (type === 'circle') return `M${i} ${h / 2}A${w / 2 - i} ${h / 2 - i} 0 1 1 ${r} ${h / 2}A${w / 2 - i} ${h / 2 - i} 0 1 1 ${i} ${h / 2}Z`;
  if (type === 'slant') { const s = slantOf(w, h); return `M${s} ${i}H${r}L${w - s} ${b}H${i}Z`; }
  if (type === 'pill') { const c = Math.min(w, h) / 2 - i; return `M${i + c} ${i}H${r - c}A${c} ${c} 0 0 1 ${r - c} ${b}H${i + c}A${c} ${c} 0 0 1 ${i + c} ${i}Z`; }
  if (type === 'text') return '';
  return rounded(type === 'note' ? 3 : Math.min(8, w / 4, h / 4));
}

/** How far the outline sits inside its frame, `off` away from the middle of a side. */
function inset(n, sideways, off) {
  const along = sideways ? n.h / 2 : n.w / 2, deep = sideways ? n.w / 2 : n.h / 2, k = Math.min(1, Math.abs(off) / along);
  if (n.type === 'diamond') return deep * k;
  if (n.type === 'circle') return deep * (1 - Math.sqrt(1 - k * k));
  if (n.type === 'slant' && sideways) return slantOf(n.w, n.h) / 2;
  return 0;
}

/**
 * An arrow from one shape to another, leaving and arriving on the sides that face each other.
 * `off` slides it along those sides, so two arrows going opposite ways do not cover each other.
 */
export function route(a, b, off = 0) {
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  const gapX = Math.max(b.x - a.x - a.w, a.x - b.x - b.w), gapY = Math.max(b.y - a.y - a.h, a.y - b.y - b.h);
  let points;
  const near = (d) => (Math.abs(d) <= 16 ? d / 2 : 0); // Almost level shapes get a straight arrow, not a small kink
  if (gapX >= gapY) {
    const s = bx < ax ? -1 : 1, k = near(by - ay), y1 = ay + off + k, y2 = by + off - k;
    const x1 = ax + s * (a.w / 2 - inset(a, true, off + k)), x2 = bx - s * (b.w / 2 - inset(b, true, off - k)), mid = (x1 + x2) / 2;
    points = Math.abs(y1 - y2) < 1 ? [[x1, y1], [x2, y1]] : [[x1, y1], [mid, y1], [mid, y2], [x2, y2]];
  } else {
    const s = by < ay ? -1 : 1, k = near(bx - ax), x1 = ax + off + k, x2 = bx + off - k;
    const y1 = ay + s * (a.h / 2 - inset(a, false, off + k)), y2 = by - s * (b.h / 2 - inset(b, false, off - k)), mid = (y1 + y2) / 2;
    points = Math.abs(x1 - x2) < 1 ? [[x1, y1], [x1, y2]] : [[x1, y1], [x1, mid], [x2, mid], [x2, y2]];
  }
  const m = points.length / 2;
  return { points, label: [(points[m - 1][0] + points[m][0]) / 2, (points[m - 1][1] + points[m][1]) / 2] };
}

export const linePath = (points) => `M${points.map((p) => p.join(' ')).join('L')}`;
/** The arrow head, as a filled triangle on the last point. */
export function headPath(points, size = 11) {
  const [x, y] = points.at(-1), [px, py] = points.at(-2), d = Math.hypot(x - px, y - py) || 1, ux = (x - px) / d, uy = (y - py) / d;
  const bx = x - ux * size, by = y - uy * size, k = size * 0.5;
  return `M${x} ${y}L${bx - uy * k} ${by + ux * k}L${bx + uy * k} ${by - ux * k}Z`;
}

/** The way of one arrow on its board. `drawn` stops short of the point, so the line does not stick out of the arrow head. */
export function wireOf(a, arrows, by) {
  const both = arrows.some((b) => b.from === a.to && b.to === a.from);
  const { points, label } = route(by.get(a.from), by.get(a.to), both ? (a.from < a.to ? 12 : -12) : 0);
  const [end, before] = [points.at(-1), points.at(-2)], far = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1, cut = Math.min(8, far);
  return { points, label, drawn: [...points.slice(0, -1), [end[0] - ((end[0] - before[0]) / far) * cut, end[1] - ((end[1] - before[1]) / far) * cut]] };
}

/** An A4 page around a frame, lying down or standing up, whichever suits it. Small boards are not blown up to fill it. */
export function pageFor({ x, y, w, h }) {
  const wide = w >= h, ratio = wide ? 297 / 210 : 210 / 297;
  const pw = Math.max(w, h * ratio, wide ? 1000 : 1000 * ratio), ph = pw / ratio;
  return { wide, x: x - (pw - w) / 2, y: y - (ph - h) / 2, w: pw, h: ph };
}

/** The frame around every shape, or null on an empty board. */
export function boundsOf(nodes) {
  if (!nodes.length) return null;
  const x = Math.min(...nodes.map((n) => n.x)), y = Math.min(...nodes.map((n) => n.y));
  return { x, y, w: Math.max(...nodes.map((n) => n.x + n.w)) - x, h: Math.max(...nodes.map((n) => n.y + n.h)) - y };
}

/** Reads a saved board, dropping anything broken, such as an arrow whose shape is gone. */
export function readBoard(saved) {
  const num = Number.isFinite, seen = new Set();
  const nodes = (Array.isArray(saved?.nodes) ? saved.nodes : []).filter((n) => n?.id && !seen.has(n.id) && SHAPES[n.type] && [n.x, n.y, n.w, n.h].every(num) && seen.add(n.id))
    .map((n) => ({ id: String(n.id), type: n.type, x: n.x, y: n.y, w: Math.max(MIN_SIZE, n.w), h: Math.max(MIN_SIZE, n.h), text: String(n.text ?? ''), color: String(n.color ?? 'plain'), ...(ALIGN.includes(n.align) && { align: n.align }), ...(VALIGN.includes(n.valign) && { valign: n.valign }) }));
  const arrows = (Array.isArray(saved?.arrows) ? saved.arrows : []).filter((a) => a?.id && a.from !== a.to && seen.has(a.from) && seen.has(a.to))
    .map((a) => ({ id: String(a.id), from: a.from, to: a.to, text: String(a.text ?? '') }));
  return { nodes, arrows };
}

/** Reads a whiteboard saved as a file. Gives null when it is something else. */
export function readBoardFile(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(raw?.nodes)) return null;
  const doc = readBoard(raw);
  if (raw.nodes.length && !doc.nodes.length) return null;
  return { name: typeof raw.name === 'string' ? raw.name.trim().slice(0, 60) : '', ...doc };
}

/**
 * What a selection box picks up: every shape it touches, and the arrows between them.
 * A box that touches no shape picks up the arrows it crosses.
 */
export function inBox({ nodes, arrows }, box) {
  const meets = (x, y, w, h) => x <= box.x + box.w && x + w >= box.x && y <= box.y + box.h && y + h >= box.y;
  const ids = new Set(nodes.filter((n) => meets(n.x, n.y, n.w, n.h)).map((n) => n.id));
  if (ids.size) return [...ids, ...arrows.filter((a) => ids.has(a.from) && ids.has(a.to)).map((a) => a.id)];
  const by = new Map(nodes.map((n) => [n.id, n]));
  return arrows.filter((a) => route(by.get(a.from), by.get(a.to)).points.some(([x, y], i, all) => i > 0 && meets(Math.min(x, all[i - 1][0]), Math.min(y, all[i - 1][1]), Math.abs(x - all[i - 1][0]), Math.abs(y - all[i - 1][1])))).map((a) => a.id);
}
