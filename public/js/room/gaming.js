import * as THREE from 'three';

/**
 * Things for gamers. Each is modelled around its own middle, facing +z; wall pieces hang with their back at z = 0.
 * `tools` are the room's own ways to make boxes, cylinders and so on.
 */
const ART = {
  alien: ['#7fe08a', ['..x.....x..', '...x...x...', '..xxxxxxx..', '.xx.xxx.xx.', 'xxxxxxxxxxx', 'x.xxxxxxx.x', 'x.x.....x.x', '...xx.xx...']],
  sword: ['#bfe3ff', ['........xxx', '.......xxxx', '......xxxx.', '.....xxxx..', '.x..xxxx...', '.xxxxxx....', '..xxxx.....', '..xxxx.....', '.xx.xxx....', 'xx.........']],
  potion: ['#ff7fa8', ['....xxx....', '....xxx....', '.....x.....', '....x.x....', '...x...x...', '..xxxxxxx..', '.xxxxxxxxx.', '.xxxxxxxxx.', '.xxxxxxxxx.', '..xxxxxxx..']],
  heart: ['#ff5d6c', ['..xx...xx..', '.xxxx.xxxx.', 'xxxxxxxxxxx', 'xxxxxxxxxxx', '.xxxxxxxxx.', '..xxxxxxx..', '...xxxxx...', '....xxx....', '.....x.....']],
};
const WORDS = { alien: 'HIGH SCORE', sword: 'NEW QUEST', potion: 'LEVEL UP', heart: 'EXTRA LIFE' };

