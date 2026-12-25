/**
 * Where everything in the room stands, and what fits where. Plain numbers, no 3D.
 *
 * Floor pieces are kept as [x, z, quarter turns]. Wall pieces are kept as ['back' | 'left', along, height].
 * Both may end in a size, where 1 is as made. Boxes are [x0, x1, y0, y1, z0, z1] around the piece's own middle, in metres. On a wall, z points into the room.
 */
export const ROOM = { x0: -3, x1: 3, z0: -2.5, z1: 2.5, top: 3 };

/** Bigger things come first: when two cannot share a place, the later one gives way. */
export const PIECES = {
  desk: { name: 'Desk and chair', home: [0.6, -2, 0], boxes: [[-0.9, 0.9, 0, 0.7, -0.39, 0.39], [-0.8, 0.8, 0.7, 1.28, -0.26, 0.2], [-0.3, 0.3, 0, 0.98, 0.34, 0.95]] },
  bed: { name: 'Bed', home: [-1.73, -1.76, 0], boxes: [[-1.23, 1.23, 0, 0.6, -0.7, 0.7], [-1.23, -0.85, 0, 1.04, -0.7, 0.7]] },
  shelf: { name: 'Bookshelf', on: 'shelf', home: [-2.77, 0.5, 0], boxes: [[-0.21, 0.21, 0, 1.37, -0.73, 0.73]] },
  beanbag: { name: 'Beanbag', on: 'lounge', home: [2.05, 1.15, 0], boxes: [[-0.53, 0.53, 0, 0.75, -0.5, 0.5]] },
  nightstand: { name: 'Nightstand', home: [-2.72, -0.68, 0], boxes: [[-0.22, 0.22, 0, 0.57, -0.2, 0.2]] },
  sideTable: { name: 'Side table', on: 'lounge', home: [2.4, 0.16, 0], boxes: [[-0.27, 0.27, 0, 0.58, -0.27, 0.27]] },
  lamp: { name: 'Floor lamp', home: [1.86, -2.12, 0], boxes: [[-0.19, 0.19, 0, 1.45, -0.19, 0.19], [-0.27, 0.27, 1.45, 1.78, -0.27, 0.27]] },
  plantBig: { name: 'Big plant', on: 'plant', home: [2.55, -1.75, 0], boxes: [[-0.19, 0.19, 0, 0.35, -0.19, 0.19], [-0.42, 0.42, 0.35, 1.1, -0.42, 0.42]] },
  pouf: { name: 'Pouf', on: 'floorBits', home: [-1.75, 1.75, 0], boxes: [[-0.33, 0.33, 0, 0.31, -0.33, 0.33]] },
  guitar: { name: 'Guitar', on: 'guitar', home: [-2.72, 1.55, 0], boxes: [[-0.2, 0.2, 0, 1.35, -0.2, 0.2]] },
  plantSmall: { name: 'Small plant', on: 'plant', home: [-2.68, 1.95, 0], boxes: [[-0.2, 0.2, 0, 0.8, -0.2, 0.2]] },
  cat: { name: 'Cat', on: 'cat', small: true, home: [0, 1, 0], boxes: [[-0.3, 0.36, 0, 0.3, -0.26, 0.28]] },
  books: { name: 'Pile of books', on: 'floorBits', small: true, home: [-2, 1.12, 0], boxes: [[-0.17, 0.17, 0, 0.22, -0.15, 0.15]] },
  slippers: { name: 'Slippers', on: 'floorBits', small: true, home: [-1.23, -0.91, 0], boxes: [[-0.17, 0.17, 0, 0.12, -0.13, 0.13]] },
  bowl: { name: 'Cat bowl', on: 'floorBits', small: true, home: [1.35, 1.95, 0], boxes: [[-0.12, 0.12, 0, 0.06, -0.12, 0.12]] },
  yarn: { name: 'Ball of yarn', on: 'floorBits', small: true, home: [0.62, 1.35, 0], boxes: [[-0.08, 0.08, 0, 0.16, -0.08, 0.08]] },
  rug: { name: 'Rug', on: 'showRug', flat: true, home: [0.2, 0.75, 0], boxes: [[-1.12, 1.12, 0, 0.04, -1.12, 1.12]] },
  wallShelf: { name: 'Wall shelf', on: 'wallShelf', wall: true, home: ['left', 0.5, 1.86], boxes: [[-0.58, 0.58, -0.12, 0.3, 0, 0.26]] },
  photos: { name: 'Photo string', on: 'photos', wall: true, home: ['left', -1.72, 1.85], boxes: [[-0.68, 0.68, -0.2, 0.17, 0, 0.06]] },
  picture1: { name: 'Hills picture', on: 'pictures', wall: true, home: ['back', 1.35, 1.95], boxes: [[-0.35, 0.35, -0.44, 0.44, 0, 0.06]] },
  picture2: { name: 'Moon picture', on: 'pictures', wall: true, home: ['back', 2.1, 2.1], boxes: [[-0.29, 0.29, -0.29, 0.29, 0, 0.06]] },
  picture3: { name: 'Stripes picture', on: 'pictures', wall: true, home: ['back', 2.14, 1.5], boxes: [[-0.25, 0.25, -0.2, 0.2, 0, 0.06]] },
  hangBig: { name: 'Big hanging plant', on: 'hanging', wall: true, home: ['back', 2.65, 2.2], boxes: [[-0.2, 0.2, -0.35, 0.45, 0, 0.5]] },
  hangSmall: { name: 'Small hanging plant', on: 'hanging', wall: true, home: ['back', -2.62, 2.42], boxes: [[-0.17, 0.17, -0.35, 0.45, 0, 0.42]] },
  moon: { name: 'Moon light', on: 'moon', wall: true, home: ['left', 1.7, 2.15], boxes: [[-0.25, 0.25, -0.25, 0.25, 0, 0.07]] },
  clock: { name: 'Wall clock', on: 'clock', wall: true, home: ['left', -0.62, 2.2], boxes: [[-0.2, 0.2, -0.2, 0.2, 0, 0.08]] },
  // For gamers. `off` pieces wait in the items panel until they are added.
  arcade: { name: 'Arcade cabinet', off: true, home: [2.65, -0.75, 0], boxes: [[-0.31, 0.31, 0, 1.64, -0.3, 0.33]] },
  tv: { name: 'TV and console', off: true, home: [0, 2.25, 0], boxes: [[-0.58, 0.58, 0, 0.4, -0.19, 0.19], [-0.53, 0.5, 0.4, 0.97, -0.14, 0.17]] },
  rgbLamp: { name: 'Light tube', home: [1.585, -2.35, 0], boxes: [[-0.075, 0.075, 0, 1.39, -0.075, 0.075]] },
  neon: { name: 'Neon sign', wall: true, home: ['left', 0.5, 2.5], boxes: [[-0.39, 0.39, -0.24, 0.24, 0, 0.06]] },
  hexes: { name: 'Hexagon lights', wall: true, home: ['left', -1.72, 2.42], boxes: [[-0.58, 0.58, -0.28, 0.28, 0, 0.04]] },
  poster: { name: 'Game poster', wall: true, home: ['left', 2.22, 1.7], boxes: [[-0.25, 0.25, -0.35, 0.35, 0, 0.04]] },
  swords: { name: 'Crossed swords', wall: true, home: ['back', 2.7, 1.5], boxes: [[-0.23, 0.23, -0.23, 0.23, 0, 0.08]] },
};
const WINDOW = [-2.08, 0.58, 0.9, 2.7, -2.5, -2.27];
const IDS = Object.keys(PIECES);
const SLACK = 0.012; // Things may touch

