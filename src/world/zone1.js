/**
 * @typedef {{id: string, x: number, z: number, nx: number, ny: number, nz: number, accent: number, isCore?: true}} MachineDef
 */

const RED = 0xc62828;
const GREEN = 0x2e7d32;

// Grid of slots (5 units apart) with hand-picked sizes so the floor doesn't look stamped.
// [x, z, nx, ny, nz]
const SLOTS = [
  [-18, -6, 3, 4, 3], [-18, -1, 4, 3, 3],
  [-13, -6, 4, 5, 3], [-13, -1, 3, 6, 3], [-13, 4, 5, 3, 4],
  [-12, 9, 3, 4, 4],
  [-8, -6, 5, 4, 3], [-8, -1, 4, 4, 4], [-8, 4, 3, 5, 3], [-8, 9, 4, 3, 5],
  [-3, -6, 3, 6, 4], [-3, -1, 5, 3, 3], [-3, 4, 4, 4, 5], [-3, 9, 3, 5, 3],
  [2, -6, 4, 3, 5], [2, -1, 3, 5, 3], [2, 4, 5, 6, 3], [2, 9, 4, 4, 4],
  [7, -6, 3, 4, 3], [7, -1, 4, 6, 4], [7, 4, 3, 3, 5], [7, 9, 5, 4, 3],
  [12, 4, 4, 5, 4], [12, 9, 3, 3, 3],
];

export const ZONE1 = {
  id: 1,
  name: '포장 라인',
  bounds: { minX: -20, maxX: 20, minZ: -12, maxZ: 12 },
  spawn: { x: -17, z: 8 },
  conveyorZ: -10,
  /** @type {MachineDef[]} */
  machines: SLOTS.map(([x, z, nx, ny, nz], i) => ({
    id: `m${i + 1}`, x, z, nx, ny, nz, accent: i % 2 ? GREEN : RED,
  })),
  /** @type {MachineDef} */
  core: { id: 'core', x: 14, z: -4, nx: 6, ny: 8, nz: 6, accent: RED, isCore: true },
};
