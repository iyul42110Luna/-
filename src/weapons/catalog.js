/** @typedef {'bomb'|'laser'|'cane'|'ornament'} WeaponId */

// Star prices are placeholders while only zone 1 exists (~30 stars per clear); tune at the 12/9 checkpoint.
/** @type {Array<{id: WeaponId, key: string, name: string, icon: string, starCost: number}>} */
export const WEAPONS = [
  { id: 'bomb', key: 'Digit1', name: '선물 폭탄', icon: 'bomb', starCost: 0 },
  { id: 'laser', key: 'Digit2', name: '빨간 코 레이저', icon: 'laser', starCost: 5 },
  { id: 'cane', key: 'Digit3', name: '지팡이 사탕 부메랑', icon: 'cane', starCost: 10 },
  { id: 'ornament', key: 'Digit4', name: '장식볼 수류탄', icon: 'ornament', starCost: 15 },
];

/** Weapons that start locked and are bought with stars. */
export const LOCKABLE = WEAPONS.filter((w) => w.starCost > 0).map((w) => w.id);

/** @param {string} id */
export function weaponById(id) {
  return WEAPONS.find((w) => w.id === id);
}
