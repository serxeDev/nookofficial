import * as THREE from 'three';
import { PIECES, ROOM, at, extent, keepIn, problem, freeSpot, walkway } from './layout.js';

const STEP = 0.05;
const snap = (v) => Math.round(v / STEP) * STEP;
const REACH = 0.24; // How far the arrows stand from the piece
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Moving furniture by hand. `room` gives: groups (id to group), person, seatOf(), layout, shown(id),
 * place(id, position), tidy(), settle(), draw() and save(layout).
 */
export function createArrange({ scene, camera, el, room }) {
  let on = false, chosen = null, act = null, listener = () => {};
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mark = flat('#ffffff', 0.2), arrowMat = flat('#ffffff', 0.95), hidden = new THREE.MeshBasicMaterial({ visible: false });
  mark.depthTest = true; // The marker lies under the piece, the arrows show through everything
  const red = new THREE.MeshStandardMaterial({ color: '#e5322d', emissive: '#a30f0f', emissiveIntensity: 0.7, roughness: 0.8, side: THREE.DoubleSide });

  // A frame lying on the floor, or flat on a wall, with an arrow on each side
  const gizmo = new THREE.Group(); gizmo.visible = false; scene.add(gizmo);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mark); base.renderOrder = 10; gizmo.add(base);
  const shape = new THREE.Shape([[0, -0.06], [0.17, -0.06], [0.17, -0.16], [0.39, 0], [0.17, 0.16], [0.17, 0.06], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)));
  const arrows = DIRS.map((d) => {
    const g = new THREE.Group(); g.rotation.z = Math.atan2(d[1], d[0]);
    const pic = new THREE.Mesh(new THREE.ShapeGeometry(shape), arrowMat); pic.renderOrder = 11;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.5), hidden); pad.position.set(0.2, 0, 0); pad.userData.dir = d;
    g.add(pic, pad); gizmo.add(g);
    return g;
  });
  // Drawn just before a red piece: forgetting the depth so far puts that piece in front of what it is stuck in.
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  wipe.renderOrder = 8; wipe.frustumCulled = false; wipe.visible = false; wipe.onBeforeRender = (renderer) => renderer.clearDepth(); scene.add(wipe);

  const pads = arrows.map((a) => a.children[1]);

  const paintRed = (id, yes) => room.groups[id].traverse((o) => {
    if (!o.isMesh) return;
    if (yes && !o.userData.own) { o.userData.own = o.material; o.material = red; o.renderOrder = 9; }
    if (!yes && o.userData.own) { o.material = o.userData.own; o.renderOrder = 0; delete o.userData.own; }
  });
  const wayOpen = () => Boolean(walkway(room.layout, room.shown));

  function refresh(trouble = null) {
    gizmo.visible = Boolean(on && chosen);
    if (gizmo.visible) {
      const p = room.layout[chosen], e = extent(chosen, p), wall = PIECES[chosen].wall ? p[0] : null;
      const mid = [(e[0] + e[1]) / 2, (e[2] + e[3]) / 2, (e[4] + e[5]) / 2];
      const w = wall === 'left' ? e[5] - e[4] : e[1] - e[0], hgt = wall ? e[3] - e[2] : e[5] - e[4];
      if (!wall) { gizmo.position.set(mid[0], 0.05, mid[2]); gizmo.rotation.set(-Math.PI / 2, 0, 0); }
      else if (wall === 'back') { gizmo.position.set(mid[0], mid[1], ROOM.z0 + 0.03); gizmo.rotation.set(0, 0, 0); }
      else { gizmo.position.set(ROOM.x0 + 0.03, mid[1], mid[2]); gizmo.rotation.set(0, Math.PI / 2, 0); }
      base.scale.set(w + 0.12, hgt + 0.12, 1);
      arrows.forEach((a, i) => { const [x, y] = DIRS[i]; a.position.set(x * (w / 2 + REACH - 0.1), y * (hgt / 2 + REACH - 0.1), 0.004); });
    }
    const bad = Boolean(trouble);
    wipe.visible = bad;
    mark.color.set(bad ? '#ff2a2a' : '#ffffff'); mark.opacity = bad ? 0.42 : 0.2; arrowMat.color.set(bad ? '#ff3b3b' : '#ffffff');
    if (chosen) paintRed(chosen, bad);
    room.draw();
  }
  const tell = (text = '', bad = false) => listener({ chosen, text, bad });

  function choose(id) {
    if (chosen) paintRed(chosen, false);
    chosen = id && room.shown(id) ? id : null;
    refresh(); tell();
  }
  /** One step along the arrows of the frame: right and up on screen are positive. */
  const shifted = (id, p, dx, dy) => {
    if (!PIECES[id].wall) return at(p, snap(p[0] + dx), snap(p[1] - dy), p[2]);
    return at(p, p[0], snap(p[1] + (p[0] === 'back' ? dx : -dx)), snap(p[2] + dy));
  };
  const same = (a, b) => a.every((v, i) => (typeof v === 'number' ? Math.abs(v - b[i]) < 0.001 : v === b[i]));
  function finish(text) { room.tidy(); room.settle(); room.save(room.layout); refresh(); tell(text); }

  function nudge(dx, dy) {
    if (!chosen) return;
    const start = room.layout[chosen], needWay = wayOpen();
    // Something in the way is stepped over, to the next free place in that direction.
    for (let n = 1; n < 130; n++) {
      const p = keepIn(chosen, shifted(chosen, start, dx * STEP * n, dy * STEP * n));
      if (n > 1 && same(p, keepIn(chosen, shifted(chosen, start, dx * STEP * (n - 1), dy * STEP * (n - 1))))) break;
      if (!same(p, start) && !problem(chosen, p, room.layout, room.shown, needWay)) { room.place(chosen, p); finish(); return; }
    }
    tell('There is no free place further that way.', true);
  }
  function rotate() {
    if (!chosen || PIECES[chosen].wall) return;
    const p = room.layout[chosen], spot = freeSpot(chosen, at(p, p[0], p[1], (p[2] + 3) % 4), room.layout, room.shown, { needWay: wayOpen(), within: 1.5 });
    if (!spot) { tell('There is not enough room to turn it here. Move it somewhere more open first.', true); return; }
    room.place(chosen, spot); finish();
  }
  /** Makes the piece bigger or smaller, moving it a little when it needs the room. Returns whether it worked. */
  function resize(size) {
    if (!chosen) return false;
    const [a, b, c] = room.layout[chosen], spot = freeSpot(chosen, [a, b, c, size], room.layout, room.shown, { needWay: wayOpen(), within: 1 });
    if (!spot) { tell('There is not enough room for that size here. Move it somewhere more open first.', true); return false; }
    room.place(chosen, spot); finish(); return true;
  }
  /** Back to where the piece first stood, or as close to it as fits. */
  function home() {
    if (!chosen) return;
    const spot = freeSpot(chosen, [...PIECES[chosen].home], room.layout, room.shown, { needWay: wayOpen() });
    if (!spot) { tell('Something is standing in its old place.', true); return; }
    room.place(chosen, spot); finish();
  }

  // Pointer
  const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), point = new THREE.Vector3(), plane = new THREE.Plane();
  const aim = (e) => { const r = el.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); caster.setFromCamera(ndc, camera); };
  const visible = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function pieceAt() {
    const owner = new Map([[room.person, room.seatOf()]]);
    for (const [id, g] of Object.entries(room.groups)) if (room.shown(id)) owner.set(g, id);
    const found = caster.intersectObjects([...owner.keys()], true).find((f) => visible(f.object));
    if (!found) return null;
    let o = found.object; while (!owner.has(o)) o = o.parent;
    return { id: owner.get(o), y: found.point.y };
  }
  const onPlane = (nx, ny, nz, c) => { plane.normal.set(nx, ny, nz); plane.constant = -c; return caster.ray.intersectPlane(plane, point); };
  const floorPoint = (y) => { const p = onPlane(0, 1, 0, y); return p && [p.x, p.z]; };
  function wallPoint(side) {
    if (side !== 'left') { const p = onPlane(0, 0, 1, ROOM.z0); if (p && (side || p.x >= ROOM.x0)) return ['back', p.x, p.y]; }
    const p = onPlane(1, 0, 0, ROOM.x0);
    return p && ['left', p.z, p.y];
  }

  /** Returns true when the press belongs to a piece, so the view stays put. */
  function down(e) {
    aim(e);
    const pad = chosen && caster.intersectObjects(pads, false)[0], hit = pad ? null : pieceAt();
    if (!pad && !hit) return false;
    if (hit && hit.id !== chosen) choose(hit.id);
    const p = room.layout[chosen], wall = PIECES[chosen].wall, y = pad ? 0.05 : Math.min(hit.y, 1.2);
    const grab = wall ? wallPoint(p[0]) : floorPoint(y);
    if (!grab) return true;
    act = { id: chosen, dir: pad?.object.userData.dir, start: p, good: p, y, needWay: wayOpen(), x: e.clientX, cy: e.clientY, moved: false, trouble: null,
      off: wall ? [grab[1] - p[1], grab[2] - p[2]] : [grab[0] - p[0], grab[1] - p[1]] };
    return true;
  }
  function move(e) {
    if (!act) {
      aim(e);
      el.style.cursor = (chosen && caster.intersectObjects(pads, false)[0]) || pieceAt() ? 'move' : '';
      return;
    }
    if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.cy) < 4) return;
    act.moved = true; aim(e);
    const { id, start, dir, off } = act;
    let p;
    if (PIECES[id].wall) {
      const to = wallPoint(dir ? start[0] : null); if (!to) return;
      const turned = to[0] !== start[0]; // Round the corner, onto the other wall
      p = at(start, to[0], snap(to[1] - (turned ? 0 : off[0])), snap(to[2] - off[1]));
      if (dir) p = dir[0] ? at(start, p[0], p[1], start[2]) : at(start, p[0], start[1], p[2]);
    } else {
      const to = floorPoint(act.y); if (!to) return;
      p = at(start, snap(to[0] - off[0]), snap(to[1] - off[1]), start[2]);
      if (dir) p = dir[0] ? at(start, p[0], start[1], start[2]) : at(start, start[0], p[1], start[2]);
    }
    p = keepIn(id, p);
    if (same(p, room.layout[id])) return;
    act.trouble = problem(id, p, room.layout, room.shown, act.needWay);
    if (!act.trouble) act.good = p;
    room.place(id, p); refresh(act.trouble);
    tell(act.trouble || '', Boolean(act.trouble));
  }
  function up(cancelled = false) {
    if (!act) return;
    const { id, moved, dir, start, good, trouble } = act;
    act = null;
    if (!moved) { if (dir && !cancelled) nudge(dir[0] * 2, dir[1] * 2); return; }
    room.place(id, cancelled ? start : good);
    if (cancelled) { room.settle(); refresh(); tell(); } else finish(trouble ? `${trouble} It went back to the last place that was free.` : '');
  }

  return {
    get on() { return on; }, get busy() { return Boolean(act); }, get chosen() { return chosen; }, get pulling() { return Boolean(act?.dir); },
    set(v) { if (v === on) return; if (act) up(true); if (!v) choose(null); on = v; el.style.cursor = ''; refresh(); tell(); },
    listen(fn) { listener = fn; }, placeOf: (id) => room.layout[id], choose, nudge, rotate, resize, home, down, move, up,
    refresh() { if (act) return; if (chosen && !room.shown(chosen)) choose(null); else refresh(); },
  };
}
