import { KINDS } from './kinds.js';

/**
 * The whole factory: 40x24 zones side by side along x, separated by low divider walls with a
 * candy-cane shutter gate in each. Pure data.
 *
 * @typedef {import('./kinds.js').Kind} Kind
 * @typedef {{id: string, kind: Kind, x: number, z: number, nx: number, ny: number, nz: number,
 *   accent: number, zone: number, model?: string, isCore?: true, mirrorX?: boolean, yaw?: number}} MachineDef
 * @typedef {{minX: number, maxX: number, minZ: number, maxZ: number}} Rect
 */

const RED = 0xc62828;
const GREEN = 0x2e7d32;
const ZONE_W = 40;
const DIVIDER_HALF = 0.3;
const GATE_Z = [-1.5, 4.5];

const ZONE_INFO = [
  { key: 'packing', name: '포장 라인', sign: 'SANTA GIFT FACTORY', beltItem: 'gift', beltAccent: RED },
  { key: 'toys', name: '장난감 조립실', sign: 'TOY WORKSHOP', beltItem: 'toy', beltAccent: 0xb57719 },
  { key: 'hangar', name: '썰매 격납고', sign: 'SLEIGH HANGAR', beltItem: 'bell', beltAccent: 0x874b29 },
  { key: 'freezer', name: '냉동 창고', sign: 'COLD STORAGE', beltItem: 'gift', beltAccent: 0x237c9d },
  { key: 'dispatch', name: '선물 출하장', sign: 'GIFT DISPATCH', beltItem: 'gift', beltAccent: 0xb64a15 },
  { key: 'control', name: '중앙 제어실', sign: 'CONTROL ROOM', beltItem: 'paper', beltAccent: 0x4d57a3 },
];

// Chapter-specific silhouettes reuse their slot's destruction cells and footprint.
const CHAPTER_MODELS = {
  packing: { machine: ['wrapPress', 'ribbonStation', 'machine'] },
  toys: { castle: ['paintBooth', 'castle'] },
  hangar: { crane: ['sleighJack', 'crane'] },
  freezer: { freezer: ['coolingUnit', 'freezer'] },
  dispatch: { crane: ['palletStacker'], bellCrate: ['giftPallet'] },
  control: { monitors: ['controlDesk'], server: ['powerCabinet', 'server'] },
};

// Local coordinates are grouped by workshop function. Keep the original IDs for saves.
// Packing tuples include the existing machine dimensions and use three work islands.
const PACKING_SLOTS = [
  [1,-17.7,-6.35,3,4,3], [3,-14.35,-5.75,4,5,3], [4,-13.55,-2.75,3,6,3],
  [6,-12,7.65,3,4,4], [7,-8.6,-6.45,5,4,3], [8,-8,-1,4,4,4],
  [9,-9,5.9,3,5,3], [10,-8.5,9.35,4,3,5], [11,-5,-6.6,3,6,4],
  [12,-4.45,-1.65,5,3,3], [13,-5.7,4.55,4,4,5],
  [15,6.2,-4.7,4,3,5], [16,9.55,-6.4,3,5,3], [19,12.9,-5.9,3,4,3],
  [21,5.8,5,3,3,5], [24,12,9,3,3,3],
];

