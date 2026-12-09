import { WEAPONS, weaponById } from './catalog.js';

/** @typedef {import('./catalog.js').WeaponId} WeaponId */

// Rudolph carries one weapon at a time. Each cleared stage gives a star, and a star evolves it:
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

/** Stars needed to evolve; one star is earned each time a stage is cleared (a gate opens). */
export const EVOLVE_STARS = 1;

export function canEvolve(progress) {
  return nextWeapon(progress) !== null && progress.stars >= EVOLVE_STARS;
}

/** Spend a star to evolve into the next weapon. @returns {{progress: object, evolved: {from, to} | null}} */
export function evolve(progress) {
  if (!canEvolve(progress)) return { progress, evolved: null };
  const from = currentWeapon(progress);
  const to = nextWeapon(progress);
  return {
    progress: { ...progress, stars: progress.stars - EVOLVE_STARS, unlocked: { ...progress.unlocked, [to]: true } },
    evolved: { from, to },
  };
}

export function evolveToast({ from, to }) {
  return `진화! ${weaponById(from).name} → ${weaponById(to).name}`;
}
