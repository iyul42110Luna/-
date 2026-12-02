/** Which way each thrown cane curves: 1 = left of the aim, -1 = right, 0 = straight out and back. */
export function caneSides(count) {
  return [1, -1, 0].slice(0, Math.max(1, Math.min(count, 3)));
}

/**
 * Boomerang loop: out `dist` along `dir` and back to `origin`, bulging sideways by 0.4*dist at the far end.
 * @param {{x:number,z:number}} origin @param {{x:number,z:number}} dir unit vector
 * @param {number} dist @param {number} side @param {number} u progress 0..1
 */
export function canePath(origin, dir, dist, side, u) {
  const fwd = dist * Math.sin(Math.PI * u);
  const lat = side * 0.4 * dist * ((1 - Math.cos(2 * Math.PI * u)) / 2);
  return {
    x: origin.x + dir.x * fwd - dir.z * lat,
    z: origin.z + dir.z * fwd + dir.x * lat,
  };
}