export const homes = () => Object.fromEntries(IDS.map((id) => [id, [...PIECES[id].home]]));
/** Each piece has its own say; without one, the older switch for its whole group still counts. */
export const isShown = (prefs) => (id) => prefs.items?.[id]?.on ?? (PIECES[id].on ? Boolean(prefs[PIECES[id].on]) : !PIECES[id].off);
export const SIZES = { min: 0.6, max: 1.4 };
export const sizeOf = (p) => p[3] || 1;
/** The same place and size with another position or turn. */
export const at = (p, a, b, c) => (sizeOf(p) === 1 ? [a, b, c] : [a, b, c, p[3]]);

/** Position and turn of a piece in the room. */
export function placeOf(id, p) {
  if (!PIECES[id].wall) return { x: p[0], y: 0, z: p[1], turn: (p[2] * Math.PI) / 2 };
  return p[0] === 'back' ? { x: p[1], y: p[2], z: ROOM.z0, turn: 0 } : { x: ROOM.x0, y: p[2], z: p[1], turn: Math.PI / 2 };
}
/** A point beside a piece, turned along with it. */
function beside(id, p, [x, z]) {
  const o = placeOf(id, p), c = Math.cos(o.turn), s = Math.sin(o.turn);
  return [o.x + x * c + z * s, o.z - x * s + z * c];
}
export function boxesOf(id, p) {
  const o = placeOf(id, p), k = sizeOf(p);
  return PIECES[id].boxes.map((b) => b.map((v) => v * k)).map(([x0, x1, y0, y1, z0, z1]) => {
    const a = beside(id, p, [x0, z0]), b = beside(id, p, [x1, z1]);
    return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), o.y + y0, o.y + y1, Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  });
}
export function extent(id, p) {
  return boxesOf(id, p).reduce((m, b) => b.map((v, i) => (i % 2 ? Math.max(m[i], v) : Math.min(m[i], v))));
}
const round = (v) => Math.round(v * 1000) / 1000;

