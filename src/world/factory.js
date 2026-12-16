import { KINDS } from './kinds.js';

/**
 * The whole factory: 40x24 zones side by side along x, separated by low divider walls with a
 * candy-cane shutter gate in each. Pure data.
 *
 * @typedef {import('./kinds.js').Kind} Kind
 * @typedef {{id: string, kind: Kind, x: number, z: number, nx: number, ny: number, nz: number,
 *   accent: number, zone: number, isCore?: true}} MachineDef
 * @typedef {{minX: number, maxX: number, minZ: number, maxZ: number}} Rect
 */

const RED = 0xc62828;
const GREEN = 0x2e7d32;
const ZONE_W = 40;
const DIVIDER_HALF = 0.3;
const GATE_Z = [-1.5, 4.5];

const ZONE_INFO = [
  { key: 'packing', name: '포장 라인', sign: 'SANTA GIFT FACTORY', beltItem: 'gift', kinds: ['machine', 'giftPile'] },
  { key: 'toys', name: '장난감 조립실', sign: 'TOY WORKSHOP', beltItem: 'toy', kinds: ['teddy', 'train', 'robot', 'castle'] },
  { key: 'hangar', name: '썰매 격납고', sign: 'SLEIGH HANGAR', beltItem: 'bell', kinds: ['sleigh', 'crane', 'bellCrate'] },
  { key: 'freezer', name: '냉동 창고', sign: 'COLD STORAGE', beltItem: 'gift', kinds: ['freezer', 'giftPile', 'guard'] },
  { key: 'dispatch', name: '선물 출하장', sign: 'GIFT DISPATCH', beltItem: 'toy', kinds: ['cargo', 'crane', 'bellCrate', 'guard'] },
  { key: 'control', name: '중앙 제어실', sign: 'CONTROL ROOM', beltItem: 'paper', kinds: ['server', 'monitors', 'printer', 'guard'] },
];

// Zone 1 keeps the phase-1 layout (hand-picked sizes). [x, z, nx, ny, nz]; every third slot is a gift pile.
const PACKING_SLOTS = [
  [-18, -6, 3, 4, 3], [-18, -1, 4, 3, 3],
  [-13, -6, 4, 5, 3], [-13, -1, 3, 6, 3], [-13, 4, 5, 3, 4],
  [-12, 9, 3, 4, 4],
  [-8, -6, 5, 4, 3], [-8, -1, 4, 4, 4], [-8, 4, 3, 5, 3], [-8, 9, 4, 3, 5],
  [-3, -6, 3, 6, 4], [-3, -1, 5, 3, 3], [-3, 4, 4, 4, 5], [-3, 9, 3, 5, 3],
  [2, -6, 4, 3, 5], [2, -1, 3, 5, 3], [2, 4, 5, 6, 3], [2, 9, 4, 4, 4],
  [7, -6, 3, 4, 3], [7, -1, 4, 6, 4], [7, 4, 3, 3, 5], [7, 9, 5, 4, 3],
  [12, 4, 4, 5, 4], [12, 9, 3, 3, 3],
];

// Other zones use a 7x4 slot grid (relative to the zone centre), minus slots near the entry and the core.
const COLS = [-14.5, -10, -5, 0, 5, 10, 14.5];
const ROWS = [-6, -1, 4, 9];
const SKIP = {
  1: ['-14.5,-1', '-14.5,4', '14.5,4', '-14.5,9'],
  2: ['-14.5,-1', '-14.5,4', '14.5,-1', '-14.5,9'],
  3: ['-14.5,-1', '-14.5,4', '-5,-1', '5,4', '14.5,4'],
  4: ['-14.5,-1', '-14.5,4', '-14.5,9', '0,-1', '0,4', '14.5,4'],
  5: ['-14.5,-1', '-14.5,4', '0,-1', '0,4'],
};

function packingObjects() {
  return PACKING_SLOTS.map(([x, z, nx, ny, nz], i) => {
    const pile = i % 3 === 1;
    const dims = pile ? KINDS.giftPile : { nx, ny, nz };
    return { id: `packing-${i + 1}`, kind: pile ? 'giftPile' : 'machine', x, z, ...dims, accent: i % 2 ? GREEN : RED, zone: 0 };
  });
}

function gridObjects(zoneIndex) {
  const info = ZONE_INFO[zoneIndex];
  const cx = ZONE_W * zoneIndex;
  const out = [];
  let n = 0;
  for (const z of ROWS) {
    for (const col of COLS) {
      if (SKIP[zoneIndex].includes(`${col},${z}`)) continue;
      const kind = info.kinds[(n + Math.floor(n / info.kinds.length)) % info.kinds.length];
      out.push({ id: `${info.key}-${n + 1}`, kind, x: cx + col, z, ...KINDS[kind], accent: n % 2 ? GREEN : RED, zone: zoneIndex });
      n++;
    }
  }
  return out;
}

const zones = ZONE_INFO.map((info, i) => {
  const minX = -20 + ZONE_W * i;
  return {
    index: i,
    key: info.key,
    name: info.name,
    sign: info.sign,
    beltItem: info.beltItem,
    bounds: { minX, maxX: minX + ZONE_W, minZ: -12, maxZ: 12 },
    entry: i === 0 ? { x: -17, z: 8 } : { x: minX + 2.5, z: 1.5 },
    objects: i === 0 ? packingObjects() : gridObjects(i),
  };
});

const dividers = zones.slice(1).map((zone) => zone.bounds.minX);
const lastZone = zones.at(-1);

export const FACTORY = {
  bounds: { ...zones[0].bounds, maxX: lastZone.bounds.maxX },
  spawn: { x: -17, z: 8 },
  zones,
  core: { id: 'core', kind: 'machine', x: ZONE_W * lastZone.index, z: 1, nx: 6, ny: 8, nz: 6, accent: RED, zone: lastZone.index, isCore: true },
  /** @type {Rect[]} divider pieces outside the gate holes */
  walls: dividers.flatMap((x) => [
    { minX: x - DIVIDER_HALF, maxX: x + DIVIDER_HALF, minZ: -12, maxZ: GATE_Z[0] },
    { minX: x - DIVIDER_HALF, maxX: x + DIVIDER_HALF, minZ: GATE_Z[1], maxZ: 12 },
  ]),
  /** @type {Rect[]} gates[i] separates zone i from zone i+1 */
  gates: dividers.map((x) => ({ minX: x - DIVIDER_HALF, maxX: x + DIVIDER_HALF, minZ: GATE_Z[0], maxZ: GATE_Z[1] })),
  /** @type {Rect[]} belts along the back of each zone (solid) */
  decor: zones.map((z) => ({ minX: z.bounds.minX + 2, maxX: z.bounds.maxX - 2, minZ: -10.85, maxZ: -9.15 })),
};
