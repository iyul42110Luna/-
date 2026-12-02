import { describe, test, expect } from 'vitest';
import {
  createInitialProgress, deriveStats, upgradeCost, isUnlocked, canUnlock, unlockWeapon,
} from '../src/state/progress.js';
import { loadProgress, saveProgress } from '../src/state/save.js';
import { WEAPONS, weaponById } from '../src/weapons/catalog.js';
import { SAVE_KEY } from '../src/config.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('unlock and stats', () => {
  test('catalog lists four weapons on keys 1-4 with star prices', () => {
    expect(WEAPONS.map((w) => [w.id, w.key, w.starCost])).toEqual([
      ['bomb', 'Digit1', 0], ['laser', 'Digit2', 5], ['cane', 'Digit3', 10], ['ornament', 'Digit4', 15],
    ]);
    expect(weaponById('cane').name).toBe('지팡이 사탕 부메랑');
  });

  test('new progress has weapons 2-4 locked, bomb always usable', () => {
    const p = createInitialProgress();
    expect(p.unlocked).toEqual({ laser: false, cane: false, ornament: false });
    expect(isUnlocked(p, 'bomb')).toBe(true);
    expect(isUnlocked(p, 'laser')).toBe(false);
  });

  test('unlockWeapon spends stars, refuses when short or already unlocked', () => {
    const p = { ...createInitialProgress(), stars: 5 };
    expect(canUnlock(p, 'laser')).toBe(true);
    const q = unlockWeapon(p, 'laser');
    expect(q.unlocked.laser).toBe(true);
    expect(q.stars).toBe(0);
    const short = { ...p, stars: 4 };
    expect(canUnlock(short, 'laser')).toBe(false);
    expect(unlockWeapon(short, 'laser')).toBe(short);
    expect(unlockWeapon(q, 'laser')).toBe(q);
    expect(unlockWeapon(p, 'bomb')).toBe(p);
  });

  test('weapon stats at level 0 and after upgrades', () => {
    const p = createInitialProgress();
    const s = deriveStats(p);
    expect([s.laserLength, s.laserCooldown, s.laserCount, s.caneDist, s.caneCount, s.ornShards]).toEqual([12, 1.2, 1, 8, 1, 6]);
    const s2 = deriveStats({ ...p, upgrades: { ...p.upgrades, laserRange: 2, ornShards: 3 } });
    expect(s2.laserLength).toBe(16);
    expect(s2.laserHalfWidth).toBeCloseTo(0.59);
    expect(s2.ornShards).toBe(12);
    expect(upgradeCost('laserCount', 0)).toBe(150);
  });
});

describe('save', () => {
  test('old save without unlocked loads all locked', () => {
    const st = memStorage();
    const old = { ...createInitialProgress(), stars: 9 };
    delete old.unlocked;
    st.setItem(SAVE_KEY, JSON.stringify(old));
    const p = loadProgress(st);
    expect(p.stars).toBe(9);
    expect(p.unlocked).toEqual({ laser: false, cane: false, ornament: false });
  });

  test('saved unlocked flags round-trip', () => {
    const st = memStorage();
    const base = createInitialProgress();
    saveProgress({ ...base, unlocked: { ...base.unlocked, cane: true } }, st);
    expect(loadProgress(st).unlocked.cane).toBe(true);
  });

  test('non-boolean unlocked values are ignored', () => {
    const st = memStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ ...createInitialProgress(), unlocked: { laser: 'yes', cane: 1 } }));
    expect(loadProgress(st).unlocked).toEqual({ laser: false, cane: false, ornament: false });
  });
});