const WORKSHOPS = {
  // The three transfers stay on the shared belt axis. Toy finishing bays flank a winding aisle.
  toys: {
    robotArm: [[2,-10,-6],[4,0,-6],[6,10,-6]],
    teddy: [[8,-12.8,-1.2],[11,-9.05,-1.65],[14,-11.2,2.35],[17,-14.35,7.6],[24,-10.55,8.8]],
    robot: [[9,-5.2,7.4],[16,-1.5,9.25],[19,2,8.35],[22,5.25,6.8]],
    castle: [[10,-3.95,-1.4],[13,.1,-.7],[20,4.1,1.25],[23,7.85,2.75]],
    train: [[12,9.45,-1.95],[15,14.4,-1.2],[18,10.45,8.8],[21,15.5,7.85]],
  },
  // Two banks of service bays open onto a runway between them.
  hangar: {
    sleigh: [[1,-14,-5.95],[6,-5.45,-4.6],[8,4.15,-5.95],[10,13.35,-4.85],
      [15,-13.05,7.75],[17,-4.15,6.65],[19,5.45,8.4],[24,14.65,6.55]],
    crane: [[2,-17.65,-5.4],[4,-9,-5.4],[9, .35,-4.75],[11,9.55,-5.9],
      [13,-16.9,8.8],[18,-7.9,7.85],[20,1.6,7.25],[22,10.8,7.55]],
    bellCrate: [[3,-12.25,-2.9],[5,-3,-1.7],[7,5.6,-2.65],[12,16.95,-5.55],
      [14,-11.45,4.8],[16,-2.5,9.65],[21,7.2,5.45],[23,17.9,9.15]],
  },
  // Cold machinery along the perimeter, gifts in two clusters and guards in the aisles.
  freezer: {
    freezer: [[1,-18.35,-5.95],[6,-14.8,-6.3],[8,10,-6],[10,13.85,-6.4],
      [15,17.65,-5.8],[17,-16.9,9.2],[19,17.1,9.3]],
    giftPile: [[2,-9.5,-4.87],[4,-8.85,-1.3],[9,-13.1,-1.85],[11,-10.95,2.3],
      [13,-12.55,7.95],[18,7.25,4.05],[20,11.1,3.55],[22,9.45,8.15]],
    guard: [[3,-5,-6],[5,1.55,-5.7],[7,6.35,-1.35],[12,13.6,-.45],
      [14,-5.9,3.9],[16,-7.6,8.95],[21,.65,7.85],[23,13.65,8.1]],
  },
  // Pallet groups sit either side of the loading lane; stackers face each group.
  dispatch: {
    cargo: [[1,-15.55,-6.75],[8,-11.65,-6.45],[11,-13.65,-2.85],[14,5.85,7.65],[17,9.8,8.45]],
    crane: [[2,-8.1,-5.7],[5,-9.45,-1.35],[12,-7.7,7.5],[15,2.05,8.55],[18,12.2,-5.4],[21,13.5,7.25]],
    bellCrate: [[3,-14.25,8.8],[6,-11.4,8.1],[9,-10.2,5.15],[16,5.8,-5.65],[19,8.75,-6.5],[22,9.65,-3.3]],
    guard: [[4,-3.85,-4.4],[7,1.85,-5.85],[10,-4.3,4.5],[13,4.55,2.45],[20,13.75,-1.15]],
  },
  // Control desks form a horseshoe with a clear approach to the core from the west.
  control: {
    server: [[1,-16.6,-5.65],[8,-13.5,-6.6],[11,-10.5,-6.35],[14,11.8,-6.5],[17,15.2,-6.1],[24,17.9,-5.5]],
    monitors: [[2,-5.75,-3.15],[5,-1.35,-4.95],[12,3.2,-4.1],[15,6.4,.55],[18,3.65,5.85],[21,-1,6.75]],
    printer: [[3,-12.85,-2.9],[6,10.75,-2.65],[9,-13.25,7.25],[16,-9.9,8.25],[19,10.15,8.9],[22,13.65,8.1]],
    guard: [[4,-9.15,.95],[7,10.6,2.95],[10,-5.65,5.75],[13,6.75,-6.6],[20,-5.65,9.45],[23,5.6,9.65]],
  },
};

// Facing is tied to stable placement IDs, so rebuilding a checkpoint never flips a prop.
const MIRRORED = {
  packing: [7, 13, 19],       // reverse the spool order on opposite sides of the work islands
  toys: [15, 21],            // each pair of locomotives meets nose to nose
  hangar: [8, 10, 19, 24],   // park towards the middle of the runway
  freezer: [4, 11, 18, 22],  // vary the wrapping order within each gift cluster
  dispatch: [2, 5, 12, 18, 21], // point the forks into the adjacent pallet groups
  control: [12, 15, 18],     // reverse the controls on the east side of the horseshoe
};

