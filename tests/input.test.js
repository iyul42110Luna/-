import { describe, test, expect } from 'vitest';
import { moveVectorFromKeys } from '../src/systems/input.js';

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
