/**
 * Everything in the room that can be opened in the items panel, and what can be changed about it.
 * Plain data and small helpers, no 3D and no page.
 *
 * A property is read from `prefs[pref]` when it has a `pref`, and otherwise from `prefs.items[item][k]`.
 * `like` names the setting it follows for as long as it has no value of its own.
 */
import { PIECES, isShown } from './layout.js';

const WOOD = ['#c69365', '#7a4a2e', '#4a2c1e', '#efe6d8', '#2f2b2c', '#7f8a6a'];
const CLOTH = ['#c9583f', '#d99a3e', '#5d7a5a', '#4f6a94', '#8a6d9b', '#e6d5bd'];
const LEAF = ['#5f8a52', '#3f6b45', '#8aa04a', '#5f8f86', '#b5794a', '#a84f5e'];
const POT = ['#b8603f', '#f1e4cf', '#5f7385', '#d99a3e', '#2f2b2c', '#c98a94'];
const GLOW = ['#ffbd80', '#fff1dc', '#ff8fa3', '#b79bff', '#7fc4ff', '#8fe3b0'];
const PAINT = ['#b98a68', '#a65f4a', '#7f8a6a', '#5f7385', '#d8c3a5', '#8a6d9b'];

const color = (k, name, def, list, more = {}) => ({ k, name, kind: 'color', def, list: list.includes(def) ? list : [def, ...list.slice(0, 5)], ...more });
const pick = (k, name, def, options, more = {}) => ({ k, name, kind: 'pick', def, options, ...more });
const glow = () => color('glow', 'Light colour', '#ffbd80', GLOW, { like: 'lightColor' });
const bright = () => ({ k: 'bright', name: 'Brightness', kind: 'range', def: 100, min: 0, max: 200, step: 10 });
const RGB = ['#ff5dc8', '#b05dff', '#7a5dff', '#5de1ff', '#5dff9b', '#ffb45d'];
const neon = (k, name, def) => color(k, name, def, RGB);
const mode = () => pick('mode', 'Colours', 'steady', [['steady', 'Steady'], ['rainbow', 'Rainbow']]);
const GEAR = ['#2b2830', '#ece8e1', '#c43d4b', '#4f7fd0', '#6e8b74', '#d99a3e'];
const art = (def) => pick('art', 'Picture', def, [['hills', 'Hills'], ['moon', 'Moon'], ['stripes', 'Stripes'], ['waves', 'Waves'], ['flower', 'Flower']]);

export const CATEGORIES = [['furniture', 'Furniture'], ['gaming', 'Gaming'], ['lights', 'Lights'], ['walls', 'On the walls'], ['plants', 'Plants'], ['small', 'Small things'], ['room', 'Room'], ['you', 'Character']];

