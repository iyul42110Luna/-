/** Inset the map rectangle by a projectile's horizontal dimensions. */
export function insetBounds({ minX, maxX, minZ, maxZ }, padX, padZ = padX) {
  const x = Math.min(padX, (maxX - minX) / 2);
  const z = Math.min(padZ, (maxZ - minZ) / 2);
  return { minX: minX + x, maxX: maxX - x, minZ: minZ + z, maxZ: maxZ - z };
}

export function clampToBounds({ x, z }, bounds) {
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, x)),
    z: Math.min(bounds.maxZ, Math.max(bounds.minZ, z)),
  };
}

/** Keep the direction of a shot from an in-bounds start and stop at the first edge. */
export function stopAtBoundary(from, to, bounds) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  let t = 1;
  if (to.x < bounds.minX) t = Math.min(t, (bounds.minX - from.x) / dx);
  if (to.x > bounds.maxX) t = Math.min(t, (bounds.maxX - from.x) / dx);
  if (to.z < bounds.minZ) t = Math.min(t, (bounds.minZ - from.z) / dz);
  if (to.z > bounds.maxZ) t = Math.min(t, (bounds.maxZ - from.z) / dz);
  return clampToBounds({ x: from.x + t * dx, z: from.z + t * dz }, bounds);
}
