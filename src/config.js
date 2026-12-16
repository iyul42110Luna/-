/**
 * @typedef {'bombRange'|'bombRate'|'bombCount'|'laserRange'|'laserRate'|'laserCount'|'caneRange'|'caneRate'|'caneCount'
 *   |'ornRange'|'ornRate'|'ornShards'|'moveSpeed'|'gearYield'} UpgradeId
 */

// Prices are 2x the originals (12/16): at 1x one stage's gears nearly maxed a weapon, 3x felt too grindy.
// tests/balance.test.js keeps one stage from buying more than half of a weapon's upgrades.
// `weapon: null` = shared upgrade.
/** @type {Record<UpgradeId, {label: string, baseCost: number, growth: number, maxLevel: number, weapon: import('./weapons/catalog.js').WeaponId | null}>} */
export const UPGRADES = {
  bombRange: { label: '선물 폭탄 범위', baseCost: 60, growth: 1.6, maxLevel: 5, weapon: 'bomb' },
  bombRate: { label: '선물 폭탄 연사', baseCost: 50, growth: 1.6, maxLevel: 5, weapon: 'bomb' },
  bombCount: { label: '선물 폭탄 개수', baseCost: 240, growth: 2.5, maxLevel: 2, weapon: 'bomb' },
  laserRange: { label: '레이저 길이·굵기', baseCost: 80, growth: 1.6, maxLevel: 5, weapon: 'laser' },
  laserRate: { label: '레이저 연사', baseCost: 70, growth: 1.6, maxLevel: 5, weapon: 'laser' },
  laserCount: { label: '레이저 줄기 수', baseCost: 300, growth: 2.5, maxLevel: 2, weapon: 'laser' },
  caneRange: { label: '부메랑 거리·크기', baseCost: 80, growth: 1.6, maxLevel: 5, weapon: 'cane' },
  caneRate: { label: '부메랑 연사', baseCost: 70, growth: 1.6, maxLevel: 5, weapon: 'cane' },
  caneCount: { label: '부메랑 개수', baseCost: 300, growth: 2.5, maxLevel: 2, weapon: 'cane' },
  ornRange: { label: '장식볼 폭발 범위', baseCost: 90, growth: 1.6, maxLevel: 5, weapon: 'ornament' },
  ornRate: { label: '장식볼 연사', baseCost: 80, growth: 1.6, maxLevel: 5, weapon: 'ornament' },
  ornShards: { label: '장식볼 파편 수', baseCost: 280, growth: 2.2, maxLevel: 3, weapon: 'ornament' },
  moveSpeed: { label: '루돌프 이동 속도', baseCost: 40, growth: 1.6, maxLevel: 5, weapon: null },
  gearYield: { label: '톱니 획득량', baseCost: 80, growth: 1.7, maxLevel: 5, weapon: null },
};

export const BASE = {
  // The starting gift bomb was too strong (12/16): slower and tighter, so upgrades carry the power.
  bombRadius: 0.9,
  bombRadiusPerLevel: 0.5,
  bombCooldown: 1.3,
  bombCooldownMult: 0.8,
  bombCount: 1,
  moveSpeed: 6,
  moveSpeedPerLevel: 0.15,
  gearYieldPerLevel: 0.25,
  laserLength: 12,
  laserLengthPerLevel: 2,
  laserHalfWidth: 0.35,
  laserHalfWidthPerLevel: 0.12,
  laserCooldown: 1.2,
  laserCooldownMult: 0.8,
  laserSpreadDeg: 12,
  caneDist: 8,
  caneDistPerLevel: 1,
  caneHitRadius: 0.9,
  caneHitRadiusPerLevel: 0.15,
  caneCooldown: 1.6,
  caneCooldownMult: 0.8,
  caneFlightTime: 1.4,
  ornRadius: 1.2,
  ornRadiusPerLevel: 0.4,
  ornCooldown: 1.4,
  ornCooldownMult: 0.8,
  ornShards: 6,
  ornShardsPerLevel: 2,
  ornShardDist: 3.5,
  ornShardRadius: 0.9,
  ornFlightTime: 0.8,
  ornShardTime: 0.5,
};

export const UNLOCK_RATIO = 1;
export const SAVE_KEY = 'rudolph-revolt-save-v1';
export const MAX_DT = 0.05;