/** `always` items cannot be taken out: the character needs them, or they are the room itself. */
const LIST = {
  desk: { cat: 'furniture', name: 'Desk', always: true, props: [color('top', 'Table', '#c69365', WOOD, { pref: 'desk' }), color('mug', 'Mug', '#b8603f', POT),
    pick('style', 'Table style', 'classic', [['classic', 'Classic'], ['drawers', 'With drawers'], ['gaming', 'Gaming']], { pref: 'deskStyle' }),
    pick('setup', 'Computer', 'both', [['laptop', 'Laptop only'], ['both', 'Laptop + external monitor'], ['desktop', 'PC + monitor']], { pref: 'setup' })] },
  chair: { cat: 'furniture', name: 'Chair', always: true, piece: 'desk', props: [color('accent', 'Stripes', '#d9703f', ['#d9703f', '#c43d4b', '#4f7fd0', '#e9e2d6', '#6e8b74', '#8a6d9b'], { pref: 'chair' }), color('seat', 'Seat', '#312b2c', ['#312b2c', '#6b4430', '#4f6a94', '#5d7a5a', '#a65f4a', '#e6d5bd'])] },
  bed: { cat: 'furniture', always: true, props: [color('blanket', 'Blanket', '#c9583f', CLOTH, { pref: 'bed' }), color('fold', 'Blanket fold', '#f0dcc0', CLOTH), color('sheets', 'Sheets and pillow', '#f1e4cf', CLOTH), color('frame', 'Frame', '#7a4a2e', WOOD)] },
  shelf: { cat: 'furniture', props: [color('wood', 'Shelves', '#c69365', WOOD), color('back', 'Back', '#7a4a2e', WOOD), pick('plant', 'On top', true, [[true, 'With a plant'], [false, 'No plant']], { like: 'plant' })] },
  nightstand: { cat: 'furniture', props: [color('wood', 'Wood', '#c69365', WOOD), color('handle', 'Handle', '#7a4a2e', WOOD)] },
  beanbag: { cat: 'furniture', props: [color('cloth', 'Beanbag', '#c9785a', CLOTH), color('cushion', 'Cushion', '#efe0c6', CLOTH)] },
  sideTable: { cat: 'furniture', props: [color('top', 'Top', '#c69365', WOOD), color('leg', 'Leg', '#7a4a2e', WOOD)] },
  pouf: { cat: 'furniture', props: [color('cloth', 'Cloth', '#6e8b74', CLOTH)] },
  rug: { cat: 'furniture', props: [color('color', 'Rug', '#e2b877', ['#e2b877', '#b5523b', '#6f8f7d', '#8a6d9b', '#4f6a94', '#efe3cf'], { pref: 'rug' }), color('ring', 'Rings', '#f1e4cf', CLOTH)] },

  gear: { cat: 'gaming', name: 'Desk gear', piece: 'desk', props: [neon('glow', 'Glow', '#b05dff'), mode(), color('mat', 'Desk mat', '#2a2438', ['#2a2438', '#1d1b20', '#4f6a94', '#c43d4b', '#5d7a5a', '#e6d5bd']), color('headset', 'Headset', '#2b2830', GEAR), color('pad', 'Controller', '#ece8e1', GEAR)] },
  arcade: { cat: 'gaming', props: [color('cabinet', 'Cabinet', '#4b2a86', ['#4b2a86', '#c43d4b', '#24202e', '#2f5fa8', '#2f7d5b', '#d99a3e']), neon('glow', 'Sign light', '#ff5dc8'), mode()] },
  tv: { cat: 'gaming', props: [color('stand', 'Stand', '#7a4a2e', WOOD), neon('glow', 'Console light', '#7fc4ff'), color('pad', 'Controllers', '#ece8e1', GEAR), mode()] },
  rgbLamp: { cat: 'gaming', props: [neon('glow', 'Light colour', '#b05dff'), mode(), bright()] },
  neon: { cat: 'gaming', props: [pick('sign', 'Sign', 'pad', [['pad', 'Controller'], ['bolt', 'Lightning'], ['gg', 'GG'], ['ghost', 'Ghost']]), neon('glow', 'First colour', '#ff5dc8'), neon('second', 'Second colour', '#5de1ff'), mode(), bright()] },
  hexes: { cat: 'gaming', props: [neon('glow', 'First colour', '#7a5dff'), neon('second', 'Second colour', '#5de1ff'), mode(), bright()] },
  poster: { cat: 'gaming', props: [pick('art', 'Picture', 'alien', [['alien', 'High score'], ['sword', 'New quest'], ['potion', 'Level up'], ['heart', 'Extra life']]), color('paper', 'Background', '#2b2350', ['#2b2350', '#1d1b20', '#5a2438', '#1f4a4f', '#3a4a7a', '#7a4a2e']), color('frame', 'Frame', '#1d1b20', ['#1d1b20', '#c69365', '#7a4a2e', '#ece8e1', '#c43d4b', '#4f7fd0'])] },
  swords: { cat: 'gaming', props: [color('blade', 'Blades', '#7fd4e6', ['#7fd4e6', '#c9c9cf', '#e2b877', '#ff7fa8', '#7fe08a', '#b05dff']), color('hilt', 'Handles', '#7a4a2e', WOOD)] },

  lamp: { cat: 'lights', props: [glow(), bright(), color('pole', 'Stand', '#2b2523', ['#2b2523', '#7a4a2e', '#c69365', '#e9e2d6', '#a65f4a', '#5f7385'])] },
  moon: { cat: 'lights', props: [glow(), bright()] },
  lights: { cat: 'lights', name: 'String lights', old: 'lights', props: [glow(), bright()] },

  picture1: { cat: 'walls', name: 'Tall picture', props: [art('hills'), color('frame', 'Frame', '#c69365', WOOD)] },
  picture2: { cat: 'walls', name: 'Square picture', props: [art('moon'), color('frame', 'Frame', '#c69365', WOOD)] },
  picture3: { cat: 'walls', name: 'Small picture', props: [art('stripes'), color('frame', 'Frame', '#c69365', WOOD)] },
  photos: { cat: 'walls', props: [color('frame', 'Photo borders', '#f1e4cf', CLOTH)] },
  clock: { cat: 'walls', props: [color('rim', 'Rim', '#7a4a2e', WOOD), color('face', 'Face', '#f1e4cf', ['#f1e4cf', '#ffffff', '#e2b877', '#9db4c8', '#a9c0a0', '#e0a9a0'])] },
  wallShelf: { cat: 'walls', props: [color('wood', 'Shelf', '#c69365', WOOD)] },

  plantBig: { cat: 'plants', props: [color('leaf', 'Leaves', '#5f8a52', LEAF), color('pot', 'Pot', '#b8603f', POT)] },
  plantSmall: { cat: 'plants', props: [color('leaf', 'Leaves', '#5f8a52', LEAF), color('pot', 'Pot', '#b8603f', POT)] },
  hangBig: { cat: 'plants', props: [color('leaf', 'Leaves', '#5f8a52', LEAF), color('pot', 'Pot', '#f1e4cf', POT)] },
  hangSmall: { cat: 'plants', props: [color('leaf', 'Leaves', '#5f8a52', LEAF), color('pot', 'Pot', '#f1e4cf', POT)] },

  cat: { cat: 'small', props: [color('fur', 'Fur', '#d98a4a', ['#d98a4a', '#2f2b2c', '#8d8781', '#efe3cf', '#6b4430', '#c9b08a']), color('nose', 'Muzzle', '#f1e4cf', ['#f1e4cf', '#ffffff', '#d98a4a', '#2f2b2c', '#8d8781', '#c98a94'])] },
  bowl: { cat: 'small', props: [color('bowl', 'Bowl', '#5f7385', POT)] },
  yarn: { cat: 'small', props: [color('yarn', 'Yarn', '#c94f5a', CLOTH)] },
  guitar: { cat: 'small', props: [color('body', 'Body', '#c98a4b', ['#c98a4b', '#7a2e22', '#2f2b2c', '#4f6a94', '#efe3cf', '#5d7a5a']), color('neck', 'Neck', '#4a2c1e', WOOD)] },
  books: { cat: 'small', props: [color('one', 'Bottom book', '#a65f4a', CLOTH), color('two', 'Second book', '#efe0c6', CLOTH), color('three', 'Third book', '#5f7385', CLOTH), color('four', 'Top book', '#e2b877', CLOTH)] },
  slippers: { cat: 'small', props: [color('cloth', 'Upper', '#c9785a', CLOTH), color('sole', 'Sole', '#efe0c6', CLOTH)] },

  walls: { cat: 'room', name: 'Walls', always: true, props: [color('color', 'Walls', '#b98a68', PAINT, { pref: 'wall' }), color('trim', 'Skirting', '#f1e4cf', WOOD)] },
  floor: { cat: 'room', name: 'Floor', always: true, props: [color('color', 'Boards', '#8a5a3c', ['#8a5a3c', '#b88756', '#5a3a2a', '#77675a', '#3a3230', '#d8c3a5'], { pref: 'floor' })] },
  window: { cat: 'room', name: 'Window', always: true, props: [pick('view', 'Outside', 'stars', [['stars', 'Starry night'], ['rain', 'Rain'], ['snow', 'Snow'], ['sunset', 'Sunset'], ['city', 'City lights']], { pref: 'view' }), color('curtain', 'Curtains', '#e9d3b4', CLOTH), color('frame', 'Frame', '#f1e4cf', WOOD)] },
  light: { cat: 'room', name: 'Room light', always: true, props: [pick('light', 'Time of day', 'lamp', [['lamp', 'Lamplight'], ['dusk', 'Golden hour'], ['day', 'Daylight']], { pref: 'light' }), color('color', 'Glow', '#ffbd80', GLOW, { pref: 'lightColor' })] },

  you: { cat: 'you', name: 'Your character', always: true, props: [color('top', 'Sweater', '#e8d9c0', ['#e8d9c0', '#d9703f', '#6e8b74', '#5a77a8', '#8a6d9b', '#2f2b2a'], { pref: 'top' }), color('trousers', 'Trousers', '#4a4f63', ['#4a4f63', '#2f2b2c', '#7a6a55', '#5d7a5a', '#a65f4a', '#c9c2b4']), color('sock', 'Socks', '#f3ece0', CLOTH),
    color('skin', 'Skin', '#f0c4a0', ['#f7d9c0', '#f0c4a0', '#c98f64', '#8d5a3a', '#5a3825'], { pref: 'skin' }), color('hair', 'Hair', '#3b2418', ['#3b2418', '#14110f', '#8a4b25', '#d8a95b', '#b9b4ad', '#b56a7a'], { pref: 'hair' }),
    pick('hairStyle', 'Hairstyle', 'bob', [['bob', 'Bob'], ['short', 'Short'], ['bun', 'Bun'], ['long', 'Long']], { pref: 'hairStyle' })] },
};
/** `piece` is the furniture that moves with an item; `sizes` says whether it can be made bigger or smaller. */
export const ITEMS = Object.fromEntries(Object.entries(LIST).map(([id, it]) => {
  const piece = it.piece || (PIECES[id] ? id : null);
  return [id, { name: PIECES[id]?.name, ...it, id, piece, sizes: Boolean(PIECES[id]) && !it.always }];
}));

