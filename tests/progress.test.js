import { describe, test, expect } from 'vitest';
import {
  createInitialProgress, upgradeCost, canBuy, buyUpgrade, deriveStats, rewardForMachine, addReward,
} from '../src/state/progress.js';

describe('upgradeCost', () => {
  test('grows geometrically and is infinite at max level', () => {
    expect(upgradeCost('bombRange', 0)).toBe(90);
    expect(upgradeCost('bombRange', 1)).toBe(144);
    expect(upgradeCost('bombRange', 5)).toBe(Infinity);
    expect(upgradeCost('bombCount', 1)).toBe(900);
  });
});

describe('buyUpgrade', () => {
  test('spends gears and raises the level', () => {
    const p = buyUpgrade({ ...createInitialProgress(), gears: 150 }, 'bombRange');
    expect(p.gears).toBe(60);
    expect(p.upgrades.bombRange).toBe(1);
  });

  test('does nothing when gears are short', () => {
    const p = buyUpgrade({ ...createInitialProgress(), gears: 150 }, 'bombRange'); // 60 left < 144
    expect(buyUpgrade(p, 'bombRange')).toEqual(p);
  });

  test('cannot buy past max level', () => {
    const base = createInitialProgress();
    const maxed = { ...base, gears: 1e9, upgrades: { ...base.upgrades, bombCount: 2 } };
    expect(canBuy(maxed, 'bombCount')).toBe(false);
  });

  test('does not mutate its input', () => {
    const p = { ...createInitialProgress(), gears: 50 };
    buyUpgrade(p, 'bombRange');
    expect(p.gears).toBe(50);
    expect(p.upgrades.bombRange).toBe(0);
  });
});

describe('deriveStats', () => {
  test('applies every upgrade at level 2', () => {
    const s = deriveStats({
      ...createInitialProgress(),
      upgrades: { bombRange: 2, bombRate: 2, bombCount: 2, moveSpeed: 2, gearYield: 2 },
    });
    expect(s.bombRadius).toBeCloseTo(1.9);
    expect(s.bombCooldown).toBeCloseTo(0.832);
    expect(s.bombCount).toBe(3);
    expect(s.moveSpeed).toBeCloseTo(7.8);
    expect(s.gearMult).toBeCloseTo(1.5);
  });
});

describe('rewards', () => {
  test('rewardForMachine scales with block count', () => {
    // stars now come only from clearing a stage, never from machines
    expect(rewardForMachine(36, 1)).toEqual({ gears: 36, stars: 0 });
    expect(rewardForMachine(120, 1.5)).toEqual({ gears: 180, stars: 0 });
  });

  test('addReward adds currencies', () => {
    expect(addReward(createInitialProgress(), { gears: 5, stars: 2 })).toMatchObject({ gears: 5, stars: 2 });
  });
});
