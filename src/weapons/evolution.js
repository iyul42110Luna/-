import { WEAPONS, weaponById } from './catalog.js';
import { weaponLevel, weaponMaxLevel } from './looks.js';

/** @typedef {import('./catalog.js').WeaponId} WeaponId */

// Rudolph carries one weapon at a time. Maxing every upgrade of it evolves it into the next one:
// gift bomb -> red-nose laser -> candy-cane boomerang -> ornament grenade (final).
// The save's `unlocked` flags record how far the evolution got.

const ORDER = WEAPONS.map((w) => w.id);

const reached = (progress, id) => id === ORDER[0] || progress.unlocked?.[id] === true;

/** The furthest weapon reached; old saves that bought a later weapon keep it. */
export function currentWeapon(progress) {
  for (let i = ORDER.length - 1; i > 0; i--) if (reached(progress, ORDER[i])) return ORDER[i];
  return ORDER[0];
}

export function nextWeapon(progress) {
  return ORDER[ORDER.indexOf(currentWeapon(progress)) + 1] ?? null;
}

/** Upgrade levels still to buy on the current weapon before it evolves (0 when maxed). */
export function remainingToEvolve(progress) {
  const w = currentWeapon(progress);
  return Math.max(0, weaponMaxLevel(w) - weaponLevel(progress, w));
}

/** @returns {{progress: object, evolved: {from: WeaponId, to: WeaponId} | null}} */
export function evolveIfReady(progress) {
  const from = currentWeapon(progress);
  const to = nextWeapon(progress);
  if (!to || remainingToEvolve(progress) > 0) return { progress, evolved: null };
  return { progress: { ...progress, unlocked: { ...progress.unlocked, [to]: true } }, evolved: { from, to } };
}

export function evolveToast({ from, to }) {
  return `진화! ${weaponById(from).name} → ${weaponById(to).name}`;
}
