import { clampToBounds, insetBounds } from './bounds.js';

export const GIFT_SIZE = 0.55;
export const BOMB_FLIGHT_TIME = 0.7;
export const BOMB_ARC_HEIGHT = 3.2;
export const BOMB_SPREAD = 1.2;

export function createWeaponState() {
  return { lastFire: -Infinity };
}

export function tryFire(ws, now, cooldown) {
  if (now - ws.lastFire < cooldown - 1e-9) return false;
  ws.lastFire = now;
  return true;
}

export function bombTargets(origin, aim, count) {
  if (count <= 1) return [{ x: aim.x, z: aim.z }];
  const dx = aim.x - origin.x;
  const dz = aim.z - origin.z;
  const len = Math.hypot(dx, dz);
  const px = len ? -dz / len : 1;
  const pz = len ? dx / len : 0;
  const at = (s) => ({ x: aim.x + px * s, z: aim.z + pz * s });
  if (count === 2) return [at(BOMB_SPREAD / 2), at(-BOMB_SPREAD / 2)];
  return [{ x: aim.x, z: aim.z }, at(BOMB_SPREAD), at(-BOMB_SPREAD)];
}

// The gift spins on two axes. Use its full corner radius even at the highest enhancement tier.
export function bombBounds(bounds, scale) {
  return insetBounds(bounds, GIFT_SIZE * 1.02 * Math.sqrt(3) * scale / 2);
}

export function bombLandings(origin, aim, count, bounds) {
  const center = clampToBounds(aim, bounds);
  return bombTargets(origin, center, count).map((target) => clampToBounds(target, bounds));
}

export function bombArc(start, end, t) {
  const k = Math.min(Math.max(t, 0), 1);
  return {
    x: start.x + (end.x - start.x) * k,
    y: start.y + (end.y - start.y) * k + 4 * BOMB_ARC_HEIGHT * k * (1 - k),
    z: start.z + (end.z - start.z) * k,
  };
}
