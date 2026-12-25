import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCharacter } from './character.js';
import { createArrange } from './arrange.js';
import { createGaming } from './gaming.js';
import { createPortraits } from './portraits.js';
import { ITEMS, isIn, looksOf } from './items.js';
import { PIECES, homes, isShown, placeOf, readLayout, sizeOf, spotsFor, walkway } from './layout.js';

const LIGHTING = {
  lamp: { ambient: 1.05, sky: '#ffe6cc', ground: '#6a4a3c', sun: 1.1, sunColor: '#ffd2a8', lamp: 8, exposure: 1.02 },
  dusk: { ambient: 1.3, sky: '#ffd2a0', ground: '#7a4430', sun: 2.6, sunColor: '#ff9d57', lamp: 5, exposure: 1.05 },
  day: { ambient: 2.1, sky: '#fff3e2', ground: '#a07a5e', sun: 2.6, sunColor: '#fff0d8', lamp: 0.6, exposure: 1.0 },
};

/** Joins still meshes that share a material into one, so the furniture costs a few draw calls and not hundreds. */
function mergeStill(root, moving) {
  const sets = new Map();
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  (function walk(o) {
    if (moving.has(o)) return;
    if (o.isMesh) { const k = `${o.material.uuid}${o.castShadow}`; sets.has(k) ? sets.get(k).push(o) : sets.set(k, [o]); }
    o.children.forEach(walk);
  })(root);
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld))));
    const joined = new THREE.Mesh(geo, list[0].material);
    joined.castShadow = list[0].castShadow; joined.receiveShadow = true;
    list.forEach((o) => { o.removeFromParent(); o.geometry.dispose(); });
    root.add(joined);
  }
}

