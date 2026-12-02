import { describe, test, expect } from 'vitest';
import { ZONE1 } from '../src/world/zone1.js';
import {
  machineBlocks, createZoneState, destroyMachine, destructionRatio, updateCoreOpen, machinesInRadius, resolveMove,
} from '../src/world/zoneState.js';

const rect = (d) => ({ minX: d.x - d.nx * 0.25, maxX: d.x + d.nx * 0.25, minZ: d.z - d.nz * 0.25, maxZ: d.z + d.nz * 0.25 });
const pointRectDist = (p, r) => Math.hypot(Math.max(r.minX - p.x, 0, p.x - r.maxX), Math.max(r.minZ - p.z, 0, p.z - r.maxZ));
const rectGap = (a, b) => Math.max(a.minX - b.maxX, b.minX - a.maxX, a.minZ - b.maxZ, b.minZ - a.maxZ);

describe('ZONE1 layout', () => {
  const all = [...ZONE1.machines, ZONE1.core];

  test('has 20-24 machines plus a core', () => {
    expect(ZONE1.machines.length).toBeGreaterThanOrEqual(20);
    expect(ZONE1.machines.length).toBeLessThanOrEqual(24);
    expect(ZONE1.core).toMatchObject({ id: 'core', x: 14, z: -4, nx: 6, ny: 8, nz: 6, isCore: true });
  });

  test('machine sizes are in range', () => {
    for (const m of ZONE1.machines) {
      expect(m.nx).toBeGreaterThanOrEqual(3); expect(m.nx).toBeLessThanOrEqual(5);
      expect(m.nz).toBeGreaterThanOrEqual(3); expect(m.nz).toBeLessThanOrEqual(5);
      expect(m.ny).toBeGreaterThanOrEqual(3); expect(m.ny).toBeLessThanOrEqual(6);
    }
  });

  test('every machine is inside bounds, off the conveyor row and away from spawn', () => {
    const b = ZONE1.bounds;
    for (const m of all) {
      const r = rect(m);
      expect(r.minX).toBeGreaterThanOrEqual(b.minX); expect(r.maxX).toBeLessThanOrEqual(b.maxX);
      expect(r.minZ).toBeGreaterThanOrEqual(b.minZ); expect(r.maxZ).toBeLessThanOrEqual(b.maxZ);
      expect(r.maxZ < -11 || r.minZ > -9).toBe(true);
      expect(pointRectDist(ZONE1.spawn, r)).toBeGreaterThan(3.0);
    }
  });

  test('machines are at least 1.0 apart', () => {
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        expect(rectGap(rect(all[i]), rect(all[j]))).toBeGreaterThanOrEqual(1.0);
      }
    }
  });

  test('ids are unique', () => {
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
  });
});

describe('machineBlocks', () => {
  test('one block per grid cell', () => {
    expect(machineBlocks({ id: 't', x: 0, z: 0, nx: 4, ny: 5, nz: 3, accent: 0xc62828 })).toHaveLength(60);
  });

  test('blocks sit on a 0.5 grid centered on the machine', () => {
    const b = machineBlocks({ id: 't', x: 0, z: 0, nx: 2, ny: 1, nz: 1, accent: 0xc62828 });
    expect(b.map((v) => v.x)).toEqual([-0.25, 0.25]);
    expect(b[0].y).toBe(0.25);
  });

  test('uses prototype colors', () => {
    const b = machineBlocks({ id: 't', x: 0, z: 0, nx: 3, ny: 3, nz: 3, accent: 0x2e7d32 });
    const colors = new Set(b.map((v) => v.color));
    expect(colors).toEqual(new Set([0x90a4ae, 0x7d919c, 0x2e7d32, 0xffd54f]));
    expect(b.filter((v) => v.glow).every((v) => v.color === 0xffd54f)).toBe(true);
  });
});

const testZone = {
  ...ZONE1,
  machines: [
    { id: 'a', x: 0, z: 0, nx: 3, ny: 3, nz: 3, accent: 0 },
    { id: 'b', x: 5, z: 0, nx: 3, ny: 3, nz: 3, accent: 0 },
    { id: 'c', x: 10, z: 0, nx: 3, ny: 3, nz: 3, accent: 0 },
  ],
  core: { ...ZONE1.core, x: 15, z: 5 },
};

describe('zone state', () => {
  test('destruction ratio and core opening', () => {
    const s = createZoneState(testZone);
    expect(s.totalBlocks).toBe(81);
    expect(destroyMachine(s, 'core')).toBe(false);
    expect(machinesInRadius(s, 0, 0, 0.1)).toEqual(['a']);
    expect(destroyMachine(s, 'a')).toBe(true);
    expect(destroyMachine(s, 'a')).toBe(false);
    expect(updateCoreOpen(s)).toBe(false);
    destroyMachine(s, 'b');
    expect(destructionRatio(s)).toBeCloseTo(2 / 3);
    expect(updateCoreOpen(s)).toBe(false);
    destroyMachine(s, 'c');
    expect(updateCoreOpen(s)).toBe(true);
    expect(updateCoreOpen(s)).toBe(false);
    expect(machinesInRadius(s, 15, 5, 0.1)).toEqual(['core']);
    expect(destroyMachine(s, 'core')).toBe(true);
  });

  test('radius query skips dead machines', () => {
    const s = createZoneState(testZone);
    destroyMachine(s, 'a');
    expect(machinesInRadius(s, 0, 0, 5)).toEqual(['b']);
  });
});

describe('resolveMove', () => {
  test('clamps to zone bounds', () => {
    const s = createZoneState(testZone);
    expect(resolveMove(s, { x: 19, z: 0 }, { x: 25, z: 0 })).toEqual({ x: 19.4, z: 0 });
  });

  test('slides along a machine instead of entering it', () => {
    const s = createZoneState(testZone);
    expect(resolveMove(s, { x: -2, z: 0.3 }, { x: -0.5, z: 0.5 })).toEqual({ x: -2, z: 0.5 });
  });

  test('can walk through where a destroyed machine stood', () => {
    const s = createZoneState(testZone);
    destroyMachine(s, 'a');
    expect(resolveMove(s, { x: -2, z: 0 }, { x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });
});