export function createGaming({ groups, desk, top, box, cyl, ball, put, glow }) {
  const paint = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
  const black = paint('#1d1b20', 0.6), grey = paint('#4a4850', 0.5), white = paint('#ece8e1');
  const canvasOf = (w, hgt) => {
    const c = document.createElement('canvas'); c.width = w; c.height = hgt;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    return { g: c.getContext('2d'), tex };
  };
  const pixels = (g, rows, x, y, size) => rows.forEach((row, r) => [...row].forEach((c, i) => { if (c === 'x') g.fillRect(x + i * size, y + r * size, size, size); }));
  const pad = (parent, m, x, y, z, turn) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; parent.add(g);
    box(g, 0.13, 0.03, 0.07, m, 0, 0.022, 0, 0.014);
    for (const s of [-1, 1]) { ball(g, 0.026, m, s * 0.062, 0.018, 0.028, 0.9, 0.65, 1.5); cyl(g, 0.011, 0.011, 0.014, black, s * 0.026, 0.042, 0.014); }
    box(g, 0.026, 0.006, 0.008, black, -0.045, 0.039, -0.012, 0.002); box(g, 0.008, 0.006, 0.026, black, -0.045, 0.039, -0.012, 0.002);
    ball(g, 0.005, glow('#ff5d6c', 0.8), 0.05, 0.038, -0.012); ball(g, 0.005, glow('#7fc4ff', 0.8), 0.038, 0.038, -0.004);
  };

  // A little game that plays itself on the screens
  const screen = canvasOf(96, 72), screenMat = new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false });
  function play(t) {
    const { g } = screen, ship = 44 + Math.sin(t * 0.9) * 32;
    g.fillStyle = '#0c0a1e'; g.fillRect(0, 0, 96, 72);
    g.fillStyle = '#5d5a8c'; for (let i = 0; i < 26; i++) g.fillRect((i * 37) % 96, (i * 23 + t * (6 + (i % 3) * 5)) % 72, 1, 1);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { g.fillStyle = r ? '#ffcf5d' : '#7fe08a'; pixels(g, ART.alien[1], 8 + i * 20 + Math.round(Math.sin(t) * 6), 8 + r * 14 + Math.round(t * 2) % 2, 1); }
    g.fillStyle = '#ff5d6c'; g.fillRect(Math.round(ship) + 3, 58 - ((t * 60) % 56), 2, 5);
    g.fillStyle = '#7fc4ff'; g.fillRect(Math.round(ship), 62, 8, 4); g.fillRect(Math.round(ship) + 3, 59, 2, 3);
    screen.tex.needsUpdate = true;
  }
  play(0);

  // Arcade cabinet
  const A = groups.arcade, cabinet = paint('#4b2a86'), front = paint('#24202e'), marquee = glow('#ff5dc8', 1);
  const side = new THREE.Shape([[-0.3, 0], [0.26, 0], [0.26, 0.72], [0.33, 0.8], [0.31, 0.92], [0.07, 1], [-0.03, 1.42], [0.19, 1.48], [0.19, 1.64], [-0.3, 1.64]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const x of [-0.27, 0.31]) put(A, new THREE.ExtrudeGeometry(side, { depth: 0.04, bevelEnabled: false }).rotateY(-Math.PI / 2), cabinet, x, 0, 0);
  box(A, 0.54, 1.6, 0.04, front, 0, 0.82, -0.27, 0.01); box(A, 0.54, 0.74, 0.04, front, 0, 0.38, 0.22, 0.01); box(A, 0.54, 0.04, 0.46, cabinet, 0, 1.62, -0.05, 0.01);
  box(A, 0.54, 0.05, 0.27, front, 0, 0.87, 0.185, 0.01).rotation.x = 0.3; box(A, 0.54, 0.46, 0.03, black, 0, 1.2, -0.01, 0.01).rotation.x = -0.23;
  put(A, new THREE.PlaneGeometry(0.48, 0.37), screenMat, 0, 1.2, 0.01, false).rotation.x = -0.23;
  box(A, 0.54, 0.14, 0.03, marquee, 0, 1.56, 0.17, 0.01); box(A, 0.16, 0.2, 0.02, grey, 0, 0.42, 0.245, 0.01); for (const x of [-0.035, 0.035]) box(A, 0.02, 0.04, 0.01, marquee, x, 0.46, 0.256, 0.003);
  cyl(A, 0.01, 0.01, 0.09, grey, -0.15, 0.94, 0.18); ball(A, 0.03, glow('#ff3b3b', 0.35), -0.15, 0.99, 0.18);
  ['#ffcf5d', '#7fc4ff', '#7fe08a'].forEach((c, i) => { const b = cyl(A, 0.022, 0.022, 0.02, glow(c, 0.5), 0.05 + i * 0.07, 0.9 - (i % 2) * 0.008, 0.18 + (i % 2) * 0.03); b.rotation.x = 0.3; });

  // Television with a console
  const V = groups.tv, stand = paint('#7a4a2e'), tvPad = paint('#ece8e1'), strip = glow('#7fc4ff', 1);
  box(V, 1.15, 0.04, 0.38, stand, 0, 0.38, 0, 0.01); box(V, 1.15, 0.04, 0.38, stand, 0, 0.06, 0, 0.01); box(V, 1.1, 0.3, 0.02, stand, 0, 0.22, -0.17, 0.005);
  for (const x of [-0.555, 0, 0.555]) box(V, 0.04, 0.34, 0.38, stand, x, 0.21, 0, 0.01);
  box(V, 0.84, 0.52, 0.04, black, -0.1, 0.7, -0.06, 0.012); put(V, new THREE.PlaneGeometry(0.79, 0.47), screenMat, -0.1, 0.7, -0.038, false); box(V, 0.3, 0.02, 0.18, black, -0.1, 0.41, -0.06, 0.008); box(V, 0.05, 0.06, 0.03, black, -0.1, 0.43, -0.07, 0.008);
  box(V, 0.08, 0.27, 0.2, white, 0.45, 0.535, -0.04, 0.015); box(V, 0.012, 0.25, 0.006, strip, 0.45, 0.535, 0.063, 0.002);
  pad(V, tvPad, 0.14, 0.4, 0.1, 0.3); pad(V, tvPad, -0.3, 0.4, 0.11, -0.25);
  ['#a65f4a', '#5f7385', '#e2b877', '#6e8b74', '#7a4a5e', '#d9703f'].forEach((c, i) => box(V, 0.028, 0.2 - (i % 2) * 0.02, 0.15, paint(c), 0.1 + i * 0.032, 0.18, 0.04, 0.003));

  // Light tube on a foot
  const tube = glow('#b05dff', 1.6), T = groups.rgbLamp, spill = new THREE.PointLight('#b05dff', 2.2, 3.4, 1.8);
  cyl(T, 0.07, 0.075, 0.025, black, 0, 0.013, 0); cyl(T, 0.022, 0.022, 1.36, black, 0, 0.7, -0.012); cyl(T, 0.017, 0.017, 1.3, tube, 0, 0.71, 0.012).castShadow = false;
  spill.position.set(0, 0.9, 0.2); T.add(spill);

  // Neon sign
  const N = groups.neon, neonA = glow('#ff5dc8', 1.7), neonB = glow('#5de1ff', 1.7), signs = {};
  const bend = (parent, m, points, closed, soft) => { const path = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0.045)), closed, soft ? 'centripetal' : 'catmullrom', 0); put(parent, new THREE.TubeGeometry(path, points.length * 10, 0.011, 8, closed), m, 0, 0, 0, false); };
  const ring = (parent, m, x, y, r) => put(parent, new THREE.TorusGeometry(r, 0.011, 8, 24), m, x, y, 0.045, false);
  for (const k of ['pad', 'bolt', 'gg', 'ghost']) { signs[k] = new THREE.Group(); N.add(signs[k]); }
  bend(signs.pad, neonA, [[-0.2, 0.15], [0, 0.13], [0.2, 0.15], [0.33, 0.05], [0.37, -0.15], [0.27, -0.2], [0.15, -0.07], [-0.15, -0.07], [-0.27, -0.2], [-0.37, -0.15], [-0.33, 0.05]], true, true);
  bend(signs.pad, neonB, [[-0.23, 0.05], [-0.11, 0.05]]); bend(signs.pad, neonB, [[-0.17, 0.11], [-0.17, -0.01]]); ring(signs.pad, neonB, 0.13, 0.02, 0.026); ring(signs.pad, neonB, 0.21, 0.08, 0.026);
  bend(signs.bolt, neonA, [[0.07, 0.23], [-0.15, -0.03], [-0.02, -0.03], [-0.07, -0.23], [0.15, 0.05], [0.02, 0.05]], true);
  for (const s of [-1, 1]) for (const [i, y] of [0.1, 0, -0.1].entries()) bend(signs.bolt, neonB, [[s * 0.23, y], [s * (i === 1 ? 0.37 : 0.31), y]]);
  for (const [x, m] of [[-0.19, neonA], [0.19, neonB]]) bend(signs.gg, m, [...[...Array(12)].map((_, i) => { const a = 0.75 + (i / 11) * 5.15; return [x + Math.cos(a) * 0.15, Math.sin(a) * 0.19]; }), [x + 0.15, 0], [x + 0.03, 0]], false, true);
  bend(signs.ghost, neonA, [[-0.18, -0.2], [-0.18, 0.05], [-0.12, 0.18], [0, 0.22], [0.12, 0.18], [0.18, 0.05], [0.18, -0.2], [0.12, -0.13], [0.06, -0.2], [0, -0.13], [-0.06, -0.2], [-0.12, -0.13]], true, true);
  for (const x of [-0.065, 0.065]) ring(signs.ghost, neonB, x, 0.06, 0.03);

  // Six-sided light panels
  const H = groups.hexes, hexA = glow('#7a5dff', 0.9), hexB = glow('#5de1ff', 0.9);
  [[-0.28, 0.12], [0, 0.12], [0.28, 0.12], [-0.42, -0.12], [-0.14, -0.12], [0.14, -0.12], [0.42, -0.12]].forEach(([x, y], i) => {
    const hex = (r, d, m, z) => put(H, new THREE.CylinderGeometry(r, r, d, 6).rotateX(Math.PI / 2), m, x, y, z, false);
    hex(0.152, 0.022, white, 0.012); hex(0.142, 0.012, i % 3 === 1 ? hexB : hexA, 0.024);
  });

  // Poster
  const O = groups.poster, posterFrame = paint('#1d1b20'), sheet = canvasOf(100, 140);
  box(O, 0.5, 0.7, 0.03, posterFrame, 0, 0, 0.016, 0.006); put(O, new THREE.PlaneGeometry(0.45, 0.65), new THREE.MeshStandardMaterial({ map: sheet.tex, roughness: 1 }), 0, 0, 0.034, false);
  let printed = '';
  function print(art, paper) {
    if (printed === art + paper) return;
    printed = art + paper;
    const { g, tex } = sheet, [ink, rows] = ART[art] || ART.alien, k = 7;
    g.fillStyle = paper; g.fillRect(0, 0, 100, 140); g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < 140; y += 4) g.fillRect(0, y, 100, 1);
    const x = Math.round((100 - rows[0].length * k) / 2), y = Math.round(58 - (rows.length * k) / 2);
    g.fillStyle = 'rgba(0,0,0,.35)'; pixels(g, rows, x + 3, y + 3, k); g.fillStyle = ink; pixels(g, rows, x, y, k);
    g.fillStyle = '#fff'; g.font = '700 13px monospace'; g.textAlign = 'center'; g.fillText(WORDS[art] || '', 50, 122);
    tex.needsUpdate = true;
  }

  // Crossed swords, made of blocks
  const blade = paint('#7fd4e6', 0.35), hilt = paint('#7a4a2e'), W = groups.swords;
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.rotation.z = s * 0.78; g.position.z = s > 0 ? 0.03 : 0.06; W.add(g);
    const block = (x, y, w, hgt, m) => put(g, new THREE.BoxGeometry(w, hgt, 0.028), m, x, y, 0);
    block(0, 0.085, 0.056, 0.32, blade); block(0, 0.26, 0.028, 0.03, blade); block(0, -0.09, 0.17, 0.034, hilt); for (const x of [-0.071, 0.071]) block(x, -0.062, 0.028, 0.028, hilt); block(0, -0.16, 0.032, 0.11, hilt); block(0, -0.225, 0.056, 0.032, blade);
  }

  // Gear on the desk: mat, headset, controller and a can. It moves with the desk.
  const gear = new THREE.Group(); desk.add(gear);
  const cloth = paint('#2a2438', 1), edge = glow('#b05dff', 1.2), cups = paint('#2b2830', 0.6), gearPad = paint('#ece8e1');
  box(gear, 0.98, 0.006, 0.33, edge, 0.6, top + 0.004, -1.79, 0.003).castShadow = false; box(gear, 0.965, 0.008, 0.315, cloth, 0.6, top + 0.005, -1.79, 0.003);
  pad(gear, gearPad, 0.24, top + 0.008, -1.72, 0.35);
  cyl(gear, 0.03, 0.03, 0.12, edge, 1.17, top + 0.062, -2.06); cyl(gear, 0.031, 0.031, 0.05, black, 1.17, top + 0.062, -2.06); cyl(gear, 0.024, 0.028, 0.008, grey, 1.17, top + 0.125, -2.06);
  // The headset hangs from a hook on the side of the table
  const phones = new THREE.Group(); phones.position.set(1.525, top - 0.1, -1.85); phones.rotation.y = Math.PI / 2; gear.add(phones);
  box(phones, 0.03, 0.02, 0.07, grey, 0, 0.075, -0.015, 0.004);
  put(phones, new THREE.TorusGeometry(0.085, 0.012, 10, 24, Math.PI), cups, 0, 0, 0);
  for (const s of [-1, 1]) { const c = cyl(phones, 0.042, 0.042, 0.032, cups, s * 0.085, -0.02, 0); c.rotation.z = Math.PI / 2; const l = cyl(phones, 0.024, 0.024, 0.036, edge, s * 0.087, -0.02, 0); l.rotation.z = Math.PI / 2; }

  const LIGHTS = { rgbLamp: { glow: [tube, spill] }, neon: { glow: [neonA], second: [neonB] }, hexes: { glow: [hexA], second: [hexB] }, gear: { glow: [edge] }, arcade: { glow: [marquee] }, tv: { glow: [strip] } };
  const own = new Map();
  for (const slots of Object.values(LIGHTS)) for (const list of Object.values(slots)) for (const m of list) own.set(m, m.isLight ? m.intensity : m.emissiveIntensity);
  const dye = (m, c) => { m.color.copy(c); m.emissive?.copy(c); };
  let looks = null, shown = () => false, played = 0;
  const hue = new THREE.Color();
  function run(t, force) {
    if (!looks) return;
    Object.entries(LIGHTS).forEach(([id, slots], n) => {
      if (looks[id].mode !== 'rainbow' || (!shown(id) && !force)) return;
      Object.values(slots).forEach((list, i) => { hue.setHSL((t * 0.07 + n * 0.17 + i * 0.3) % 1, 1, 0.5); list.forEach((m) => dye(m, hue)); });
    });
    if ((shown('arcade') || shown('tv')) && Math.abs(t - played) > 0.12) { play(t); played = t; }
  }
  return {
    gear, signs: Object.values(signs),
    paint: { arcade: { cabinet }, tv: { stand, pad: tvPad }, poster: { frame: posterFrame }, swords: { blade, hilt }, gear: { mat: cloth, headset: cups, pad: gearPad } },
    /** Takes in new looks. `isShown(id)` says what is in the room. */
    set(look, isShown, t) {
      looks = look; shown = isShown;
      for (const [id, slots] of Object.entries(LIGHTS)) for (const [k, list] of Object.entries(slots)) for (const m of list) {
        hue.set(look[id][k]); dye(m, hue);
        const power = own.get(m) * ((look[id].bright ?? 100) / 100);
        if (m.isLight) m.intensity = power; else m.emissiveIntensity = power;
      }
      for (const [k, g] of Object.entries(signs)) g.visible = k === look.neon.sign;
      print(look.poster.art, look.poster.paper);
      run(t, true);
    },
    run,
  };
}
