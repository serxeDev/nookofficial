import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPortraits } from '../public/js/room/portraits.js';

test('taking a picture leaves a turned model exactly as it stood', () => {
  const none = () => {}, dom = { width: 100, height: 100 };
  const renderer = { domElement: dom, toneMappingExposure: 1.02, getSize: (v) => v.set(100, 100), getPixelRatio: () => 1, setViewport: none, setScissor: none, setScissorTest: none, render: none };
  const room = new THREE.Group(), chair = new THREE.Group(); room.add(chair);
  chair.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1)));
  const draw = createPortraits(renderer, { modelOf: () => chair, hiddenIn: {}, scene: room });
  for (const angle of [0.45, 2, Math.PI, 4.2, -2.5]) {
    chair.position.set(1, 0, 2); chair.rotation.set(0, angle, 0); chair.scale.setScalar(1.2); chair.visible = false;
    draw('chair', { width: 50, height: 50, getContext: () => ({ clearRect: none, drawImage: none }) });
    assert.deepEqual([chair.rotation.x, chair.rotation.y, chair.rotation.z], [0, angle, 0]);
    assert.deepEqual([chair.position.x, chair.position.z, chair.scale.x, chair.visible, chair.parent], [1, 2, 1.2, false, room]);
  }
});
