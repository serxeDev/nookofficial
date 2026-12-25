import * as THREE from 'three';

/**
 * Pictures of single items, taken from the very models that stand in the room.
 * An item is put on an empty stage, drawn in a corner of the room's own canvas, copied out and put back.
 * The room is drawn over it straight after, so nobody sees it happen.
 */
export function createPortraits(renderer, { modelOf, hiddenIn, scene }) {
  const stage = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.01, 60);
  const key = new THREE.DirectionalLight('#fff3e2', 2.4); key.position.set(-1.5, 2.2, 1.5); camera.add(key);
  stage.add(camera, new THREE.HemisphereLight('#ffffff', '#8d7a6c', 2));
  const size = new THREE.Vector2(), box = new THREE.Box3(), mid = new THREE.Vector3(), half = new THREE.Vector3();
  const dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), corner = new THREE.Vector3();
  const T = Math.tan(THREE.MathUtils.degToRad(12));

  /** How far back the camera must stand for the whole box to fit. */
  function distance(az, tilt) {
    dir.set(Math.sin(az) * Math.cos(tilt), Math.sin(tilt), Math.cos(az) * Math.cos(tilt));
    side.set(Math.cos(az), 0, -Math.sin(az)); up.crossVectors(dir, side);
    let far = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
      far = Math.max(far, Math.max(Math.abs(corner.dot(side)), Math.abs(corner.dot(up))) / T + corner.dot(dir));
    }
    return far * 1.06;
  }
  function shoot(what, eye, canvas) {
    renderer.getSize(size);
    const ratio = renderer.getPixelRatio(), px = Math.floor(Math.min(canvas.width, Math.min(size.x, size.y) * ratio)), css = px / ratio;
    renderer.setViewport(0, 0, css, css); renderer.setScissor(0, 0, css, css); renderer.setScissorTest(true);
    renderer.render(what, eye);
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, canvas.width, canvas.height);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y);
  }

  /** Draws an item. With `turning` it keeps one distance, so it does not seem to grow while it turns. */
  return function draw(id, canvas, { az = 0.6, tilt = 0.38, turning = false, closer = 1 } = {}) {
    if (id === 'light') { // The light is best seen on the whole room
      camera.position.set(Math.sin(0.68) * Math.cos(0.46), Math.sin(0.46), Math.cos(0.68) * Math.cos(0.46)).multiplyScalar(19).add(mid.set(0, 1.1, 0));
      camera.lookAt(mid); camera.updateMatrixWorld();
      shoot(scene, camera, canvas);
      return;
    }
    const o = modelOf(id), { parent, visible } = o, was = [o.position.clone(), o.rotation.clone(), o.scale.clone()], off = [];
    // The angles are kept as they are written. Going through a quaternion would hand back a flipped set past a
    // quarter turn, and the chair and the character, which turn on from their own angle, would start to spin.
    const hide = new Set(hiddenIn[id] || []);
    o.traverse((c) => { if (c !== o && c.visible && (c.isLight || hide.has(c))) { c.visible = false; off.push(c); } });
    stage.add(o); o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    o.updateMatrixWorld(true); box.makeEmpty();
    o.traverseVisible((c) => { if (c.isMesh) { c.geometry.boundingBox || c.geometry.computeBoundingBox(); box.union(new THREE.Box3().copy(c.geometry.boundingBox).applyMatrix4(c.matrixWorld)); } });
    box.getCenter(mid); box.getSize(half).multiplyScalar(0.5);
    o.position.copy(mid).negate();
    const far = turning ? Math.max(...[0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8].map((a) => distance(a, tilt))) : 0;
    const near = distance(az, tilt);
    camera.position.copy(dir).multiplyScalar((far || near) * closer); camera.lookAt(0, 0, 0);
    const exposure = renderer.toneMappingExposure; renderer.toneMappingExposure = 1;
    shoot(stage, camera, canvas);
    renderer.toneMappingExposure = exposure;
    parent.add(o); o.visible = visible; o.position.copy(was[0]); o.rotation.copy(was[1]); o.scale.copy(was[2]);
    off.forEach((c) => { c.visible = true; });
  };
}
