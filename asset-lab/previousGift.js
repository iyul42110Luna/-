import * as THREE from 'three';
import { box } from '../src/render/factoryScene.js';
export function makeGift(parent, size, color) {
  const g = new THREE.Group();
  box(g, size, size, size, color, 0, 0, 0);
  box(g, size * 1.02, size * 1.02, size * 0.18, 0xffd54f, 0, 0, 0);
  box(g, size * 0.18, size * 1.02, size * 1.02, 0xffd54f, 0, 0, 0);
  parent.add(g);
  return g;
}
