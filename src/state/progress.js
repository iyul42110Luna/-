import { UPGRADES, BASE } from '../config.js';
import { LOCKABLE, weaponById } from '../weapons/catalog.js';

/** @typedef {import('../config.js').UpgradeId} UpgradeId */
/** @typedef {import('../weapons/catalog.js').WeaponId} WeaponId */
/**
 * @typedef {{version: 1, gears: number, stars: number, upgrades: Record<UpgradeId, number>,
 *   zoneReached: number, endingSeen: boolean, destroyedIds?: string[], remainingHp?: Record<string,number>,
 *   unlocked: {laser: boolean, cane: boolean, ornament: boolean}}} Progress
 */

/** @returns {Progress} */
export function createInitialProgress() {
  const upgrades = /** @type {Record<UpgradeId, number>} */ ({});
  for (const id of Object.keys(UPGRADES)) upgrades[id] = 0;
  const unlocked = /** @type {Progress['unlocked']} */ ({});
  for (const id of LOCKABLE) unlocked[id] = false;
  return { version: 1, gears: 0, stars: 0, upgrades, zoneReached: 1, endingSeen: false, unlocked };
}

/** @param {Progress} progress @param {WeaponId} id */
export function isUnlocked(progress, id) {
  const w = weaponById(id);
  return !!w && (w.starCost === 0 || progress.unlocked[id] === true);
}

/** @param {Progress} progress @param {WeaponId} id */
export function canUnlock(progress, id) {
  const w = weaponById(id);
  return !!w && !isUnlocked(progress, id) && progress.stars >= w.starCost;
}

/** @param {Progress} progress @param {WeaponId} id @returns {Progress} */
export function unlockWeapon(progress, id) {
  if (!canUnlock(progress, id)) return progress;
  return {
    ...progress,
    stars: progress.stars - weaponById(id).starCost,
    unlocked: { ...progress.unlocked, [id]: true },
  };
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
    laserLength: BASE.laserLength + BASE.laserLengthPerLevel * u.laserRange,
    laserHalfWidth: BASE.laserHalfWidth + BASE.laserHalfWidthPerLevel * u.laserRange,
    laserCooldown: BASE.laserCooldown * BASE.laserCooldownMult ** u.laserRate,
    laserCount: 1 + u.laserCount,
    caneDist: BASE.caneDist + BASE.caneDistPerLevel * u.caneRange,
    caneHitRadius: BASE.caneHitRadius + BASE.caneHitRadiusPerLevel * u.caneRange,
    caneCooldown: BASE.caneCooldown * BASE.caneCooldownMult ** u.caneRate,
    caneCount: 1 + u.caneCount,
    ornRadius: BASE.ornRadius + BASE.ornRadiusPerLevel * u.ornRange,
    ornCooldown: BASE.ornCooldown * BASE.ornCooldownMult ** u.ornRate,
    ornShards: BASE.ornShards + BASE.ornShardsPerLevel * u.ornShards,
  };
}

/** @param {number} blockCount @param {number} gearMult */
export function rewardForMachine(blockCount, gearMult) {
  // stars come only from clearing a stage (see weapons/evolution.js), never from machines
  return { gears: Math.round(blockCount * gearMult), stars: 0 };
}

/** @param {Progress} progress @param {{gears: number, stars: number}} reward @returns {Progress} */
export function addReward(progress, reward) {
  return { ...progress, gears: progress.gears + reward.gears, stars: progress.stars + reward.stars };
}