/** Slides a piece back so it stays inside the room. */
export function keepIn(id, p) {
  const e = extent(id, p), push = (lo, hi, a, b) => (lo < a ? a - lo : hi > b ? b - hi : 0);
  const x = push(e[0], e[1], ROOM.x0, ROOM.x1), y = push(e[2], e[3], 0.2, ROOM.top), z = push(e[4], e[5], ROOM.z0, ROOM.z1);
  if (!PIECES[id].wall) return at(p, round(p[0] + x), round(p[1] + z), p[2]);
  return at(p, p[0], round(p[1] + (p[0] === 'back' ? x : z)), round(p[2] + y));
}

const hit = (a, b) => a[0] < b[1] - SLACK && b[0] < a[1] - SLACK && a[2] < b[3] - SLACK && b[2] < a[3] - SLACK && a[4] < b[5] - SLACK && b[4] < a[5] - SLACK;
/** What a piece would be standing in: a name, or null when it is free. Furniture does not mind small things. */
export function clash(id, p, layout, shown, among = IDS) {
  if (PIECES[id].flat) return null;
  const mine = boxesOf(id, p);
  if (mine.some((b) => hit(b, WINDOW))) return 'window';
  for (const other of among) {
    if (other === id || PIECES[other].flat || !shown(other)) continue;
    if (PIECES[other].small && !PIECES[id].small) continue; // Small things move aside for furniture
    if (boxesOf(other, layout[other]).some((b) => mine.some((m) => hit(m, b)))) return PIECES[other].name.toLowerCase();
  }
  return null;
}

/** Why a piece cannot stand there, as a sentence, or null when it can. */
export function problem(id, p, layout, shown, needWay = false) {
  const inWay = clash(id, p, layout, shown);
  if (inWay) return `No room there: the ${inWay} is in the way.`;
  if (needWay && !PIECES[id].wall && !PIECES[id].flat && !PIECES[id].small && !walkway({ ...layout, [id]: p }, shown)) return 'That blocks the way between the desk and the bed.';
  return null;
}

/** The closest place where a piece fits, or null. */
export function freeSpot(id, p, layout, shown, { needWay = false, within = Infinity, among } = {}) {
  const spots = [], wall = PIECES[id].wall;
  const push = (q, far) => { if (far <= within) spots.push([far, q]); };
  if (wall) for (const side of ['back', 'left']) for (let u = -3; u <= 3; u += 0.1) for (let y = 0.4; y <= 3; y += 0.1) push(at(p, side, u, y), Math.hypot(u - p[1], y - p[2]) + (side === p[0] ? 0 : 4));
  else for (let x = -3; x <= 3; x += 0.1) for (let z = -2.5; z <= 2.5; z += 0.1) push(at(p, x, z, p[2]), Math.hypot(x - p[0], z - p[1]));
  spots.sort((a, b) => a[0] - b[0]);
  for (const [, q] of [[0, p], ...spots]) {
    const spot = keepIn(id, q);
    if (!clash(id, spot, layout, shown, among) && !(needWay && problem(id, spot, layout, shown, true))) return spot;
  }
  return null;
}

