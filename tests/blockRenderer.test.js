import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { createBlockRenderer } from '../src/render/blockRenderer.js';

const meshes = (scene) => scene.children.filter((o) => o.isInstancedMesh);

describe('blockRenderer.flush', () => {
  test('uploads only the used part of the instance buffer, not all 16000 slots', () => {
    const scene = new THREE.Scene();
    const r = createBlockRenderer(scene, 16000);
    const h = [0, 1, 2].map((i) => r.add({ x: i, y: 0, z: 0, color: 0xff0000 }));
    r.flush();
    const [plain] = meshes(scene);
    expect(plain.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 3 * 16 }]);
    r.set(h[1], { x: 5, y: 0, z: 0 });
    r.flush();
    expect(plain.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 3 * 16 }]);
  });

  test('colours are re-sent only after blocks are added', () => {
    const scene = new THREE.Scene();
    const r = createBlockRenderer(scene, 100);
    const h = r.add({ x: 0, y: 0, z: 0, color: 0xff0000 });
    r.flush();
    const [plain] = meshes(scene);
    const v = plain.instanceColor.version;
    r.set(h, { x: 1, y: 0, z: 0 });
    r.flush();
    expect(plain.instanceColor.version).toBe(v);
  });
});
