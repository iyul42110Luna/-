import { describe, test, expect } from 'vitest';
import { Ray, Vector3 } from 'three';
import { aimAtStructure, moveVectorFromKeys } from '../src/systems/input.js';

describe('moveVectorFromKeys (screen-relative for the quarter-view camera)', () => {
  test('no keys, no movement', () => {
    expect(moveVectorFromKeys(new Set())).toEqual({ x: 0, z: 0 });
  });
  test('W moves up-screen, diagonally into the world', () => {
    const w = moveVectorFromKeys(new Set(['KeyW']));
    expect(w.x).toBeCloseTo(-Math.SQRT1_2);
    expect(w.z).toBeCloseTo(-Math.SQRT1_2);
  });
  test('W+D is normalized', () => {
    const wd = moveVectorFromKeys(new Set(['KeyW', 'KeyD']));
    expect(wd.x).toBeCloseTo(0);
    expect(wd.z).toBeCloseTo(-1);
  });
  test('opposite keys cancel without NaN', () => {
    expect(moveVectorFromKeys(new Set(['KeyW', 'KeyS']))).toEqual({ x: 0, z: 0 });
  });
});

test('a mirrored display picks its rotated corner in world coordinates', () => {
  const def = { x: 42, z: -2, nx: 8, ny: 4, nz: 2, yaw: Math.PI / 12, mirrorX: true };
  const ray = new Ray(new Vector3(43.7, 5, -1.25), new Vector3(0, -1, 0));
  const machines = new Map([['display', { def, alive: true }]]);
  expect(aimAtStructure(ray, machines)).toEqual({x:43.7, z:-1.25, targetId:'display'});
  def.mirrorX = false;
  expect(aimAtStructure(ray, machines)).toBeNull();
});

test('raised conveyors can be aimed at even when the ray hits the ground behind them', () => {
  const ray = new Ray(new Vector3(0, 4, -5), new Vector3(0, -1, -2).normalize());
  const conveyor = { def: { kind: 'conveyor', x: 0, z: -10, nx: 9, ny: 3, nz: 4 }, alive: true };
  const machines = new Map([['conveyor', conveyor]]);
  expect(aimAtStructure(ray, machines)).toEqual({ x: 0, z: -10, targetId: 'conveyor' });
  conveyor.alive = false;
  expect(aimAtStructure(ray, machines)).toBeNull();
});
