/** Where an ornament's `n` shards land: evenly around `center`, `dist` away, starting at angle 0 (+x). */
export function shardTargets(center, n, dist) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    out.push({ x: center.x + dist * Math.cos(a), z: center.z + dist * Math.sin(a) });
  }
  return out;
}
