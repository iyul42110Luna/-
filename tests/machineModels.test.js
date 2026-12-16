import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { MODELS, modelKey, partGeometry } from '../src/render/machineModels.js';
import { KINDS } from '../src/world/kinds.js';

describe('machine models', () => {
  test('every destroyable kind, plus the main core, has a model', () => {
    for (const kind of [...Object.keys(KINDS), 'core']) {
      expect(MODELS[kind], kind).toBeTruthy();
      expect(MODELS[kind].length, kind).toBeGreaterThanOrEqual(4);
    }
  });

  test('the core uses its own model; other machines use their kind', () => {
    expect(modelKey({ kind: 'machine', isCore: true })).toBe('core');
    expect(modelKey({ kind: 'machine' })).toBe('machine');
    expect(modelKey({ kind: 'teddy' })).toBe('teddy');
  });

  // What you can hit must match what you see: every part stays inside the unit footprint box
  // (x, z in [-0.5, 0.5], y in [0, 1]), which the game scales to nx*0.5 x ny*0.5 x nz*0.5.
  test('every part fits inside its footprint box', () => {
    const box = new THREE.Box3();
    for (const [kind, parts] of Object.entries(MODELS)) {
      for (const [n, part] of parts.entries()) {
        const g = partGeometry(part);
        g.computeBoundingBox();
        box.copy(g.boundingBox);
        const label = `${kind} part ${n}`;
        expect(box.min.x, label).toBeGreaterThanOrEqual(-0.501);
        expect(box.max.x, label).toBeLessThanOrEqual(0.501);
        expect(box.min.z, label).toBeGreaterThanOrEqual(-0.501);
        expect(box.max.z, label).toBeLessThanOrEqual(0.501);
        expect(box.min.y, label).toBeGreaterThanOrEqual(-0.001);
        expect(box.max.y, label).toBeLessThanOrEqual(1.001);
      }
    }
  });

  test('models are not just one cube: each uses at least two kinds of shape', () => {
    for (const [kind, parts] of Object.entries(MODELS)) {
      expect(new Set(parts.map((p) => p.s)).size, kind).toBeGreaterThanOrEqual(2);
    }
  });
});

import { createMachineModels } from '../src/render/machineModels.js';
import { FACTORY } from '../src/world/factory.js';

describe('createMachineModels', () => {
  const defs = [...FACTORY.zones.flatMap((z) => z.objects), FACTORY.core];
  const at = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); };
  const scaleOf = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixScale(m); };

  test('few draw calls: one instanced mesh per model and material, not per object', () => {
    const models = createMachineModels(new THREE.Scene(), defs);
    expect(defs.length).toBeGreaterThan(100);
    expect(models.meshes.length).toBeLessThan(120);
  });

  test('show places an object at its footprint size; hide removes it; move follows a guard', () => {
    const scene = new THREE.Scene();
    const models = createMachineModels(scene, defs);
    const def = defs.find((d) => d.kind === 'guard');
    const mesh = models.meshes.find((m) => m.count === defs.filter((d) => d.kind === 'guard').length);
    const i = defs.filter((d) => d.kind === 'guard').indexOf(def);
    expect(scaleOf(mesh, i).x).toBe(0); // hidden until shown
    models.show(def);
    expect(at(mesh, i).x).toBeCloseTo(def.x);
    expect(scaleOf(mesh, i).x).toBeCloseTo(def.nx * 0.5);
    expect(scaleOf(mesh, i).y).toBeCloseTo(def.ny * 0.5);
    models.move(def.id, def.x + 3, def.z - 1);
    expect(at(mesh, i).x).toBeCloseTo(def.x + 3);
    expect(at(mesh, i).z).toBeCloseTo(def.z - 1);
    models.hide(def.id);
    expect(scaleOf(mesh, i).x).toBe(0);
  });

  test('accent parts take each object\'s own accent colour', () => {
    const models = createMachineModels(new THREE.Scene(), defs);
    const machines = defs.filter((d) => d.kind === 'machine' && !d.isCore);
    const accent = models.meshes.find((m) => m.userData.material === 'accent' && m.count === machines.length);
    const c = new THREE.Color();
    accent.getColorAt(0, c);
    expect(c.getHex()).toBe(machines[0].accent);
  });
});
