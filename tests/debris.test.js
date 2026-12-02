import { describe, test, expect } from 'vitest';
import { clampDt, createDebris, spawnBurst, stepDebris } from '../src/fx/debris.js';
import { FACTORY } from '../src/world/factory.js';

const ZONE1 = FACTORY.zones[0];

const half = () => 0.5;
const origin = { x: 0, y: 1, z: 0 };

describe('clampDt', () => {
  test('caps long frames and rejects negative ones', () => {
    expect(clampDt(1.5)).toBe(0.05);
    expect(clampDt(-1)).toBe(0);
    expect(clampDt(0.016)).toBe(0.016);
  });
});

describe('spawnBurst', () => {
  test('throws blocks outward and upward', () => {
    const sys = createDebris(3);
    const removed = spawnBurst(sys, [{ x: 1, y: 0.25, z: 0, handle: 1 }], origin, half);
    expect(removed).toEqual([]);
    expect(sys.items).toHaveLength(1);
    expect(sys.items[0].vy).toBeGreaterThan(7);
    expect(sys.items[0].vx).toBeGreaterThan(0);
    expect(sys.items[0].handle).toBe(1);
  });

  test('drops the oldest pieces when over the cap', () => {
    const sys = createDebris(3);
    spawnBurst(sys, [{ x: 1, y: 0.25, z: 0, handle: 1 }], origin, half);
    const removed = spawnBurst(sys, [2, 3, 4].map((h) => ({ x: 0, y: 0.25, z: 0, handle: h })), origin, half);
    expect(sys.items).toHaveLength(3);
    expect(removed.map((r) => r.handle)).toEqual([1]);
  });
});

describe('stepDebris', () => {
  test('gravity pulls down at 22 units/s^2', () => {
    const sys = createDebris();
    spawnBurst(sys, [{ x: 1, y: 0.25, z: 0, handle: 1 }], origin, half);
    const vy0 = sys.items[0].vy;
    stepDebris(sys, 0.01, ZONE1.bounds);
    expect(sys.items[0].vy).toBeCloseTo(vy0 - 0.22);
  });

  test('never sinks below the floor, even with huge clamped frames', () => {
    const sys = createDebris();
    spawnBurst(sys, [{ x: 1, y: 0.25, z: 0, handle: 1 }], origin, half);
    for (let i = 0; i < 200; i++) stepDebris(sys, clampDt(10), ZONE1.bounds);
    expect(sys.items.every((p) => p.y >= 0.24)).toBe(true);
  });

  test('stays inside zone bounds', () => {
    const sys = createDebris();
    sys.items.push({ x: 19.9, y: 1, z: 0, vx: 50, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, scale: 1, rest: 0, handle: 1 });
    for (let i = 0; i < 20; i++) stepDebris(sys, 0.05, ZONE1.bounds);
    expect(sys.items[0].x).toBeLessThanOrEqual(ZONE1.bounds.maxX);
  });

  test('with expire off (the ending ruins), settled pieces stay', () => {
    const sys = createDebris();
    sys.items.push({ x: 0, y: 0.24, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, scale: 1, rest: 0, handle: 9 });
    const gone = [];
    for (let t = 0; t < 30; t += 0.05) gone.push(...stepDebris(sys, 0.05, ZONE1.bounds, { expire: false }));
    expect(gone).toEqual([]);
    expect(sys.items[0].scale).toBe(1);
  });

  test('settled pieces shrink away about 4.5s after coming to rest', () => {
    const sys = createDebris();
    sys.items.push({ x: 0, y: 0.24, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, scale: 1, rest: 0, handle: 9 });
    const gone = [];
    let t = 0;
    for (; t < 4.0; t += 0.05) gone.push(...stepDebris(sys, 0.05, ZONE1.bounds));
    expect(gone).toEqual([]);
    for (; t < 4.6; t += 0.05) gone.push(...stepDebris(sys, 0.05, ZONE1.bounds));
    expect(gone.map((g) => g.handle)).toEqual([9]);
    expect(sys.items).toHaveLength(0);
  });
});
