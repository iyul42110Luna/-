import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { box, makeGift } from '../src/render/factoryScene.js';

describe('box geometry cache', () => {
  test('same-size boxes share one geometry (no per-bomb GPU leak)', () => {
    const g = new THREE.Group();
    const a = box(g, 1, 2, 3, 0xff0000, 0, 0, 0);
    const b = box(g, 1, 2, 3, 0x00ff00, 5, 0, 0);
    expect(a.geometry).toBe(b.geometry);
  });

  test('throwing many gift bombs creates no new geometries after the first', () => {
    const scene = new THREE.Scene();
    const first = makeGift(scene, 0.55, 0xd32f2f);
    const geos = new Set(first.children.map((m) => m.geometry));
    for (let i = 0; i < 50; i++) {
      for (const m of makeGift(scene, 0.55, 0xd32f2f).children) geos.add(m.geometry);
    }
    expect(geos.size).toBe(3);
  });
});
