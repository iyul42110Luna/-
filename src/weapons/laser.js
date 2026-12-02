/** Fan offsets (degrees) for 1-3 beams. */
function fan(count, spreadDeg) {
  if (count <= 1) return [0];
  if (count === 2) return [spreadDeg / 2, -spreadDeg / 2];
  return [0, spreadDeg, -spreadDeg];
}

/**
 * Beams from `origin` toward `aim`, each `length` long, fanned out by `spreadDeg`.
 * @returns {Array<{a: {x:number,z:number}, b: {x:number,z:number}}>}
 */
export function beamEnds(origin, aim, length, count, spreadDeg) {
  let dx = aim.x - origin.x;
  let dz = aim.z - origin.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-9) { dx = 1; dz = 0; } else { dx /= len; dz /= len; }
  return fan(count, spreadDeg).map((deg) => {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return {
      a: { x: origin.x, z: origin.z },
      b: { x: origin.x + (dx * c - dz * s) * length, z: origin.z + (dx * s + dz * c) * length },
    };
  });
}
