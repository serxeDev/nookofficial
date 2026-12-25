import * as THREE from 'three';

// Joint angles in radians. Each pose is blended into, never snapped.
const POSES = {
  stand: { torso: 0, headX: 0, headY: 0, armX: 0.05, armZ: 0.12, elbow: -0.15, hipL: 0, hipR: 0, kneeL: 0, kneeR: 0 },
  focus: { torso: 0.12, headX: 0.16, headY: 0, armX: -0.75, armZ: -0.12, elbow: -0.95, hipL: -1.52, hipR: -1.52, kneeL: 1.5, kneeR: 1.5 },
  idle: { torso: -0.06, headX: -0.02, headY: 0.2, armX: -0.45, armZ: 0.02, elbow: -0.75, hipL: -1.5, hipR: -1.5, kneeL: 1.35, kneeR: 1.6 },
  break: { torso: -0.3, headX: 0.12, headY: 0.5, armX: -0.4, armZ: -0.22, elbow: -1.45, hipL: -1.3, hipR: -1.95, kneeL: 0.05, kneeR: 1.05 },
};
// Hip heights on the chair, on the bed and on foot
const SIT = 0.47, LIE = 0.67, WALK = 0.53;

export function createCharacter() {
  // Set again whenever the furniture moves: where to sit, rest and walk, and which way to face
  let DESK = [0.6, SIT, -1.36], BED = [-2.3, LIE, -1.72], ROUTE = [[0.6, WALK, -0.74], [-1.9, WALK, -0.82]], look = POSES.break.headY;
  let FACING = { break: Math.PI / 2, focus: Math.PI, idle: 0.45 }; // Along the bed, at the desk, out to the room

  const mats = {};
  const mat = (name, color, rough = 0.85) => (mats[name] ??= new THREE.MeshStandardMaterial({ color, roughness: rough }));
  const skin = mat('skin', '#f0c4a0'), hair = mat('hair', '#3b2418', 0.7), top = mat('top', '#e8d9c0', 1), trousers = mat('trousers', '#4a4f63', 1), sock = mat('sock', '#f3ece0', 1), dark = mat('dark', '#2a1c17', 0.35);
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const limb = (r, len) => { const g = new THREE.CapsuleGeometry(r, len, 6, 14); g.translate(0, -len / 2, 0); return g; };

  const root = new THREE.Group();
  root.position.set(...DESK);
  root.rotation.y = FACING.idle;

  // Torso
  const torso = joint(root, 0, 0, 0);
  const body = mesh(new THREE.CapsuleGeometry(0.165, 0.2, 8, 20), top, 0, 0.19, 0);
  body.scale.set(1.08, 1, 0.9);
  torso.add(body, mesh(new THREE.TorusGeometry(0.095, 0.04, 10, 20).rotateX(Math.PI / 2), top, 0, 0.375, 0));
  root.add(mesh(new THREE.SphereGeometry(0.165, 18, 14).scale(1.05, 0.7, 0.95), trousers));

  // Head
  const head = joint(torso, 0, 0.4, 0);
  const skull = mesh(new THREE.SphereGeometry(0.25, 32, 24), skin, 0, 0.21, 0);
  skull.scale.set(1, 0.95, 0.96);
  head.add(skull);
  const eyes = [-1, 1].map((s) => { const e = mesh(new THREE.SphereGeometry(0.026, 12, 10).scale(1, 1.35, 0.6), dark, s * 0.09, 0.185, 0.228); e.castShadow = false; head.add(e); return e; });
  const blush = new THREE.MeshStandardMaterial({ color: '#e0755c', transparent: true, opacity: 0.45, roughness: 1 });
  for (const s of [-1, 1]) { const b = mesh(new THREE.SphereGeometry(0.034, 12, 8).scale(1, 0.6, 0.3), blush, s * 0.145, 0.135, 0.193); b.castShadow = false; b.rotation.y = s * 0.6; head.add(b); }
  const smile = mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12, Math.PI).rotateZ(Math.PI), dark, 0, 0.135, 0.232); smile.castShadow = false;
  head.add(smile, mesh(new THREE.SphereGeometry(0.02, 10, 8), skin, 0, 0.165, 0.242));

  // Hair
  const cap = mesh(new THREE.SphereGeometry(0.272, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.47), hair, 0, 0.22, -0.012);
  cap.rotation.x = -0.42;
  const fringe = mesh(new THREE.SphereGeometry(0.13, 18, 12).scale(1.25, 0.55, 0.55), hair, -0.06, 0.375, 0.15); fringe.rotation.set(0.7, -0.2, 0.25);
  head.add(cap, fringe, mesh(new THREE.SphereGeometry(0.262, 28, 20).scale(1, 0.92, 0.72), hair, 0, 0.215, -0.085));
  const styles = { short: new THREE.Group(), bob: new THREE.Group(), bun: new THREE.Group(), long: new THREE.Group() };
  styles.bob.add(mesh(new THREE.SphereGeometry(0.28, 28, 20).scale(1.04, 0.85, 0.74), hair, 0, 0.13, -0.075));
  styles.bun.add(mesh(new THREE.SphereGeometry(0.115, 20, 16), hair, 0, 0.5, -0.1));
  const longHair = mesh(new THREE.CapsuleGeometry(0.2, 0.26, 8, 20).scale(1.2, 1, 0.55), hair, 0, 0.02, -0.15);
  styles.long.add(longHair, mesh(new THREE.SphereGeometry(0.27, 24, 18).scale(1.04, 0.85, 0.72), hair, 0, 0.13, -0.08));
  head.add(...Object.values(styles));

  // Headphones, worn only while focusing
  const phones = new THREE.Group();
  const shell = mat('phones', '#d65f3c', 0.5);
  phones.add(mesh(new THREE.TorusGeometry(0.292, 0.02, 10, 32, Math.PI), shell, 0, 0.215, 0));
  for (const s of [-1, 1]) phones.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 20).rotateZ(Math.PI / 2), shell, s * 0.285, 0.2, 0));
  head.add(phones);

  // Limbs
  const arms = [-1, 1].map((s) => {
    const shoulder = joint(torso, s * 0.175, 0.3, 0);
    shoulder.add(mesh(limb(0.056, 0.17), top));
    const elbow = joint(shoulder, 0, -0.18, 0);
    elbow.add(mesh(limb(0.05, 0.13), top), mesh(new THREE.SphereGeometry(0.05, 14, 12), skin, 0, -0.18, 0));
    return { s, shoulder, elbow };
  });
  const legs = [-1, 1].map((s) => {
    const hip = joint(root, s * 0.088, 0, 0);
    hip.add(mesh(limb(0.079, 0.21), trousers));
    const knee = joint(hip, 0, -0.23, 0);
    knee.add(mesh(limb(0.066, 0.18), trousers), mesh(new THREE.SphereGeometry(0.072, 16, 12).scale(0.9, 0.7, 1.45), sock, 0, -0.245, 0.04));
    return { hip, knee };
  });

  // A mug for breaks
  const mug = new THREE.Group();
  const cup = mat('mug', '#d9703f', 0.5);
  mug.add(mesh(new THREE.CylinderGeometry(0.05, 0.043, 0.09, 20), cup), mesh(new THREE.TorusGeometry(0.028, 0.009, 8, 16), cup, 0.058, 0, 0));
  mug.position.set(0, 0.2, 0.3);
  torso.add(mug);

  const now = { ...POSES.focus };
  let activity = 'idle', path = [], step = 0, seat = 'idle', climb = null, blink = 2;
  let swivel = 0, chairAngle = FACING.idle;

  function place() {
    const p = { ...POSES[activity], ...(activity === 'break' && { headY: look }) };
    root.position.set(...(activity === 'break' ? BED : DESK));
    root.rotation.y = FACING[activity];
    chairAngle = activity === 'break' ? FACING.idle : FACING[activity];
    Object.assign(now, p);
    swivel = 0; path = []; climb = null; seat = activity;
  }

  function setSpots(s) {
    DESK = [s.seat[0], SIT, s.seat[1]]; BED = [s.rest[0], LIE, s.rest[1]]; look = s.look;
    ROUTE = s.way.map(([x, z]) => [x, WALK, z]);
    FACING = { break: Math.PI / 2 + s.bedTurn, focus: Math.PI + s.deskTurn, idle: 0.45 + s.deskTurn };
    place();
  }

  function setActivity(next, instant) {
    if (next === activity && !instant) return;
    const moves = (next === 'break') !== (activity === 'break');
    activity = next;
    if (instant) { place(); return; }
    if (swivel > 0 && next !== 'break') { swivel = 0; path = []; seat = next; return; } // Had not stood up yet
    if (!moves) { if (!path.length) seat = next; return; }
    // Turning round halfway starts from the nearest point of the route.
    if (next === 'break' && !path.length) swivel = 0.9; // Turn the chair to the room before standing up
    const order = next === 'break' ? ROUTE : [...ROUTE].reverse();
    let from = 0;
    if (path.length) {
      let best = Infinity;
      order.forEach((q, i) => { const d = Math.hypot(q[0] - root.position.x, q[2] - root.position.z); if (d < best) { best = d; from = i; } });
    }
    path = [...order.slice(from), next === 'break' ? BED : DESK];
    climb = null;
    seat = null;
  }

  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const turn = (a, b, k, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-k * dt));

  function update(dt, t) {
    let pose = POSES[seat] || POSES.stand, face = FACING[seat] ?? FACING.idle, walking = false;
    const seated = swivel > 0 || (!path.length && seat !== 'break');
    if (swivel > 0) {
      swivel -= dt;
      face = FACING.idle;
      pose = POSES.idle;
    } else if (path.length) {
      const [x, y, z] = path[0], last = path.length === 1;
      const dx = x - root.position.x, dz = z - root.position.z, flat = Math.hypot(dx, dz);
      if (last) {
        // Sit down or climb on: an arc from here to the seat.
        climb ??= { k: 0, from: root.position.clone() };
        climb.k = Math.min(1, climb.k + dt / 1.1);
        const e = climb.k * climb.k * (3 - 2 * climb.k);
        root.position.set(climb.from.x + (x - climb.from.x) * e, climb.from.y + (y - climb.from.y) * e + Math.sin(Math.PI * e) * (activity === 'break' ? 0.24 : 0.08), climb.from.z + (z - climb.from.z) * e);
        face = activity === 'break' ? FACING.break : FACING.idle;
        pose = POSES[activity === 'break' ? 'break' : 'idle'];
        if (climb.k === 1) { path = []; climb = null; seat = activity; }
      } else {
        walking = true;
        face = Math.atan2(dx, dz);
        const move = Math.min(flat, dt * 0.85);
        root.position.x += (dx / (flat || 1)) * move;
        root.position.z += (dz / (flat || 1)) * move;
        root.position.y = damp(root.position.y, y, 9, dt);
        if (flat < 0.05) path.shift();
        pose = POSES.stand;
      }
    }
    root.rotation.y = turn(root.rotation.y, face, 7, dt);
    if (seated) chairAngle = root.rotation.y;
    for (const k in now) now[k] = damp(now[k], k === 'headY' && pose === POSES.break ? look : pose[k], 7, dt);

    const breath = Math.sin(t * 1.7);
    const swing = walking ? Math.sin((step += dt * 8.5)) : 0;
    const typing = seat === 'focus' ? 1 : 0;
    const resting = seat === 'break' ? 1 : 0;
    body.scale.y = 1 + breath * 0.012;
    torso.rotation.x = now.torso + breath * 0.008;
    head.rotation.set(now.headX + Math.sin(t * 0.6) * 0.03 + typing * Math.sin(t * 2.6) * 0.03, now.headY + Math.sin(t * 0.33) * (resting ? 0.05 : 0.07), resting * 0.05);
    if (walking) body.parent.position.y = Math.abs(swing) * 0.018; else torso.position.y = damp(torso.position.y, 0, 8, dt);
    arms.forEach(({ s, shoulder, elbow }) => {
      shoulder.rotation.set(now.armX - swing * s * 0.5 - resting * Math.max(0, Math.sin(t * 0.5) - 0.8) * 0.8, 0, s * now.armZ);
      elbow.rotation.x = now.elbow + typing * Math.sin(t * 13 + s * 1.4) * 0.06 * (Math.sin(t * 0.9) > -0.6 ? 1 : 0);
    });
    legs.forEach(({ hip, knee }, i) => {
      const side = i ? 1 : -1;
      hip.rotation.x = (i ? now.hipR : now.hipL) + swing * side * 0.55;
      knee.rotation.x = (i ? now.kneeR : now.kneeL) + (walking ? Math.max(0, -swing * side) * 0.7 : 0) + (seat === 'idle' && i ? Math.sin(t * 2) * 0.08 : 0);
    });
    blink -= dt;
    if (blink < -0.13) blink = 2 + Math.random() * 3.5;
    eyes.forEach((e) => { e.scale.y = blink < 0 ? 0.12 : 1; });
    phones.visible = activity === 'focus' && !path.length;
    mug.visible = seat === 'break';
    mug.position.y = 0.215 + Math.max(0, Math.sin(t * 0.5) - 0.8) * 0.35;
  }

  return {
    root, update, setActivity, setSpots,
    get chairAngle() { return chairAngle; },
    customise(o) { skin.color.set(o.skin); hair.color.set(o.hair); top.color.set(o.top); if (o.trousers) trousers.color.set(o.trousers); if (o.sock) sock.color.set(o.sock); for (const [k, g] of Object.entries(styles)) g.visible = k === o.hairStyle; },
  };
}
