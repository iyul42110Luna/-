import { describe, test, expect } from 'vitest';
import { currentWeapon, nextWeapon, canEvolve, evolve, evolveToast, EVOLVE_STARS } from '../src/weapons/evolution.js';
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

describe('evolution with stars from stage clears', () => {
  test('costs one star', () => {
    expect(EVOLVE_STARS).toBe(1);
  });

  test('needs a star and a next weapon', () => {
    expect(canEvolve(fresh())).toBe(false);
    expect(canEvolve({ ...fresh(), stars: 1 })).toBe(true);
    expect(canEvolve({ ...unlock(fresh(), 'laser', 'cane', 'ornament'), stars: 5 })).toBe(false);
  });

  test('spends a star and moves to the next weapon, whatever the upgrades', () => {
    const { progress, evolved } = evolve({ ...fresh(), stars: 2 });
    expect(evolved).toEqual({ from: 'bomb', to: 'laser' });
    expect(progress.stars).toBe(1);
    expect(currentWeapon(progress)).toBe('laser');
  });

  test('maxing every upgrade no longer evolves on its own', () => {
    const p = maxOut(fresh(), 'bomb');
    expect(canEvolve(p)).toBe(false);
    expect(currentWeapon(p)).toBe('bomb');
  });

  test('without a star nothing changes', () => {
    const p = fresh();
    expect(evolve(p)).toEqual({ progress: p, evolved: null });
  });

  test('does not mutate its input', () => {
    const p = { ...fresh(), stars: 1 };
    evolve(p);
    expect(p.stars).toBe(1);
    expect(p.unlocked.laser).toBe(false);
  });

  test('toast', () => {
    expect(evolveToast({ from: 'bomb', to: 'laser' })).toBe('진화! 선물 폭탄 → 빨간 코 레이저');
  });
});