const okFloor = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && [0, 1, 2, 3].includes(p[2]);
const okWall = (p) => Array.isArray(p) && ['back', 'left'].includes(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
/** The desk and the bed keep their size, because the character has to fit them. */
const sized = (id, p) => (id === 'desk' || id === 'bed' || !Number.isFinite(p[3]) ? p.slice(0, 3) : [...p.slice(0, 3), Math.min(SIZES.max, Math.max(SIZES.min, p[3]))]);
/** The layout to show: what was saved, repaired where two things now want the same place. */
export function readLayout(saved, shown) {
  const layout = homes(), settled = [];
  for (const id of IDS) if ((PIECES[id].wall ? okWall : okFloor)(saved?.[id])) layout[id] = keepIn(id, sized(id, saved[id]));
  for (const id of IDS) {
    if (!shown(id)) continue;
    if (clash(id, layout[id], layout, shown, settled)) layout[id] = freeSpot(id, layout[id], layout, shown, { among: settled }) || layout[id];
    settled.push(id);
  }
  return layout;
}

// Walking. The floor is a grid; furniture is off limits, small things on the floor are stepped around when possible.
const CELL = 0.1, COLS = 60, ROWS = 50, BODY = 0.17;
const cellOf = (v, lo, n) => Math.min(n - 1, Math.max(0, Math.floor((v - lo) / CELL)));
const xOf = (i) => ROOM.x0 + ((i % COLS) + 0.5) * CELL, zOf = (i) => ROOM.z0 + (Math.floor(i / COLS) + 0.5) * CELL;
const cellAt = ([x, z]) => cellOf(z, ROOM.z0, ROWS) * COLS + cellOf(x, ROOM.x0, COLS);
const SEAT = [0, 0.64], REST = [-0.57, 0.04];
const STAND_UP = [[0, 1.26], [0.56, 0.72], [-0.56, 0.72]];
const GET_IN = [[-0.2, 0.95], [-0.2, -0.95], [0.5, 0.95], [0.5, -0.95], [1.46, 0]];

/** The way from the chair to the bed as a list of [x, z] points, or null when there is none. */
export function walkway(layout, shown) {
  const cost = new Float32Array(COLS * ROWS).fill(1);
  for (const id of IDS) {
    if (PIECES[id].wall || PIECES[id].flat || !shown(id)) continue;
    const wide = PIECES[id].small ? 0.1 : BODY;
    for (const b of boxesOf(id, layout[id])) {
      if (b[2] > 1.3) continue;
      for (let c = cellOf(b[0] - wide, ROOM.x0, COLS); c <= cellOf(b[1] + wide, ROOM.x0, COLS); c++) for (let r = cellOf(b[4] - wide, ROOM.z0, ROWS); r <= cellOf(b[5] + wide, ROOM.z0, ROWS); r++) {
        const i = r * COLS + c, x = xOf(i), z = zOf(i);
        if (x > b[0] - wide && x < b[1] + wide && z > b[4] - wide && z < b[5] + wide) cost[i] = PIECES[id].small ? Math.max(cost[i], 6) : Infinity;
      }
    }
  }
  const inside = ([x, z]) => x > ROOM.x0 + 0.1 && x < ROOM.x1 - 0.1 && z > ROOM.z0 + 0.1 && z < ROOM.z1 - 0.1;
  const open = (list, id) => list.map((o) => beside(id, layout[id], o)).filter((p) => inside(p) && cost[cellAt(p)] < Infinity);
  const starts = open(STAND_UP, 'desk'), ends = open(GET_IN, 'bed');
  if (!starts.length || !ends.length) return null;

  // Dijkstra with distances in tenths of a cell, so a list of buckets can stand in for a heap.
  const dist = new Float32Array(COLS * ROWS).fill(Infinity), from = new Int32Array(COLS * ROWS).fill(-1), buckets = [];
  const reach = (i, d, via) => { if (d < dist[i]) { dist[i] = d; from[i] = via; (buckets[Math.round(d * 10)] ??= []).push(i); } };
  const goals = new Map(ends.map((p) => [cellAt(p), p]));
  let goal = -1;
  for (const p of starts) reach(cellAt(p), 0, -1);
  for (let k = 0; k < buckets.length && goal < 0; k++) for (const i of buckets[k] || []) {
    if (Math.round(dist[i] * 10) !== k) continue;
    if (goals.has(i)) { goal = i; break; }
    const c = i % COLS, r = Math.floor(i / COLS);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if ((!dr && !dc) || c + dc < 0 || c + dc >= COLS || r + dr < 0 || r + dr >= ROWS) continue;
      const j = (r + dr) * COLS + c + dc;
      if (cost[j] === Infinity || (dr && dc && (cost[r * COLS + c + dc] === Infinity || cost[(r + dr) * COLS + c] === Infinity))) continue;
      reach(j, dist[i] + Math.hypot(dr, dc) * cost[j], i);
    }
  }
  if (goal < 0) return null;
  const cells = [];
  for (let i = goal; i >= 0; i = from[i]) cells.unshift([xOf(i), zOf(i)]);

  // Straighten the steps, then cut long stretches so turning round halfway always finds a point close by.
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04); for (let i = 0; i <= n; i++) if (cost[cellAt([a[0] + ((b[0] - a[0]) * i) / (n || 1), a[1] + ((b[1] - a[1]) * i) / (n || 1)])] > 1) return false; return true; };
  const corners = [cells[0]];
  for (let i = 0; i < cells.length - 1;) { let j = cells.length - 1; while (j > i + 1 && !clear(cells[i], cells[j])) j--; corners.push(cells[j]); i = j; }
  const way = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1], corners[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
    for (let k = 1; k <= n; k++) way.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return way;
}

/** Where the character sits, rests, walks and looks. */
export function spotsFor(layout, way) {
  const seat = beside('desk', layout.desk, SEAT), rest = beside('bed', layout.bed, REST);
  const deskTurn = placeOf('desk', layout.desk).turn, bedTurn = placeOf('bed', layout.bed).turn, along = Math.PI / 2 + bedTurn;
  const toWindow = Math.atan2(-0.75 - rest[0], ROOM.z0 - rest[1]) - along;
  const look = Math.max(-1.15, Math.min(1.15, Math.atan2(Math.sin(toWindow), Math.cos(toWindow))));
  return { seat, rest, deskTurn, bedTurn, look, way: way || [beside('desk', layout.desk, STAND_UP[0]), beside('bed', layout.bed, GET_IN[0])] };
}
