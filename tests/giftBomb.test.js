import { describe, test, expect } from 'vitest';
import { createWeaponState, tryFire, bombTargets, bombArc } from '../src/weapons/giftBomb.js';

describe('tryFire', () => {
  test('mashing faster than the cooldown does not fire', () => {
    const ws = createWeaponState();
    expect(tryFire(ws, 0, 0.8)).toBe(true);
    expect(tryFire(ws, 0.5, 0.8)).toBe(false);
    expect(tryFire(ws, 0.8, 0.8)).toBe(true);
  });

  test('holding the button fires once per cooldown', () => {
    const ws = createWeaponState();
    let shots = 0;
    for (let f = 0; f <= 240; f++) if (tryFire(ws, f / 60, 0.8)) shots++; // 0, 0.8, 1.6, 2.4, 3.2, 4.0
    expect(shots).toBe(6);
  });
});

describe('bombTargets', () => {
  test('a single bomb lands on the aim point', () => {
    expect(bombTargets({ x: 0, z: 0 }, { x: 5, z: 0 }, 1)).toEqual([{ x: 5, z: 0 }]);
  });

  test('three bombs fan out sideways', () => {
    const t = bombTargets({ x: 0, z: 0 }, { x: 5, z: 0 }, 3);
    expect(t).toHaveLength(3);
    expect(t[0]).toEqual({ x: 5, z: 0 });
    expect(t[1].x).toBeCloseTo(5);
    expect(Math.abs(t[1].z)).toBeCloseTo(1.2);
    expect(t[2].z).toBeCloseTo(-t[1].z);
  });

  test('two bombs straddle the aim point', () => {
    const t = bombTargets({ x: 0, z: 0 }, { x: 5, z: 0 }, 2);
    expect(Math.abs(t[0].z)).toBeCloseTo(0.6);
    expect(t[1].z).toBeCloseTo(-t[0].z);
  });

  test('aiming at your own feet still works', () => {
    const t = bombTargets({ x: 1, z: 1 }, { x: 1, z: 1 }, 2);
    expect(t).toHaveLength(2);
    expect(t.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);
  });
});

describe('bombArc', () => {
  const a = { x: 0, y: 2, z: 0 };
  const b = { x: 4, y: 0, z: 0 };
  test('starts and ends at the endpoints', () => {
    expect(bombArc(a, b, 0)).toEqual(a);
    expect(bombArc(a, b, 1)).toEqual(b);
  });
  test('peaks 3.2 above the midpoint', () => {
    expect(bombArc(a, b, 0.5).y).toBeCloseTo(1 + 3.2);
  });
  test('clamps t past the end', () => {
    expect(bombArc(a, b, 2)).toEqual(b);
  });
});
