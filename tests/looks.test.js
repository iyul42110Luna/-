import { describe, test, expect } from 'vitest';
import { weaponLevel, weaponMaxLevel, weaponTier, tierUps, tierToast, LOOKS } from '../src/weapons/looks.js';
import { createInitialProgress } from '../src/state/progress.js';

const withUpgrades = (u) => {
  const p = createInitialProgress();
  return { ...p, upgrades: { ...p.upgrades, ...u } };
};

describe('weapon level', () => {
  test('sums only that weapon\'s upgrades', () => {
    const p = withUpgrades({ bombRange: 2, bombRate: 1, bombCount: 1, laserRate: 4, moveSpeed: 5 });
    expect(weaponLevel(p, 'bomb')).toBe(4);
    expect(weaponLevel(p, 'laser')).toBe(4);
    expect(weaponLevel(p, 'cane')).toBe(0);
  });

  test('max levels', () => {
    expect(weaponMaxLevel('bomb')).toBe(12);
    expect(weaponMaxLevel('laser')).toBe(12);
    expect(weaponMaxLevel('cane')).toBe(12);
    expect(weaponMaxLevel('ornament')).toBe(13);
  });
});

describe('weapon tier', () => {
  test('thresholds 0-2 / 3-6 / 7+ / all maxed', () => {
    expect(weaponTier(withUpgrades({ bombRange: 2 }), 'bomb')).toBe(0);
    expect(weaponTier(withUpgrades({ bombRange: 3 }), 'bomb')).toBe(1);
    expect(weaponTier(withUpgrades({ bombRange: 5, bombRate: 1 }), 'bomb')).toBe(1);
    expect(weaponTier(withUpgrades({ bombRange: 5, bombRate: 2 }), 'bomb')).toBe(2);
    expect(weaponTier(withUpgrades({ bombRange: 5, bombRate: 5, bombCount: 1 }), 'bomb')).toBe(2);
    expect(weaponTier(withUpgrades({ bombRange: 5, bombRate: 5, bombCount: 2 }), 'bomb')).toBe(3);
  });

  test('tier 3 needs every item maxed, not just a high total', () => {
    expect(weaponTier(withUpgrades({ ornRange: 5, ornRate: 5, ornShards: 2 }), 'ornament')).toBe(2);
    expect(weaponTier(withUpgrades({ ornRange: 5, ornRate: 5, ornShards: 3 }), 'ornament')).toBe(3);
  });
});

describe('tier ups', () => {
  test('reports only weapons whose tier rose', () => {
    const before = withUpgrades({ bombRange: 2, laserRange: 3 });
    const after = withUpgrades({ bombRange: 3, laserRange: 4 });
    expect(tierUps(before, after)).toEqual([{ weapon: 'bomb', tier: 1 }]);
    expect(tierUps(after, after)).toEqual([]);
  });

  test('toast text', () => {
    expect(tierToast({ weapon: 'bomb', tier: 2 })).toBe('선물 폭탄 2단계 강화!');
    expect(tierToast({ weapon: 'laser', tier: 3 })).toBe('빨간 코 레이저 최대 강화!');
  });
});

describe('LOOKS', () => {
  test('every weapon has 4 tiers that only grow', () => {
    for (const w of ['bomb', 'laser', 'cane', 'ornament']) {
      expect(LOOKS[w]).toHaveLength(4);
      for (let t = 1; t < 4; t++) expect(LOOKS[w][t].scale).toBeGreaterThan(LOOKS[w][t - 1].scale);
    }
  });

  test('colours are integers', () => {
    for (const tiers of Object.values(LOOKS)) {
      for (const look of tiers) {
        for (const [k, v] of Object.entries(look)) {
          if (['color', 'box', 'ribbon', 'ball', 'band'].includes(k)) expect(Number.isInteger(v)).toBe(true);
        }
      }
    }
  });
});
