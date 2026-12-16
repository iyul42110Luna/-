import { describe, test, expect } from 'vitest';
import { UPGRADES, BASE } from '../src/config.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState } from '../src/world/zoneState.js';
import { upgradeCost, rewardForMachine } from '../src/state/progress.js';

/** Gears earned by wrecking every structure in zone i with no gear upgrades. */
function zoneGears(i) {
  const s = createWorldState(FACTORY, FACTORY.zones.length);
  let g = 0;
  for (const m of s.machines.values()) if (!m.def.isCore && m.def.zone === i) g += rewardForMachine(m.blockCount, 1).gears;
  return g;
}

/** Gears to buy every upgrade level of one weapon. */
function weaponTotalCost(weapon) {
  let sum = 0;
  for (const [id, d] of Object.entries(UPGRADES)) {
    if (d.weapon !== weapon) continue;
    for (let l = 0; l < d.maxLevel; l++) sum += upgradeCost(id, l);
  }
  return sum;
}

describe('early-game balance (the gift bomb must not be maxed after one stage)', () => {
  test('clearing the first stage buys at most half of the gift bomb upgrades', () => {
    expect(zoneGears(0)).toBeLessThanOrEqual(weaponTotalCost('bomb') * 0.5);
  });

  test('but it still buys a few upgrades, so the shop after stage 1 feels worth opening', () => {
    const cheapest = Math.min(...Object.keys(UPGRADES).filter((id) => UPGRADES[id].weapon === 'bomb').map((id) => upgradeCost(id, 0)));
    expect(zoneGears(0)).toBeGreaterThanOrEqual(cheapest * 6);
  });

  test('the starting gift bomb throws at most about one bomb per 1.2 s and only hits near its landing spot', () => {
    expect(BASE.bombCooldown).toBeGreaterThanOrEqual(1.2);
    expect(BASE.bombRadius).toBeLessThanOrEqual(1.0);
  });
});
