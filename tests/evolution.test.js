import { describe, test, expect } from 'vitest';
import { currentWeapon, nextWeapon, remainingToEvolve, evolveIfReady, evolveToast } from '../src/weapons/evolution.js';
import { createInitialProgress } from '../src/state/progress.js';
import { UPGRADES } from '../src/config.js';

const fresh = () => createInitialProgress();
const maxOut = (p, weapon) => {
  const upgrades = { ...p.upgrades };
  for (const [id, d] of Object.entries(UPGRADES)) if (d.weapon === weapon) upgrades[id] = d.maxLevel;
  return { ...p, upgrades };
};
const unlock = (p, ...ids) => ({ ...p, unlocked: { ...p.unlocked, ...Object.fromEntries(ids.map((i) => [i, true])) } });

describe('current weapon', () => {
  test('starts as the gift bomb', () => {
    expect(currentWeapon(fresh())).toBe('bomb');
    expect(nextWeapon(fresh())).toBe('laser');
  });

  test('is the furthest evolution reached (old saves keep their best weapon)', () => {
    expect(currentWeapon(unlock(fresh(), 'laser'))).toBe('laser');
    expect(currentWeapon(unlock(fresh(), 'laser', 'cane', 'ornament'))).toBe('ornament');
    expect(currentWeapon(unlock(fresh(), 'cane'))).toBe('cane'); // a skipped unlock from the old shop
    expect(nextWeapon(unlock(fresh(), 'ornament'))).toBe(null);
  });
});

describe('evolution', () => {
  test('remaining upgrades until the next evolution', () => {
    expect(remainingToEvolve(fresh())).toBe(12);
    const p = fresh();
    expect(remainingToEvolve({ ...p, upgrades: { ...p.upgrades, bombRange: 5, bombCount: 1 } })).toBe(6);
  });

  test('nothing happens until every upgrade of the current weapon is maxed', () => {
    const p = { ...fresh(), upgrades: { ...fresh().upgrades, bombRange: 5, bombRate: 5, bombCount: 1 } };
    expect(evolveIfReady(p)).toEqual({ progress: p, evolved: null });
  });

  test('maxing the gift bomb evolves into the laser', () => {
    const { progress, evolved } = evolveIfReady(maxOut(fresh(), 'bomb'));
    expect(evolved).toEqual({ from: 'bomb', to: 'laser' });
    expect(currentWeapon(progress)).toBe('laser');
    expect(progress.unlocked.laser).toBe(true);
  });

  test('the ornament grenade is final', () => {
    const p = maxOut(unlock(fresh(), 'laser', 'cane', 'ornament'), 'ornament');
    expect(evolveIfReady(p)).toEqual({ progress: p, evolved: null });
    expect(remainingToEvolve(p)).toBe(0);
  });

  test('evolving does not mutate its input', () => {
    const p = maxOut(fresh(), 'bomb');
    evolveIfReady(p);
    expect(p.unlocked.laser).toBe(false);
  });

  test('toast', () => {
    expect(evolveToast({ from: 'bomb', to: 'laser' })).toBe('진화! 선물 폭탄 → 빨간 코 레이저');
  });
});