// Degrees before reflection, keyed by placement. Keep the transfer line square,
// toe parked vehicles toward the aisle and fan the toys out around their displays.
const ANGLES = {
  packing: { 1: 5, 3: -4, 4: 7, 6: 8, 7: -3, 8: -6, 9: 4, 10: -7, 11: 3,
    12: -5, 13: 6, 15: 7, 16: -3, 19: 5, 21: -6, 24: -8 },
  toys: { 8: 14, 9: 13, 10: 5, 11: -11, 12: -8, 13: -6, 14: 6, 15: -4,
    16: 5, 17: 16, 18: 7, 19: -7, 20: -4, 21: 10, 22: -15, 23: 8, 24: -8 },
  hangar: { 1: -8, 2: -4, 3: 12, 4: -6, 5: -9, 6: -4, 7: 6, 8: -7, 9: 3,
    10: -10, 11: -5, 12: -11, 13: 5, 14: 9, 15: 6, 16: -12, 17: 10,
    18: 7, 19: 5, 20: -3, 21: 14, 22: 4, 23: -6, 24: 8 },
  freezer: { 1: 3, 6: -2, 8: 4, 10: -3, 15: -4, 17: 5, 19: -5,
    2: 11, 4: 9, 9: -5, 11: -13, 13: -12, 18: -8, 20: -11, 22: -15 },
  dispatch: { 1: 4, 8: -5, 11: 9, 14: -7, 17: 5, 2: 8, 5: 11, 12: -6,
    15: 9, 18: 5, 21: -10, 3: 8, 6: -6, 9: 12, 16: -8, 19: 6, 22: -11 },
  control: { 1: 4, 8: 2, 11: -3, 14: 3, 17: -2, 24: -4, 2: 14, 5: 6, 12: 9,
    15: 16, 18: 12, 21: 5, 3: -6, 6: 8, 9: 7, 16: -5, 19: 4, 22: -8 },
};

export function worldYaw(def) {
  return (def.yaw ?? 0) * (def.mirrorX ? -1 : 1);
}

function equipment(info, zone) {
  if (zone === 0) return PACKING_SLOTS.map(([id,x,z,nx,ny,nz]) =>
    ({id:'packing-'+id, kind:'machine', x,z,nx,ny,nz,accent:id%2?RED:GREEN,zone}));
  return Object.entries(WORKSHOPS[info.key]).flatMap(([kind, placements]) =>
    placements.map(([id,x,z]) => ({
      id:info.key+'-'+id, kind, x:x+ZONE_W*zone,z,...KINDS[kind],accent:id%2?RED:GREEN,zone,
    }))).sort((a,b)=>Number(a.id.split('-')[1])-Number(b.id.split('-')[1]));
}

const zones = ZONE_INFO.map((info, i) => {
  const minX = -20 + ZONE_W * i;
  const objects = equipment(info, i);
  const modelIndex = new Map();
  for (const def of objects) {
    const placement = Number(def.id.split('-')[1]);
    if (MIRRORED[info.key]?.includes(placement)) def.mirrorX = true;
    const degrees = ANGLES[info.key][placement];
    if (degrees) def.yaw = degrees * Math.PI / 180;
    const variants = CHAPTER_MODELS[info.key][def.kind];
    if (!variants) continue;
    const index = modelIndex.get(def.kind) ?? 0;
    def.model = variants[index % variants.length];
    modelIndex.set(def.kind, index + 1);
  }
  const sectionWidth = KINDS.conveyor.nx * 0.5;
  const conveyors = Array.from({ length: (ZONE_W - 4) / sectionWidth }, (_, n) => ({
    id: `${info.key}-conveyor-${n + 1}`, kind: 'conveyor',
    x: minX + 2 + (n + 0.5) * sectionWidth, z: -10,
    ...KINDS.conveyor, accent: info.beltAccent, zone: i,
  }));
  if (info.key === 'packing') {
    for (let n = 0; n < 3; n++) conveyors.push({
      ...conveyors[0], id: 'packing-front-' + n, line: 'front', nx: 7, x: 1.25 + 3.5 * n, z: 9,
    });
  }
  const arms = objects.filter(o => o.kind === 'robotArm').sort((a, b) => a.x - b.x);
  for (const [index, arm] of arms.entries()) {
    arm.input = arm.id + '-in';
    arm.output = arm.id + '-out';
    for (const side of [-1, 1]) {
      const neighbor = arms[index + side];
      // Adjacent stations share a seam halfway between their bases.
      const end = neighbor ? (neighbor.x + arm.x) / 2 : arm.x + side * 4.5;
      const start = arm.x + side * 2.5;
      if (side < 0) arm.inSeam = neighbor ? end : null;
      else arm.outSeam = neighbor ? end : null;
      conveyors.push({
        ...conveyors[0], id: side < 0 ? arm.input : arm.output, station: arm.id,
        nx: Math.abs(end - start) * 2, x: (start + end) / 2, z: arm.z, accent: side < 0 ? RED : GREEN,
      });
    }
  }
  return {
    index: i,
    key: info.key,
    name: info.name,
    sign: info.sign,
    beltItem: info.beltItem,
    bounds: { minX, maxX: minX + ZONE_W, minZ: -12, maxZ: 12 },
    entry: i === 0 ? { x: -17, z: 8 } : { x: minX + 2.5, z: 1.5 },
    objects: [...objects, ...conveyors],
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
};