/** `deskOnly` leaves everything out but the desk, the chair and the person, seen from the front on a clear background. */
export function createRoom(container, { deskOnly = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute('role', 'img');
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  const mats = {};
  const mat = (color, name, rough = 0.9) => {
    name ??= `${color}${rough}`;
    if (mats[name]) return mats[name];
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough });
    mats[name] = m;
    return m;
  };
  const glow = (color, power) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power });
  const put = (parent, geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const box = (parent, w, hgt, d, m, x, y, z, r = 0.03) => put(parent, new RoundedBoxGeometry(w, hgt, d, 3, Math.min(r, w / 2.01, hgt / 2.01, d / 2.01)), m, x, y, z);
  const cyl = (parent, r1, r2, hgt, m, x, y, z) => put(parent, new THREE.CylinderGeometry(r1, r2, hgt, 28), m, x, y, z);
  const ball = (parent, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = put(parent, new THREE.SphereGeometry(r, 24, 18), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
  const group = () => { const g = new THREE.Group(); scene.add(g); return g; };

  // Every movable piece has its own group. It is modelled where it stands at first, so what goes
  // into P[id] uses room coordinates, and the group around it can then be moved and turned.
  const groups = {}, P = {};
  for (const [id, home] of Object.entries(homes())) {
    const outer = group(), inner = new THREE.Group(), o = placeOf(id, home);
    outer.position.set(o.x, o.y, o.z); outer.rotation.y = o.turn; outer.updateMatrix();
    outer.matrix.clone().invert().decompose(inner.position, inner.quaternion, inner.scale);
    outer.add(inner); groups[id] = outer; P[id] = inner;
  }
  const sub = (parent) => { const g = new THREE.Group(); parent.add(g); return g; };

  const wood = mat('#7a4a2e', 'wood'), pale = mat('#c69365', 'pale'), cream = mat('#f1e4cf', 'cream'), black = mat('#2b2523', 'black', 0.6), leaf = mat('#5f8a52', 'leaf'), clay = mat('#b8603f', 'clay');
  const wall = mat('#b98a68', 'wall', 1);

  // Shell: floor, back wall, left wall. The front and right sides are open to view.
  const shell = { floor: group(), walls: group(), window: group() };
  const planks = [];
  box(shell.floor, 6.24, 0.2, 5.24, wood, -0.06, -0.14, -0.06);
  for (let i = 0; i < 10; i++) {
    const m = mat('#8a5a3c', `plank${i}`);
    planks.push({ m, shift: Math.sin(i * 12.7) * 0.025 });
    put(shell.floor, new THREE.BoxGeometry(6, 0.05, 0.49), m, 0, -0.025, -2.25 + i * 0.5, false);
  }
  box(shell.walls, 6.24, 3.2, 0.12, wall, -0.06, 1.56, -2.56, 0.02);
  box(shell.walls, 0.12, 3.2, 5.12, wall, -3.06, 1.56, 0, 0.02);
  box(shell.walls, 6, 0.14, 0.05, cream, 0, 0.07, -2.475, 0.01);
  box(shell.walls, 0.05, 0.14, 5, cream, -2.975, 0.07, 0, 0.01);

  // Window, with a small animated painting of the outside
  const WX = -0.75, WY = 1.78;
  const view = document.createElement('canvas'); view.width = 320; view.height = 256;
  const vctx = view.getContext('2d');
  const viewTex = new THREE.CanvasTexture(view); viewTex.colorSpace = THREE.SRGBColorSpace;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.36), new THREE.MeshBasicMaterial({ map: viewTex, toneMapped: false }));
  pane.position.set(WX, WY, -2.49); shell.window.add(pane);
  box(shell.window, 1.86, 0.09, 0.12, cream, WX, WY + 0.71, -2.46); box(shell.window, 2.0, 0.09, 0.24, cream, WX, WY - 0.72, -2.41);
  for (const x of [-0.89, 0.89]) box(shell.window, 0.09, 1.5, 0.12, cream, WX + x, WY, -2.46);
  box(shell.window, 0.05, 1.4, 0.07, cream, WX, WY, -2.46); box(shell.window, 1.75, 0.05, 0.07, cream, WX, WY + 0.12, -2.46);
  const cloth = mat('#e9d3b4', 'cloth', 1);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) cyl(shell.window, 0.055, 0.065, 1.72, cloth, WX + s * (1.0 + i * 0.085), WY - 0.02, -2.38 + (i % 2) * 0.035);
  const rod = cyl(shell.window, 0.02, 0.02, 2.8, wood, WX, WY + 0.88, -2.36); rod.rotation.z = Math.PI / 2;

  // Bed under the window
  const blanket = mat('#c9583f', 'bed', 1);
  box(P.bed, 2.45, 0.24, 1.36, wood, -1.72, 0.2, -1.76); box(P.bed, 0.12, 0.98, 1.4, wood, -2.9, 0.5, -1.76, 0.05);
  box(P.bed, 2.32, 0.24, 1.28, cream, -1.72, 0.42, -1.76, 0.1);
  box(P.bed, 1.6, 0.2, 1.38, blanket, -1.32, 0.47, -1.75, 0.09); box(P.bed, 0.22, 0.23, 1.4, mat('#f0dcc0'), -2.05, 0.475, -1.75, 0.09);
  const pillow = box(P.bed, 0.22, 0.5, 0.95, cream, -2.7, 0.78, -1.76, 0.1); pillow.rotation.z = 0.22;

  // Nightstand between the bed and the bookshelf, floor lamp past the desk
  box(P.nightstand, 0.42, 0.44, 0.4, pale, -2.72, 0.24, -0.68); box(P.nightstand, 0.02, 0.03, 0.32, wood, -2.505, 0.3, -0.68, 0.01);
  box(P.nightstand, 0.17, 0.045, 0.24, mat('#5f7385'), -2.72, 0.485, -0.68, 0.01); box(P.nightstand, 0.15, 0.04, 0.21, clay, -2.72, 0.53, -0.68, 0.01);
  const LX = 1.86;
  cyl(P.lamp, 0.17, 0.19, 0.04, black, LX, 0.02, -2.12); cyl(P.lamp, 0.018, 0.018, 1.5, black, LX, 0.78, -2.12);
  const shade = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9d45', emissiveIntensity: 1, side: THREE.DoubleSide });
  put(P.lamp, new THREE.CylinderGeometry(0.15, 0.27, 0.32, 32, 1, true), shade, LX, 1.62, -2.12, false);
  const lamp = new THREE.PointLight('#ffbd80', 9, 9, 1.8); lamp.position.set(LX, 1.6, -1.95); P.lamp.add(lamp);

  // Desk against the back wall, right beside the bed
  const DX = 0.6, DZ = -2.0, TOP = 0.67; // Desk centre and surface height
  const tableTop = mat('#c69365', 'table'), metal = mat('#35302e', 'metal', 0.5), led = glow('#ffbd80', 0.85);
  box(P.desk, 1.8, 0.06, 0.78, tableTop, DX, TOP - 0.03, DZ);
  const tables = { classic: sub(P.desk), drawers: sub(P.desk), gaming: sub(P.desk) };
  for (const x of [-0.82, 0.82]) for (const z of [-0.32, 0.32]) box(tables.classic, 0.06, 0.62, 0.06, wood, DX + x, 0.31, DZ + z, 0.015);
  for (const x of [-0.66, 0.66]) {
    box(tables.drawers, 0.42, 0.6, 0.68, tableTop, DX + x, 0.31, DZ, 0.02);
    for (let i = 0; i < 3; i++) { box(tables.drawers, 0.36, 0.165, 0.02, cream, DX + x, 0.12 + i * 0.19, DZ + 0.345, 0.008); ball(tables.drawers, 0.016, metal, DX + x, 0.12 + i * 0.19, DZ + 0.365); }
  }
  for (const x of [-0.74, 0.74]) { box(tables.gaming, 0.07, 0.58, 0.1, metal, DX + x, 0.32, DZ, 0.01); box(tables.gaming, 0.09, 0.05, 0.72, metal, DX + x, 0.03, DZ, 0.02); box(tables.gaming, 0.07, 0.05, 0.62, metal, DX + x, 0.59, DZ, 0.01); }
  box(tables.gaming, 1.74, 0.018, 0.012, led, DX, TOP - 0.03, DZ + 0.393, 0.004).castShadow = false;
  box(tables.gaming, 1.2, 0.006, 0.36, metal, DX, TOP + 0.003, DZ + 0.17, 0.003);

  // What is on the screens
  const work = document.createElement('canvas'); work.width = 256; work.height = 152;
  const wctx = work.getContext('2d');
  wctx.fillStyle = '#26212b'; wctx.fillRect(0, 0, 256, 152); wctx.fillStyle = '#39313f'; wctx.fillRect(0, 0, 54, 152); wctx.fillRect(0, 0, 256, 12);
  for (let i = 0; i < 6; i++) { wctx.fillStyle = '#75687c'; wctx.fillRect(8, 24 + i * 15, 24 + (i * 13) % 16, 5); }
  for (let i = 0; i < 11; i++) { let x = 66 + [0, 10, 10, 20, 20, 10, 0, 0, 10, 20, 10][i]; for (let j = 0; j < 3; j++) { const w = 14 + (i * 19 + j * 23) % 34; wctx.fillStyle = ['#ffcf8a', '#f0e6da', '#8fc7a8', '#ef9a7a'][(i + j * 2) % 4]; wctx.fillRect(x, 23 + i * 11, w, 5); x += w + 6; } }
  const workTex = new THREE.CanvasTexture(work); workTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: workTex, toneMapped: false });
  const silver = mat('#b7ada2', null, 0.5), keys = mat('#e4dccf');

  const laptop = (parent, x, z, turn) => {
    const g = new THREE.Group(); g.position.set(x, TOP, z); g.rotation.y = turn; parent.add(g);
    box(g, 0.44, 0.022, 0.29, silver, 0, 0.012, 0, 0.008); box(g, 0.38, 0.006, 0.14, black, 0, 0.024, -0.05, 0.002);
    const lid = new THREE.Group(); lid.position.set(0, 0.02, -0.145); lid.rotation.x = -0.28; g.add(lid);
    box(lid, 0.44, 0.29, 0.016, silver, 0, 0.145, 0, 0.007); put(lid, new THREE.PlaneGeometry(0.41, 0.25), screenMat, 0, 0.148, 0.0095, false);
  };
  const monitor = (parent, x) => {
    box(parent, 0.8, 0.47, 0.03, black, x, 1.03, -2.17, 0.012); put(parent, new THREE.PlaneGeometry(0.765, 0.43), screenMat, x, 1.035, -2.153, false);
    box(parent, 0.05, 0.24, 0.03, metal, x, 0.78, -2.2, 0.01); box(parent, 0.28, 0.018, 0.18, metal, x, TOP + 0.01, -2.18, 0.008);
    box(parent, 0.42, 0.022, 0.14, keys, DX, TOP + 0.012, -1.73, 0.008);
    for (let i = 0; i < 3; i++) box(parent, 0.38, 0.008, 0.03, silver, DX, TOP + 0.024, -1.77 + i * 0.038, 0.003);
    ball(parent, 0.035, keys, DX + 0.31, TOP + 0.012, -1.72, 0.8, 0.55, 1.2);
  };
  const setups = { laptop: sub(P.desk), both: sub(P.desk), desktop: sub(P.desk) };
  laptop(setups.laptop, DX, -1.79, 0);
  laptop(setups.both, 0.02, -1.95, 0.4); monitor(setups.both, 0.72);
  monitor(setups.desktop, DX + 0.08);
  // PC tower with a glass side facing the room
  const pc = setups.desktop;
  box(pc, 0.21, 0.46, 0.44, black, -0.13, TOP + 0.235, -2.1, 0.015);
  box(pc, 0.006, 0.38, 0.36, mat('#4a4350', null, 0.2), -0.023, TOP + 0.24, -2.1, 0.002);
  for (const y of [0.14, 0.33]) { const f = put(pc, new THREE.TorusGeometry(0.062, 0.01, 8, 28), led, -0.13, TOP + y, -1.874, false); f.castShadow = false; const s = put(pc, new THREE.TorusGeometry(0.066, 0.009, 8, 28).rotateY(Math.PI / 2), led, -0.018, TOP + y, -2.02, false); s.castShadow = false; }

  const screenLight = new THREE.PointLight('#ffe3c0', 0.9, 1.8, 2); screenLight.position.set(DX, 1.0, -1.8); P.desk.add(screenLight);
  // Mug, books and desk lamp
  cyl(P.desk, 0.045, 0.038, 0.085, clay, 1.12, TOP + 0.043, -1.83);
  [['#a65f4a', 0], ['#e2b877', 0.045], ['#5f7385', 0.09]].forEach(([c, y], i) => { const b = box(P.desk, 0.3, 0.042, 0.21, mat(c), 1.31, TOP + 0.022 + y, -1.82, 0.01); b.rotation.y = i * 0.14 - 0.1; });
  cyl(P.desk, 0.065, 0.075, 0.02, black, 1.34, TOP + 0.01, -2.22); const arm = cyl(P.desk, 0.011, 0.011, 0.36, black, 1.31, TOP + 0.19, -2.22); arm.rotation.z = 0.16;
  put(P.desk, new THREE.ConeGeometry(0.095, 0.12, 24, 1, true), shade, 1.26, TOP + 0.37, -2.21, false);

  // Office chair with a racing-style back. It swivels with whoever sits in it; +z is forward.
  const chair = new THREE.Group(); chair.position.set(0, 0, 0.64); groups.desk.add(chair);
  const seatCloth = mat('#312b2c', 'seat', 0.8), accent = mat('#d9703f', 'accent', 0.7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, leg = box(chair, 0.045, 0.035, 0.27, metal, Math.sin(a) * 0.14, 0.085, Math.cos(a) * 0.14, 0.012);
    leg.rotation.y = a; ball(chair, 0.034, black, Math.sin(a) * 0.265, 0.036, Math.cos(a) * 0.265, 0.7, 1, 1);
  }
  cyl(chair, 0.026, 0.034, 0.22, metal, 0, 0.2, 0); box(chair, 0.24, 0.03, 0.24, metal, 0, 0.3, 0, 0.01);
  box(chair, 0.4, 0.085, 0.4, seatCloth, 0, 0.35, 0.01, 0.04);
  for (const s of [-1, 1]) {
    box(chair, 0.07, 0.115, 0.38, accent, s * 0.195, 0.362, 0.01, 0.034);
    const wing = box(chair, 0.075, 0.42, 0.11, accent, s * 0.18, 0.72, -0.2, 0.035); wing.rotation.y = -s * 0.25;
    box(chair, 0.03, 0.2, 0.05, metal, s * 0.262, 0.47, -0.04, 0.01); box(chair, 0.065, 0.032, 0.24, seatCloth, s * 0.262, 0.575, 0.01, 0.015);
  }
  const back = box(chair, 0.33, 0.6, 0.085, seatCloth, 0, 0.71, -0.235, 0.04); back.rotation.x = -0.06;
  for (const x of [-0.055, 0.055]) box(chair, 0.022, 0.5, 0.012, accent, x, 0.71, -0.284, 0.005).rotation.x = -0.06;
  box(chair, 0.24, 0.1, 0.05, accent, 0, 0.93, -0.19, 0.024);

  // Things you can turn on and off
  const lights = group();
  const rug = mat('#e2b877', 'rug', 1);
  cyl(P.rug, 1.12, 1.12, 0.03, cream, 0.2, 0.012, 0.75); cyl(P.rug, 1.02, 1.02, 0.034, rug, 0.2, 0.014, 0.75); cyl(P.rug, 0.55, 0.55, 0.038, cream, 0.2, 0.014, 0.75); cyl(P.rug, 0.48, 0.48, 0.042, rug, 0.2, 0.014, 0.75);

  const plant = (into, x, z, k, y = 0) => {
    cyl(into, 0.17 * k, 0.12 * k, 0.28 * k, clay, x, y + 0.14 * k, z);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, lean = 0.25 + (i % 3) * 0.24;
      const g = new THREE.SphereGeometry(0.1 * k, 14, 10).scale(0.75, 3.4, 0.22); g.translate(0, 0.34 * k, 0);
      const l = put(into, g, leaf, x, y + 0.26 * k, z); l.rotation.set(lean, a, 0, 'YXZ');
    }
  };
  plant(P.plantBig, 2.55, -1.75, 1.1); plant(P.plantSmall, -2.68, 1.95, 0.8);
  const shelfPlant = sub(P.shelf); plant(shelfPlant, -2.78, 0.2, 0.36, 1.16);

  const cat = new THREE.Group(); cat.position.set(0, 0.04, 1.0); cat.rotation.y = 0.6; P.cat.add(cat);
  const fur = mat('#d98a4a', 'fur', 1);
  const catBody = ball(cat, 0.2, fur, 0, 0.12, 0, 1.35, 0.72, 0.95);
  ball(cat, 0.115, fur, 0.23, 0.13, 0.08, 1, 0.9, 1); ball(cat, 0.05, cream, 0.31, 0.1, 0.13, 1, 0.7, 1);
  for (const [x, z] of [[0.19, 0.14], [0.26, 0.02]]) { const e = put(cat, new THREE.ConeGeometry(0.042, 0.08, 10), fur, x, 0.25, z); e.rotation.x = z > 0.1 ? 0.2 : -0.2; }
  const tail = put(cat, new THREE.TorusGeometry(0.2, 0.034, 10, 24, 2.4).rotateX(Math.PI / 2), fur, -0.03, 0.045, 0.06); tail.rotation.y = 0.4;

  const bulbs = [...Array(4)].map(() => glow('#ffc070', 2));
  const wire = new THREE.CatmullRomCurve3([...Array(13)].map((_, i) => new THREE.Vector3(-2.95 + i * 0.49, 2.98 - (i % 4 === 0 ? 0 : i % 2 ? 0.13 : 0.18), -2.44)));
  put(lights, new THREE.TubeGeometry(wire, 90, 0.007, 5), black, 0, 0, 0, false);
  for (let i = 0; i < 20; i++) { const p = wire.getPoint((i + 0.5) / 20), m = bulbs[i % 4]; ball(lights, 0.032, m, p.x, p.y - 0.045, p.z, 1, 1.3, 1).castShadow = false; }

  const ART = {
    hills: ['#efe0c6', (g, w, hh) => { disc(g, w * 0.6, hh * 0.35, 26, '#d9703f'); disc(g, w * 0.2, hh * 1.05, 62, '#6e8b74'); disc(g, w * 0.9, hh * 1.1, 58, '#48614f'); }],
    moon: ['#5f7385', (g, w, hh) => { disc(g, w / 2, hh / 2, 38, '#efe0c6'); disc(g, w / 2 + 16, hh / 2 - 8, 34, '#5f7385'); }],
    stripes: ['#c9583f', (g, w, hh) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#e2b877' : '#efe0c6'; g.fillRect(0, 14 + i * hh * 0.24, w, 9); } }],
    waves: ['#e9d3b4', (g, w, hh) => { disc(g, w * 0.7, hh * 0.28, 17, '#c9583f'); ['#7a9bb5', '#4f6a94', '#31435f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, hh); for (let x = 0; x <= w; x += 4) g.lineTo(x, hh * (0.5 + i * 0.16) + Math.sin(x / 13 + i * 2) * 6); g.lineTo(w, hh); g.fill(); }); }],
    flower: ['#48614f', (g, w, hh) => { g.fillStyle = '#a9c0a0'; g.fillRect(w / 2 - 3, hh / 2, 6, hh); for (let i = 0; i < 6; i++) disc(g, w / 2 + Math.cos(i * 1.047) * 20, hh * 0.45 + Math.sin(i * 1.047) * 20, 14, '#efe0c6'); disc(g, w / 2, hh * 0.45, 13, '#e2b877'); }],
  };
  /** A framed picture. Returns the function that changes what is in it. */
  const picture = (into, x, y, w, hgt) => {
    box(into, w + 0.08, hgt + 0.08, 0.04, pale, x, y, -2.475, 0.01);
    const c = document.createElement('canvas'); c.width = 128; c.height = Math.round(128 * hgt / w);
    const g = c.getContext('2d'); let now = null;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    put(into, new THREE.PlaneGeometry(w, hgt), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), x, y, -2.45, false);
    return (name) => { if (name === now) return; const [bg, draw] = ART[name] || ART.hills; now = name; g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); draw(g, c.width, c.height); t.needsUpdate = true; };
  };
  const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const art = { picture1: picture(P.picture1, 1.35, 1.95, 0.62, 0.8), picture2: picture(P.picture2, 2.1, 2.1, 0.5, 0.5), picture3: picture(P.picture3, 2.14, 1.5, 0.42, 0.32) };

  const S = P.shelf;
  box(S, 0.42, 1.15, 0.05, pale, -2.77, 0.58, -0.2); box(S, 0.42, 1.15, 0.05, pale, -2.77, 0.58, 1.2); box(S, 0.03, 1.1, 1.4, wood, -2.96, 0.57, 0.5);
  for (const y of [0.06, 0.6, 1.14]) box(S, 0.42, 0.045, 1.45, pale, -2.77, y, 0.5, 0.01);
  const spines = ['#a65f4a', '#e2b877', '#5f7385', '#6e8b74', '#efe0c6', '#7a4a5e', '#d9703f'];
  for (const y of [0.09, 0.63]) for (let i = 0, z = -0.13; z < (y < 0.5 ? 1.05 : 0.72); i++) { const w = 0.05 + ((i * 7) % 4) * 0.013, tall = 0.29 + ((i * 5) % 4) * 0.035; box(S, 0.26, tall, w - 0.004, mat(spines[(i * 3 + (y > 0.5 ? 2 : 0)) % 7]), -2.75, y + tall / 2, z + w / 2, 0.006); z += w; }
  ball(S, 0.11, clay, -2.75, 0.73, 0.98); box(S, 0.2, 0.2, 0.32, mat('#8a4b25'), -2.76, 1.265, 0.8, 0.03);
  for (const z of [0.72, 0.88]) { const c = cyl(S, 0.055, 0.055, 0.02, cream, -2.655, 1.265, z); c.rotation.z = Math.PI / 2; }

  // Beanbag corner: somewhere soft, with a side table
  const G = P.beanbag, soft = mat('#c9785a', 'beanbag', 1), knit = mat('#efe0c6');
  ball(G, 0.5, soft, 2.05, 0.24, 1.15, 1.05, 0.56, 1); const backrest = ball(G, 0.36, soft, 2.12, 0.44, 0.86, 1.15, 0.85, 0.7); backrest.rotation.x = -0.3;
  const cushion = box(G, 0.34, 0.34, 0.13, knit, 1.98, 0.6, 1.14, 0.06); cushion.rotation.set(-0.45, 0.25, 0.12);
  cyl(P.sideTable, 0.27, 0.27, 0.035, pale, 2.4, 0.42, 0.16); cyl(P.sideTable, 0.03, 0.03, 0.4, wood, 2.4, 0.21, 0.16); cyl(P.sideTable, 0.17, 0.2, 0.025, wood, 2.4, 0.015, 0.16);
  const readable = box(P.sideTable, 0.24, 0.035, 0.17, mat('#5f7385'), 2.35, 0.456, 0.23, 0.008); readable.rotation.y = 0.5;
  cyl(P.sideTable, 0.045, 0.04, 0.09, cream, 2.5, 0.483, 0.08); put(P.sideTable, new THREE.SphereGeometry(0.016, 10, 8).scale(1, 1.7, 1), glow('#ffb45c', 2.4), 2.5, 0.555, 0.08, false);

  // Guitar on a stand against the left wall
  const guitar = new THREE.Group(); guitar.position.set(-2.72, 0.12, 1.55); guitar.rotation.set(0, Math.PI / 2, 0); P.guitar.add(guitar);
  const lean = new THREE.Group(); lean.rotation.x = -0.16; guitar.add(lean);
  const honey = mat('#c98a4b', null, 0.55), rosewood = mat('#4a2c1e', null, 0.6);
  for (const [y, r] of [[0.2, 0.2], [0.44, 0.15]]) { const b = cyl(lean, r, r, 0.085, honey, 0, y, 0); b.rotation.x = Math.PI / 2; }
  box(lean, 0.24, 0.2, 0.084, honey, 0, 0.34, 0, 0.03);
  const hole = cyl(lean, 0.055, 0.055, 0.004, black, 0, 0.36, 0.044); hole.rotation.x = Math.PI / 2;
  box(lean, 0.05, 0.62, 0.03, rosewood, 0, 0.78, 0.03, 0.008); box(lean, 0.075, 0.15, 0.03, rosewood, 0, 1.14, 0.025, 0.012); box(lean, 0.13, 0.025, 0.02, rosewood, 0, 0.17, 0.048, 0.006);
  for (let i = 0; i < 4; i++) box(lean, 0.003, 0.9, 0.003, cream, -0.015 + i * 0.01, 0.62, 0.052, 0.001);
  for (const s of [-1, 1]) { const leg = cyl(guitar, 0.012, 0.012, 0.36, black, s * 0.13, 0.04, 0.08); leg.rotation.z = s * 0.5; }

  // Shelf on the left wall, with small keepsakes
  const W = P.wallShelf;
  box(W, 0.24, 0.04, 1.15, pale, -2.87, 1.86, 0.5, 0.01);
  for (const z of [0.1, 0.9]) box(W, 0.18, 0.1, 0.03, wood, -2.89, 1.8, z, 0.01);
  [['#e2b877', 0.2], ['#a65f4a', 0.24], ['#6e8b74', 0.18], ['#5f7385', 0.22]].forEach(([c, t], i) => box(W, 0.16, t, 0.045, mat(c), -2.87, 1.88 + t / 2, 0.02 + i * 0.05, 0.006));
  cyl(W, 0.06, 0.05, 0.1, clay, -2.86, 1.93, 0.42); ball(W, 0.075, leaf, -2.86, 2.02, 0.42, 1, 1.1, 1);
  const globe = ball(W, 0.085, mat('#5a8aa0', null, 0.5), -2.86, 2.03, 0.68); globe.castShadow = true; cyl(W, 0.045, 0.055, 0.03, wood, -2.86, 1.895, 0.68); cyl(W, 0.01, 0.01, 0.06, wood, -2.86, 1.93, 0.68);
  box(W, 0.03, 0.17, 0.13, cream, -2.88, 1.965, 0.94, 0.008); box(W, 0.004, 0.12, 0.085, mat('#d9703f'), -2.862, 1.965, 0.94, 0.001);

  // Clock that shows your real time
  const dial = cyl(P.clock, 0.2, 0.2, 0.04, wood, -2.975, 2.2, -0.62); dial.rotation.z = Math.PI / 2;
  const face = cyl(P.clock, 0.172, 0.172, 0.045, cream, -2.97, 2.2, -0.62); face.rotation.z = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, tick = box(P.clock, 0.004, i % 3 ? 0.018 : 0.035, 0.009, black, -2.946, 2.2 + Math.cos(a) * 0.145, -0.62 + Math.sin(a) * 0.145, 0.001); tick.rotation.x = a; }
  const hand = (length, width) => { const g = new THREE.Group(); g.position.set(-2.94, 2.2, -0.62); P.clock.add(g); box(g, 0.005, length, width, black, 0, length / 2 - 0.02, 0, 0.002); return g; };
  const hourHand = hand(0.1, 0.018), minuteHand = hand(0.145, 0.012);

  // Crescent moon light, in the light colour you choose
  const crescent = new THREE.Shape(); crescent.absarc(0, 0, 0.23, 0.75, Math.PI * 2 - 0.75, false); crescent.absarc(0.115, 0, 0.165, Math.PI * 2 - 1.25, 1.25, true);
  put(P.moon, new THREE.ExtrudeGeometry(crescent, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 28 }).rotateY(Math.PI / 2), led, -2.98, 2.15, 1.7, false);

  // Photos pegged to a string above the bed
  const photoWire = new THREE.CatmullRomCurve3([...Array(7)].map((_, i) => new THREE.Vector3(-2.965, 2.0 - Math.sin((i / 6) * Math.PI) * 0.1, -2.38 + i * 0.22)));
  put(P.photos, new THREE.TubeGeometry(photoWire, 40, 0.005, 5), black, 0, 0, 0, false);
  ['#7a9bb5', '#d9a05c', '#8aa37c', '#b56a5a', '#8d7aa8'].forEach((c, i) => {
    const p = photoWire.getPoint((i + 0.7) / 5.4), tilt = Math.sin(i * 5) * 0.09;
    const frame = box(P.photos, 0.008, 0.2, 0.16, cream, -2.957, p.y - 0.115, p.z, 0.002); frame.rotation.x = tilt;
    const shot = box(P.photos, 0.006, 0.125, 0.125, mat(c), -2.952, p.y - 0.1, p.z, 0.001); shot.rotation.x = tilt;
    box(P.photos, 0.014, 0.035, 0.012, wood, -2.955, p.y - 0.012, p.z, 0.003);
  });

  // Trailing plants, one by the window and one in the right corner
  const trailing = (into, x, y, z, k) => {
    cyl(into, 0.12 * k, 0.085 * k, 0.15 * k, cream, x, y, z);
    for (let i = 0; i < 3; i++) { const a = i * 2.09, c = cyl(into, 0.004, 0.004, 0.36, black, x + Math.sin(a) * 0.055 * k, y + 0.24, z + Math.cos(a) * 0.055 * k); c.rotation.set(-Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); }
    const hook = box(into, 0.018, 0.018, z + 2.5, black, x, y + 0.42, (z - 2.5) / 2, 0.004); hook.castShadow = false;
    for (let v = 0; v < 7; v++) { const a = v * 0.9, reach = 3 + (v * 5) % 4; for (let i = 0; i < reach; i++) { const r = (0.1 + Math.min(i, 2) * 0.018) * k; const l = ball(into, 0.035 * k, leaf, x + Math.sin(a) * r, y + 0.09 * k - i * 0.075, z + Math.cos(a) * r, 1, 1.35, 0.55); l.rotation.y = a; } }
  };
  trailing(P.hangBig, 2.65, 2.2, -2.2, 1.1);
  trailing(P.hangSmall, -2.62, 2.42, -2.25, 0.85);

  // Slippers, a pouf, books on the floor, yarn and a bowl for the cat
  for (const x of [-1.32, -1.14]) { ball(P.slippers, 0.075, knit, x, 0.03, -0.9, 0.85, 0.4, 1.5); ball(P.slippers, 0.06, soft, x, 0.052, -0.93, 0.95, 0.6, 1); }
  cyl(P.pouf, 0.3, 0.33, 0.2, mat('#6e8b74'), -1.75, 0.12, 1.75); ball(P.pouf, 0.3, mat('#6e8b74'), -1.75, 0.215, 1.75, 1, 0.25, 1); ball(P.pouf, 0.03, cream, -1.75, 0.29, 1.75, 1, 0.5, 1);
  [['#a65f4a', 0.1], ['#efe0c6', -0.15], ['#5f7385', 0.3], ['#e2b877', 0]].forEach(([c, turn], i) => { const b = box(P.books, 0.3, 0.05, 0.22, mat(c), -2.0, 0.03 + i * 0.051, 1.12, 0.01); b.rotation.y = turn; });
  ball(P.yarn, 0.07, mat('#c94f5a'), 0.62, 0.09, 1.35); put(P.yarn, new THREE.TorusGeometry(0.071, 0.006, 6, 24), mat('#e07a82'), 0.62, 0.09, 1.35).rotation.set(0.6, 0.5, 0);
  cyl(P.bowl, 0.1, 0.12, 0.05, mat('#5f7385'), 1.35, 0.027, 1.95); cyl(P.bowl, 0.08, 0.08, 0.012, wood, 1.35, 0.052, 1.95);

  // Lights
  const sky = new THREE.HemisphereLight('#ffcfa3', '#4a2a1c', 0.8); scene.add(sky);
  const sun = new THREE.DirectionalLight('#ffb27a', 1); sun.position.set(4, 6.5, 5.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 5;
  scene.add(sun);
  if (deskOnly) { // Lit from the side we look from, since no lamp or window is there to help
    sun.position.set(-5, 5, -2.5); sun.target.position.set(0.6, 0.6, -1.7); scene.add(sun.target);
    const rim = new THREE.DirectionalLight('#9db8ff', 1.1); rim.position.set(5, 4, 1); scene.add(rim);
  }
  const outside = new THREE.PointLight('#8fb0ff', 2, 4, 1.8); outside.position.set(WX, WY, -1.9); scene.add(outside);

  // Each item gets its own copy of the paint that can be changed, so recolouring one leaves the others alone.
  const own = (root, m) => { const copy = m.clone(); root.traverse((o) => { if (o.isMesh && o.material === m) o.material = copy; }); return copy; };
  const PAINT = {
    desk: { top: tableTop, mug: clay }, chair: { accent, seat: seatCloth }, bed: { blanket, fold: mat('#f0dcc0'), sheets: cream, frame: wood },
    shelf: { wood: pale, back: wood }, nightstand: { wood: pale, handle: wood }, beanbag: { cloth: soft, cushion: knit }, sideTable: { top: pale, leg: wood }, pouf: { cloth: mat('#6e8b74') }, rug: { color: rug, ring: cream },
    lamp: { pole: black }, picture1: { frame: pale }, picture2: { frame: pale }, picture3: { frame: pale }, photos: { frame: cream }, clock: { rim: wood, face: cream }, wallShelf: { wood: pale },
    plantBig: { leaf, pot: clay }, plantSmall: { leaf, pot: clay }, hangBig: { leaf, pot: cream }, hangSmall: { leaf, pot: cream },
    cat: { fur, nose: cream }, bowl: { bowl: mat('#5f7385') }, yarn: { yarn: mat('#c94f5a') }, guitar: { body: honey, neck: rosewood }, slippers: { cloth: soft, sole: knit },
    books: { one: mat('#a65f4a'), two: mat('#efe0c6'), three: mat('#5f7385'), four: mat('#e2b877') },
    walls: { color: wall, trim: cream }, window: { curtain: cloth, frame: cream },
  };
  // The gaming things are modelled around their own middle, so they go straight into their groups
  const gaming = createGaming({ groups, desk: P.desk, top: TOP, box, cyl, ball, put, glow }), { gear } = gaming;
  Object.assign(PAINT, gaming.paint);
  const rootOf = (id) => (id === 'gear' ? gear : gaming.paint[id] ? groups[id] : P[id] || shell[id] || chair);
  for (const [id, slots] of Object.entries(PAINT)) for (const k of Object.keys(slots)) slots[k] = own(rootOf(id), slots[k]);
  const lampGlow = own(P.lamp, shade), moonGlow = own(P.moon, led);

  const parts = [...Object.values(setups), ...Object.values(tables), ...gaming.signs, chair, gear, shelfPlant, lights];
  for (const g of [...Object.values(groups), ...Object.values(shell), ...parts]) mergeStill(g, new Set([...parts.filter((p) => p !== g), cat, hourHand, minuteHand]));

  const person = createCharacter(); scene.add(person.root);

  // Where everything stands
  let layout = homes(), shown = () => true, placed = '', onSave = () => {};
  const stand = (id) => { const o = placeOf(id, layout[id]); groups[id].position.set(o.x, o.y, o.z); groups[id].rotation.y = o.turn; groups[id].scale.setScalar(sizeOf(layout[id])); };
  /** Tells the character about the new places, once a move is done. */
  const settle = () => { person.setSpots(spotsFor(layout, walkway(layout, shown))); };
  const place = (id, p) => { layout = { ...layout, [id]: p }; stand(id); if (id === 'desk' || id === 'bed') person.setSpots(spotsFor(layout, null)); };

  // Outside the window
  let scenery = 'stars';
  const specks = [...Array(90)].map((_, i) => ({ x: (Math.sin(i * 91.7) * 0.5 + 0.5) * 320, y: (Math.sin(i * 47.3) * 0.5 + 0.5) * 256, k: 0.4 + (Math.sin(i * 13.1) * 0.5 + 0.5) * 0.6 }));
  const SKY = { stars: ['#0d1433', '#31407a'], rain: ['#27313f', '#4d5c6b'], snow: ['#3a4a68', '#93a5bf'], sunset: ['#5a3a72', '#ffa65c'], city: ['#141230', '#5a3a5e'] };
  const GLOW = { stars: ['#8fa8ff', 1.6], rain: ['#9db4c8', 1.4], snow: ['#cfe0ff', 2.4], sunset: ['#ff9a55', 4], city: ['#c08bd0', 1.6] };
  function paintView(t) {
    const g = vctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, SKY[scenery][0]); g.addColorStop(1, SKY[scenery][1]);
    vctx.fillStyle = g; vctx.fillRect(0, 0, 320, 256);
    if (scenery === 'stars' || scenery === 'city') {
      for (const s of specks) { vctx.globalAlpha = s.k * (0.6 + 0.4 * Math.sin(t * 1.5 + s.x)); disc(vctx, s.x, s.y * 0.8, s.k * 1.7, '#fff'); }
      vctx.globalAlpha = 1; disc(vctx, 238, 62, 23, '#fff3d6'); disc(vctx, 228, 56, 21, SKY[scenery][0]);
    }
    if (scenery === 'sunset') { disc(vctx, 200, 170, 58, 'rgba(255,220,150,.35)'); disc(vctx, 200, 170, 36, '#ffe3a3'); vctx.fillStyle = 'rgba(255,190,150,.45)'; for (let i = 0; i < 3; i++) { vctx.beginPath(); vctx.ellipse((i * 140 + t * 4) % 420 - 50, 60 + i * 30, 52, 7, 0, 0, 7); vctx.fill(); } }
    if (scenery === 'city') for (let i = 0; i < 9; i++) {
      const w = 40, top = 120 + Math.sin(i * 5.3) * 42; vctx.fillStyle = i % 2 ? '#1b1730' : '#241d3c'; vctx.fillRect(i * 37 - 6, top, w, 256);
      vctx.fillStyle = '#ffcf7d'; for (let y = 0; y < 9; y++) for (let x = 0; x < 3; x++) if (Math.sin(i * 31 + y * 17 + x * 7) > 0.15) vctx.fillRect(i * 37 + 1 + x * 10, top + 10 + y * 15, 5, 7);
    } else {
      const c = { stars: ['#1a2450', '#0f1738'], rain: ['#33424a', '#233038'], snow: ['#c9d6e6', '#e9f0f8'], sunset: ['#7a4560', '#4a2c48'] }[scenery];
      [[60, 250, 120], [240, 262, 130]].forEach(([x, y, r]) => { vctx.fillStyle = c[0]; vctx.beginPath(); vctx.ellipse(x, y, r, 66, 0, 0, 7); vctx.fill(); });
      vctx.fillStyle = c[1]; vctx.beginPath(); vctx.ellipse(160, 268, 230, 44, 0, 0, 7); vctx.fill();
    }
    if (scenery === 'rain') { vctx.strokeStyle = 'rgba(215,230,245,.5)'; vctx.lineWidth = 1.4; for (const s of specks) { const y = (s.y + t * 330 * s.k) % 280; vctx.beginPath(); vctx.moveTo(s.x, y); vctx.lineTo(s.x - 2, y - 17 * s.k); vctx.stroke(); } }
    if (scenery === 'snow') for (const s of specks) disc(vctx, (s.x + Math.sin(t * 0.8 + s.y) * 9 + 320) % 320, (s.y + t * 24 * s.k) % 262, s.k * 3, '#fff');
    viewTex.needsUpdate = true;
  }

  // Camera: drag to look around, within the open sides of the room.
  const orbit = { az: 0.68, el: 0.46, tAz: 0.68, tEl: 0.46 };
  /** Zoom, where 1 is the usual view. Below 1 moves closer in. */
  const zoom = { v: 1, t: 1 };
  const ZOOM_MIN = 0.4, ZOOM_MAX = 2;
  /** Only the big room on the timer page can be zoomed. */
  let zoomable = false;
  const centre = new THREE.Vector3(-0.05, 1.12, -0.05), deskCentre = new THREE.Vector3(0.6, 0.565, -1.7);
  let running = false, still = false, drag = null, last = 0, time = 0, paintedAt = -1, dirty = true;
  const el = renderer.domElement;
  /** Every finger on the canvas, so a pinch can be measured. */
  const pointers = new Map();
  let pinch = null;

  /** Moves the zoom, keeping it inside the allowed range. */
  const setZoom = (value) => {
    zoom.t = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));
    dirty = true;
  };

  const arrange = createArrange({ scene, camera, el, room: {
    groups, person: person.root, seatOf: () => (activity === 'break' ? 'bed' : 'desk'), place, settle,
    tidy: () => { layout = readLayout(layout, shown); Object.keys(PIECES).forEach(stand); },
    get layout() { return layout; }, shown: (id) => shown(id), draw: () => { dirty = true; }, save: (l) => onSave(l),
  } });
  let pressed = null, onPick = () => {}, power = 1;

  // Which item is where on the screen, and what each one looks like on its own
  const models = { ...groups, ...shell, chair, gear, lights, you: person.root };
  const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), ids = new Map(Object.entries(models).map(([id, o]) => [o, id]));
  function itemAt(e) {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); caster.setFromCamera(ndc, camera);
    for (const { object } of caster.intersectObjects([...ids.keys()].filter((o) => o !== chair && o !== gear), true)) {
      let id = null, seen = true;
      for (let o = object; o; o = o.parent) { if (!o.visible) seen = false; id ??= ids.get(o) ?? null; }
      if (seen && id) return id;
    }
    return null;
  }
  const portrait = createPortraits(renderer, { modelOf: (id) => models[id], hiddenIn: { desk: [chair, gear] }, scene });
  const waiting = new Map(); // Canvas to item, for pictures still to be taken
  let turntable = null, turnedAt = 0;
  const viewOf = (id) => (id === 'gear' ? { az: 0.45, tilt: 0.7, closer: 0.95 } : id === 'rug' || id === 'floor' ? { az: 0.6, tilt: 0.8 } : PIECES[id]?.wall || id === 'lights' || id === 'window' ? { az: 0.45, tilt: 0.2, closer: id === 'lights' ? 0.4 : 1 } : {});
  function takePictures(now) {
    let taken = 0;
    for (const [canvas, id] of waiting) {
      if (taken === 3) break;
      waiting.delete(canvas);
      if (canvas.isConnected) { portrait(id, canvas, viewOf(id)); taken++; }
    }
    if (turntable && !turntable.canvas.isConnected) turntable = null;
    if (turntable && (turntable.fresh || (!still && turntable.id !== 'light' && now - turnedAt > 40))) {
      const { id, canvas } = turntable, v = viewOf(id), t = still ? 0 : (now - turntable.from) / 1000;
      const swings = v.tilt === 0.2 || id === 'walls' || id === 'floor'; // Things with a back only sway
      portrait(id, canvas, { ...v, az: swings ? 0.35 + Math.sin(t * 0.7) * 0.4 : 0.6 + t * 0.6, turning: true });
      turntable.fresh = false; turnedAt = now; taken++;
    }
    if (taken) dirty = true; // The room is drawn over the pictures
  }

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return; // The other buttons belong to the menu
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (arrange.on && pointers.size === 1 && e.button === 0 && arrange.down(e)) { pressed = arrange.pulling ? null : { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); return; }
    pressed = arrange.on ? { x: e.clientX, y: e.clientY } : null;
    if (pointers.size === 2 && zoomable) {
      if (arrange.busy) arrange.up(true);
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom.t };
      drag = null; // A pinch is a zoom, not a look around
    } else {
      drag = { x: e.clientX, y: e.clientY };
    }
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.d > 0) setZoom(pinch.z * (d / pinch.d));
      return;
    }
    if (arrange.on && !drag) { arrange.move(e); return; }
    if (!drag) return;
    orbit.tAz = Math.min(1.25, Math.max(0.15, orbit.tAz - (e.clientX - drag.x) * 0.005));
    orbit.tEl = Math.min(0.95, Math.max(0.16, orbit.tEl + (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY };
  });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => {
    pointers.delete(e.pointerId);
    if (arrange.busy) arrange.up(n === 'pointercancel');
    if (pressed && n === 'pointerup' && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 4) onPick(itemAt(e));
    pressed = null;
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) drag = null;
  });

  // The wheel zooms in and out, but only on the big room.
  el.addEventListener('wheel', (e) => {
    if (!zoomable) return;
    e.preventDefault();
    setZoom(zoom.t * (1 - e.deltaY * 0.0015));
  }, { passive: false });

  // A double click goes back to the usual view.
  el.addEventListener('dblclick', () => { if (zoomable && !arrange.on) setZoom(1); });

  function resize() {
    const w = container.clientWidth, hgt = container.clientHeight;
    if (!w || !hgt) return;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt; camera.updateProjectionMatrix();
    dirty = true;
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(container);

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.25); last = now;
    takePictures(now);
    orbit.az += (orbit.tAz - orbit.az) * 0.15; orbit.el += (orbit.tEl - orbit.el) * 0.15;
    zoom.v += (zoom.t - zoom.v) * 0.15;
    const turning = Math.abs(orbit.tAz - orbit.az) + Math.abs(orbit.tEl - orbit.el) > 0.0005;
    const moving = Math.abs(zoom.t - zoom.v) > 0.0005;
    if (still && !dirty && !turning && !moving) return;
    if (!still) time += dt;
    person.update(still ? 0 : dt, time);
    chair.rotation.y = person.chairAngle - groups.desk.rotation.y;
    const clock = new Date(), minutes = clock.getMinutes() + clock.getSeconds() / 60;
    minuteHand.rotation.x = (-minutes / 60) * Math.PI * 2; hourHand.rotation.x = (-(clock.getHours() % 12 + minutes / 60) / 12) * Math.PI * 2;
    if (!deskOnly && (dirty || time - paintedAt > 0.07)) { paintView(time); paintedAt = time; }
    if (!still) {
      gaming.run(time);
      catBody.scale.y = 0.72 + Math.sin(time * 1.5) * 0.025;
      tail.rotation.y = 0.4 + Math.sin(time * 0.7) * 0.06;
      bulbs.forEach((b, i) => { b.emissiveIntensity = (1.8 + Math.sin(time * 1.3 + i * 1.9) * 0.6) * power; });
    }
    const half = Math.tan(THREE.MathUtils.degToRad(11));
    // A smaller zoom moves the camera closer, so the room fills more of the screen.
    const dist = Math.max(7.4 / 2 / half, 9 / 2 / half / camera.aspect) * zoom.v;
    camera.position.set(Math.sin(orbit.az) * Math.cos(orbit.el), Math.sin(orbit.el), Math.cos(orbit.az) * Math.cos(orbit.el)).multiplyScalar(dist).add(centre);
    camera.lookAt(centre);
    if (deskOnly) {
      const az = -1.95 + Math.sin(time * 0.3) * 0.05, tilt = 0.27, far = Math.max(1.86 / 2 / half, 2.02 / 2 / half / camera.aspect);
      camera.position.set(Math.sin(az) * Math.cos(tilt), Math.sin(tilt), Math.cos(az) * Math.cos(tilt)).multiplyScalar(far).add(deskCentre); camera.lookAt(deskCentre);
    }
    renderer.render(scene, camera);
    dirty = false;
  }

  let first = true, activity = 'idle';
  const describe = () => el.setAttribute('aria-label', `A cozy room. ${{ focus: 'Your character is working at the desk beside the bed', break: 'Your character is on the bed, looking out of the window', idle: 'Your character is sitting at the desk' }[activity]}.`);
  return {
    setVisible(v) { if (v === running) return; running = v; if (v) resize(); renderer.setAnimationLoop(v ? frame : null); },
    setStill(v) { still = v; dirty = true; if (v) person.setActivity(activity, true); },
    setActivity(a) {
      if (a === activity && !first) return;
      person.setActivity(a, first || still || !running);
      activity = a; first = false; dirty = true; describe();
      screenMat.color.setScalar(a === 'focus' ? 1 : 0.55); screenLight.intensity = a === 'focus' ? 0.9 : 0.25;
    },
    customise(o) {
      const look = Object.fromEntries(Object.keys(ITEMS).map((id) => [id, looksOf(o, id)]));
      for (const [id, slots] of Object.entries(PAINT)) for (const [k, m] of Object.entries(slots)) m.color.set(look[id][k]);
      for (const [id, change] of Object.entries(art)) change(look[id].art);
      planks.forEach(({ m, shift }) => m.color.set(o.floor).offsetHSL(0, 0, shift));
      shown = deskOnly ? (id) => id === 'desk' : isShown(o);
      for (const [id, g] of Object.entries(groups)) g.visible = shown(id);
      lights.visible = isIn(o, 'lights'); gear.visible = isIn(o, 'gear'); gaming.set(look, (id) => isIn(o, id), time); shelfPlant.visible = look.shelf.plant;
      if (deskOnly) { lights.visible = false; outside.visible = false; for (const g of Object.values(shell)) g.visible = false; }
      if (!arrange.busy) {
        layout = readLayout(deskOnly ? {} : o.layout, shown);
        Object.keys(PIECES).forEach(stand);
        const now = JSON.stringify(layout) + Object.keys(PIECES).filter(shown);
        if (now !== placed) { settle(); placed = now; }
        arrange.refresh();
      }
      for (const [k, g] of Object.entries(setups)) g.visible = k === o.setup;
      for (const [k, g] of Object.entries(tables)) g.visible = k === o.deskStyle;
      const l = LIGHTING[o.light], tint = new THREE.Color(o.lightColor);
      sky.intensity = l.ambient; sky.color.set(l.sky).lerp(tint, o.light === 'lamp' ? 0.4 : 0.1); lamp.color.set(look.lamp.glow);
      power = look.lights.bright / 100;
      for (const m of bulbs) { m.color.set(look.lights.glow); m.emissive.set(look.lights.glow); if (still) m.emissiveIntensity = 2 * power; }
      led.emissive.copy(tint); moonGlow.emissive.set(look.moon.glow); moonGlow.emissiveIntensity = 0.85 * (look.moon.bright / 100);
      for (const m of [led, moonGlow]) { m.color.set('#000000'); m.emissive.offsetHSL(0, 0.2, -0.12); }
      for (const [m, c] of [[shade, tint], [lampGlow, new THREE.Color(look.lamp.glow)]]) { m.emissive.copy(c); m.color.copy(c).lerp(new THREE.Color('#ffffff'), 0.4); }
      sky.groundColor.set(l.ground); sun.intensity = l.sun * (deskOnly ? 0.75 : 1); sun.color.set(l.sunColor); lamp.intensity = l.lamp * (look.lamp.bright / 100); renderer.toneMappingExposure = l.exposure;
      shade.emissiveIntensity = l.lamp > 2 ? 1.1 : 0.15; lampGlow.emissiveIntensity = shade.emissiveIntensity * (look.lamp.bright / 100);
      scenery = o.view; outside.color.set(GLOW[o.view][0]); outside.intensity = GLOW[o.view][1];
      person.customise({ ...o, trousers: look.you.trousers, sock: look.you.sock }); dirty = true;
      if (turntable) turntable.fresh = true;
    },
    /** Moving furniture by hand. */
    arrange, el, itemAt,
    /** Called with the item that was clicked while moving things, or null. */
    onPick(fn) { onPick = fn; },
    /** Draws an item's own model on a square canvas. */
    picture(id, canvas) { waiting.set(canvas, id); dirty = true; },
    /** Keeps an item turning slowly on a square canvas, until another one takes over or the canvas goes. */
    turn(id, canvas) { turntable = id ? { id, canvas, from: performance.now(), fresh: true } : null; dirty = true; },
    /** Back to the usual angle and distance. */
    resetView() { orbit.tAz = 0.68; orbit.tEl = 0.46; setZoom(1); },
    /** Called with the whole layout after every move. */
    onLayout(fn) { onSave = fn; },
    /** Moves the camera closer in. */
    zoomIn() { if (zoomable) setZoom(zoom.t * 0.8); },
    /** Moves the camera back. */
    zoomOut() { if (zoomable) setZoom(zoom.t * 1.25); },
    /** The zoom level, where one is the usual view. */
    get zoomLevel() { return zoom.t; },
    /** Puts the view back to how it started. */
    resetZoom() { setZoom(1); },
    /** Zooming only works on the big room on the timer page. */
    setZoomable(v) {
      if (v === zoomable) return;
      zoomable = v;
      if (!v) setZoom(1);
    },
    /** Frees the WebGL context, so the page does not hold on to a heavy room. */
    dispose() {
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
