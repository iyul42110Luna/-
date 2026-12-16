import { insetBounds } from './bounds.js';

// The gold band is square when viewed from above and rotates with the ornament.
export const ORNAMENT_BAND_SIZE = 0.62;
export const SHARD_RADIUS = 0.11;

export function ornamentBounds(bounds, scale) {
  return insetBounds(bounds, Math.SQRT2 * ORNAMENT_BAND_SIZE * scale / 2);
}

/** Where an ornament's `n` shards land: evenly around `center`, `dist` away, starting at angle 0 (+x). */
export function shardTargets(center, n, dist) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    out.push({ x: center.x + dist * Math.cos(a), z: center.z + dist * Math.sin(a) });
  }
  return out;
}