export const propOf = (id, k) => ITEMS[id].props.find((p) => p.k === k);
export const valueOf = (prefs, id, prop) => (prop.pref ? prefs[prop.pref] : prefs.items?.[id]?.[prop.k] ?? (prop.like ? prefs[prop.like] : undefined)) ?? prop.def;
/** Every property of an item, by name. */
export const looksOf = (prefs, id) => Object.fromEntries(ITEMS[id].props.map((p) => [p.k, valueOf(prefs, id, p)]));
export const isIn = (prefs, id) => {
  const it = ITEMS[id];
  if (it.always) return true;
  return PIECES[id] ? isShown(prefs)(id) : prefs.items?.[id]?.on ?? (it.old ? Boolean(prefs[it.old]) : true);
};
/** What to save in the room settings to change an item. `on` puts it in the room or takes it out. */
export function patchOf(prefs, id, changes) {
  const patch = {}, own = { ...prefs.items?.[id] };
  for (const [k, v] of Object.entries(changes)) {
    const prop = propOf(id, k);
    if (prop?.pref) patch[prop.pref] = v; else own[k] = v;
  }
  return { ...patch, items: { ...prefs.items, [id]: own } };
}
/** Puts the look back to the original, and leaves it in or out of the room as it was. */
export function originalOf(prefs, id) {
  const patch = Object.fromEntries(ITEMS[id].props.filter((p) => p.pref).map((p) => [p.pref, p.def])), on = prefs.items?.[id]?.on;
  return { ...patch, items: { ...prefs.items, [id]: on == null ? {} : { on } } };
}
