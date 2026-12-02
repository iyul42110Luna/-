import { UPGRADES, BASE } from '../config.js';

/** @typedef {import('../config.js').UpgradeId} UpgradeId */
/**
 * @typedef {{version: 1, gears: number, stars: number, upgrades: Record<UpgradeId, number>,
 *   zoneReached: number, endingSeen: boolean}} Progress
 */

/** @returns {Progress} */
export function createInitialProgress() {
  const upgrades = /** @type {Record<UpgradeId, number>} */ ({});
  for (const id of Object.keys(UPGRADES)) upgrades[id] = 0;
  return { version: 1, gears: 0, stars: 0, upgrades, zoneReached: 1, endingSeen: false };
}

/** @param {UpgradeId} id @param {number} level */
export function upgradeCost(id, level) {
  const u = UPGRADES[id];
  if (level >= u.maxLevel) return Infinity;
  return Math.round(u.baseCost * u.growth ** level);
}

/** @param {Progress} progress @param {UpgradeId} id */
export function canBuy(progress, id) {
  return progress.gears >= upgradeCost(id, progress.upgrades[id]);
}

/** @param {Progress} progress @param {UpgradeId} id @returns {Progress} */
export function buyUpgrade(progress, id) {
  if (!canBuy(progress, id)) return progress;
  const level = progress.upgrades[id];
  return {
    ...progress,
    gears: progress.gears - upgradeCost(id, level),
    upgrades: { ...progress.upgrades, [id]: level + 1 },
  };
}

/** @param {Progress} progress */
export function deriveStats(progress) {
  const u = progress.upgrades;
  return {
    bombRadius: BASE.bombRadius + BASE.bombRadiusPerLevel * u.bombRange,
    bombCooldown: BASE.bombCooldown * BASE.bombCooldownMult ** u.bombRate,
    bombCount: BASE.bombCount + u.bombCount,
    moveSpeed: BASE.moveSpeed * (1 + BASE.moveSpeedPerLevel * u.moveSpeed),
    gearMult: 1 + BASE.gearYieldPerLevel * u.gearYield,
  };
}

/** @param {number} blockCount @param {number} gearMult */
export function rewardForMachine(blockCount, gearMult) {
  return { gears: Math.round(blockCount * gearMult), stars: Math.max(1, Math.floor(blockCount / 40)) };
}

/** @param {Progress} progress @param {{gears: number, stars: number}} reward @returns {Progress} */
export function addReward(progress, reward) {
  return { ...progress, gears: progress.gears + reward.gears, stars: progress.stars + reward.stars };
}
