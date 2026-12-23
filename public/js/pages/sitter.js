import * as THREE from 'three';
import { createCharacter } from '../room/character.js';

/**
 * A small scene for the landing page: the person sitting on a cushion with a
 * laptop on their lap, typing. No room, no walls, just them.
 */

/** Builds the picture and hands back the handles the page needs. */
export function createSitter(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  container.replaceChildren(renderer.domElement);
  const el = renderer.domElement;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'A person sitting on a cushion with a laptop on their lap, typing');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // Light, so the person is lit the same way as in the room.
  const key = new THREE.DirectionalLight(0xfff0dd, 2.1);
  key.position.set(1.6, 2.4, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 12;
  key.shadow.camera.left = -2; key.shadow.camera.right = 2;
  key.shadow.camera.top = 2; key.shadow.camera.bottom = -2;
  key.shadow.bias = -0.0012;
  const fill = new THREE.HemisphereLight(0xcfe0ff, 0x6a4a3c, 1.15);
  const rim = new THREE.DirectionalLight(0x9db8ff, 0.7);
  rim.position.set(-2, 1.2, -1.6);
  scene.add(key, fill, rim);

  // A soft shadow on the ground, so the figure does not float.
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(1.3, 48),
    new THREE.ShadowMaterial({ opacity: 0.34 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  // The cushion the person sits on: a flat pillow, not a big round one.
  const cushionMat = new THREE.MeshStandardMaterial({ color: '#c9a882', roughness: 1 });
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20), cushionMat);
  cushion.scale.set(1.25, 0.3, 1.05);
  cushion.position.set(0, 0.09, 0.05);
  cushion.castShadow = cushion.receiveShadow = true;
  scene.add(cushion);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 8, 32), new THREE.MeshStandardMaterial({ color: '#a98a63', roughness: 1 }));
  seam.scale.set(1.22, 1.02, 1);
  seam.rotation.x = Math.PI / 2;
  seam.position.set(0, 0.1, 0.05);
  scene.add(seam);

  // The person, sitting on the cushion. No headphones here: they are at home.
  const person = createCharacter({ withPhones: false });
  person.sitOnFloor();
  person.customise({ skin: '#f0c4a0', hair: '#3b2418', top: '#e8d9c0', hairStyle: 'bob' });
  scene.add(person.root);

  // The laptop, resting on the lap and tipped towards the person.
  const laptop = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: '#b9bfc7', roughness: 0.4, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#20242b', roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.014, 0.24), shellMat);
  base.position.set(0, 0, 0);
  base.castShadow = true;
  const keys = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.004, 0.18), darkMat);
  keys.position.set(0, 0.009, 0.01);
  // The screen leans back, and the face of it points at the person.
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.012), shellMat);
  screen.position.set(0, 0.11, -0.1);
  screen.rotation.x = -0.36;
  screen.castShadow = true;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), new THREE.MeshBasicMaterial({ color: '#7fc4ff', toneMapped: false }));
  glow.position.set(0, 0.113, -0.091);
  glow.rotation.x = -0.36;
  laptop.add(base, keys, screen, glow);
  laptop.position.set(0, 0.17, 0.4);
  laptop.rotation.x = 0.34;
  scene.add(laptop);

  // The light from the screen, on the face.
  const screenLight = new THREE.PointLight(0x9fd0ff, 1.3, 2);
  screenLight.position.set(0, 0.42, 0.55);
  scene.add(screenLight);

  let time = 0, last = 0, visible = false;

  function resize() {
    const w = container.clientWidth, hgt = container.clientHeight;
    if (!w || !hgt) return;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(container);

  // The camera looks at the person from the front and a little to the left.
  const target = new THREE.Vector3(0, 0.42, 0.18);
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.25); last = now;
    time += dt;
    person.update(dt, time);
    // A slow, small drift, so it feels alive without drawing attention.
    const sway = Math.sin(time * 0.35) * 0.02;
    camera.position.set(-0.5 + sway, 0.72, 2.75 - sway * 0.5);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  return {
    setVisible(v) {
      if (v === visible) return;
      visible = v;
      if (v) resize();
      renderer.setAnimationLoop(v ? frame : null);
    },
    resize,
    dispose() {
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
