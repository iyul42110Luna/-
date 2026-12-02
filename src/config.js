/** @typedef {'bombRange'|'bombRate'|'bombCount'|'moveSpeed'|'gearYield'} UpgradeId */

/** @type {Record<UpgradeId, {label: string, baseCost: number, growth: number, maxLevel: number}>} */
export const UPGRADES = {
  bombRange: { label: '선물 폭탄 범위', baseCost: 30, growth: 1.6, maxLevel: 5 },
  bombRate: { label: '선물 폭탄 연사', baseCost: 25, growth: 1.6, maxLevel: 5 },
  bombCount: { label: '선물 폭탄 개수', baseCost: 120, growth: 2.5, maxLevel: 2 },
  moveSpeed: { label: '루돌프 이동 속도', baseCost: 20, growth: 1.6, maxLevel: 5 },
  gearYield: { label: '톱니 획득량', baseCost: 40, growth: 1.7, maxLevel: 5 },
};

export const BASE = {
  bombRadius: 1.5,
  bombRadiusPerLevel: 0.6,
  bombCooldown: 0.8,
  bombCooldownMult: 0.8,
  bombCount: 1,
  moveSpeed: 6,
  moveSpeedPerLevel: 0.15,
  gearYieldPerLevel: 0.25,
};

export const UNLOCK_RATIO = 0.7;
/** @deprecated use UNLOCK_RATIO */
export const CORE_UNLOCK_RATIO = UNLOCK_RATIO;
export const SAVE_KEY = 'rudolph-revolt-save-v1';
export const MAX_DT = 0.05;
