import { UPGRADES } from '../config.js';
import { WEAPONS, weaponById } from './catalog.js';

/** @typedef {import('./catalog.js').WeaponId} WeaponId */

const idsFor = (weapon) => Object.entries(UPGRADES).filter(([, d]) => d.weapon === weapon).map(([id]) => id);

/** Total upgrade levels bought for one weapon (shown as "+N" in the shop). */
export function weaponLevel(progress, weapon) {
  return idsFor(weapon).reduce((sum, id) => sum + (progress.upgrades[id] ?? 0), 0);
}

export function weaponMaxLevel(weapon) {
  return idsFor(weapon).reduce((sum, id) => sum + UPGRADES[id].maxLevel, 0);
}

/** 0: +0-2, 1: +3-6, 2: +7 and up, 3: every upgrade for that weapon maxed. */
export function weaponTier(progress, weapon) {
  const level = weaponLevel(progress, weapon);
  if (level >= weaponMaxLevel(weapon)) return 3;
  if (level >= 7) return 2;
  if (level >= 3) return 1;
  return 0;
}

/** Weapons whose tier went up between two progress snapshots. */
export function tierUps(before, after) {
  const out = [];
  for (const w of WEAPONS) {
    const t = weaponTier(after, w.id);
    if (t > weaponTier(before, w.id)) out.push({ weapon: w.id, tier: t });
  }
  return out;
}

export function tierToast({ weapon, tier }) {
  const name = weaponById(weapon).name;
  return tier >= 3 ? `${name} 최대 강화!` : `${name} ${tier}단계 강화!`;
}

const GOLD = 0xffb300;
const RIBBON = 0xffd54f;

/**
 * How each weapon looks at each tier. `glow` values are emissive intensities (0 = none).
 * Renderers must reuse cached materials/geometry for these, never create them per shot.
 */
export const LOOKS = {
  bomb: [
    { scale: 1.0, box: 0xd32f2f, ribbon: RIBBON, ribbonGlow: 0, boxGlow: 0 },
    { scale: 1.2, box: 0xd32f2f, ribbon: RIBBON, ribbonGlow: 0, boxGlow: 0 },
    { scale: 1.4, box: 0xd32f2f, ribbon: GOLD, ribbonGlow: 0.8, boxGlow: 0 },
    { scale: 1.7, box: GOLD, ribbon: 0xc62828, ribbonGlow: 0.5, boxGlow: 0.5 },
  ],
  laser: [
    { scale: 1.0, color: 0xff2a2a },
    { scale: 1.4, color: 0xff4a4a },
    { scale: 1.8, color: 0xff7a7a },
    { scale: 2.4, color: 0xffd6d6 },
  ],
  cane: [
    { scale: 1.0, goldTip: false, glow: 0 },
    { scale: 1.25, goldTip: false, glow: 0 },
    { scale: 1.5, goldTip: true, glow: 0 },
    { scale: 1.8, goldTip: true, glow: 0.6 },
  ],
  ornament: [
    { scale: 1.0, ball: 0xc62828, band: RIBBON, bandGlow: 0 },
    { scale: 1.2, ball: 0xc62828, band: GOLD, bandGlow: 0 },
    { scale: 1.4, ball: 0xc62828, band: GOLD, bandGlow: 0.8 },
    { scale: 1.7, ball: GOLD, band: 0xc62828, bandGlow: 0.5 },
  ],
};

export function lookFor(progress, weapon) {
  return LOOKS[weapon][weaponTier(progress, weapon)];
}
