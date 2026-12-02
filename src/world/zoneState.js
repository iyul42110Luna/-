import { CORE_UNLOCK_RATIO } from '../config.js';

/** @typedef {import('./zone1.js').MachineDef} MachineDef */

const BODY_A = 0x90a4ae;
const BODY_B = 0x7d919c;
const WINDOW = 0xffd54f;

/** @param {MachineDef} def @returns {Array<{x:number,y:number,z:number,color:number,glow:boolean}>} */
export function machineBlocks(def) {
  const { nx, ny, nz } = def;
  const out = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let k = 0; k < nz; k++) {
        let color = (i + j + k) % 2 ? BODY_A : BODY_B;
        let glow = false;
        if (j === ny - 1 && (i + k) % 2 === 0) color = def.accent;
        else if (j === Math.floor(ny / 2) && k === nz - 1 && i % 2 === 1) { color = WINDOW; glow = true; }
        out.push({
          x: def.x + (i - (nx - 1) / 2) * 0.5,
          y: 0.25 + j * 0.5,
          z: def.z + (k - (nz - 1) / 2) * 0.5,
          color,
          glow,
        });
      }
    }
  }
  return out;
}

export function footprint(def) {
  return { minX: def.x - def.nx * 0.25, maxX: def.x + def.nx * 0.25, minZ: def.z - def.nz * 0.25, maxZ: def.z + def.nz * 0.25 };
}

export function createZoneState(zone) {
  const machines = new Map();
  let totalBlocks = 0;
  for (const def of [...zone.machines, zone.core]) {
    const blockCount = def.nx * def.ny * def.nz;
    machines.set(def.id, { def, alive: true, blockCount });
    if (!def.isCore) totalBlocks += blockCount;
  }
  return { zone, machines, totalBlocks, destroyedBlocks: 0, coreOpen: false };
}

export function destroyMachine(state, id) {
  const m = state.machines.get(id);
  if (!m || !m.alive) return false;
  if (m.def.isCore && !state.coreOpen) return false;
  m.alive = false;
  if (!m.def.isCore) state.destroyedBlocks += m.blockCount;
  return true;
}

export function destructionRatio(state) {
  return state.totalBlocks ? state.destroyedBlocks / state.totalBlocks : 0;
}

export function updateCoreOpen(state) {
  if (state.coreOpen || destructionRatio(state) < CORE_UNLOCK_RATIO) return false;
  state.coreOpen = true;
  return true;
}

function distToRect(x, z, r) {
  return Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
}

export function machinesInRadius(state, x, z, r) {
  const hits = [];
  for (const [id, m] of state.machines) {
    if (!m.alive) continue;
    if (m.def.isCore && !state.coreOpen) continue;
    if (distToRect(x, z, footprint(m.def)) <= r) hits.push(id);
  }
  return hits;
}

function blocked(state, x, z, radius) {
  for (const m of state.machines.values()) {
    if (!m.alive) continue;
    const f = footprint(m.def);
    if (x > f.minX - radius && x < f.maxX + radius && z > f.minZ - radius && z < f.maxZ + radius) return true;
  }
  return false;
}

export function resolveMove(state, from, to, radius = 0.6) {
  const b = state.zone.bounds;
  const tx = Math.min(Math.max(to.x, b.minX + radius), b.maxX - radius);
  const tz = Math.min(Math.max(to.z, b.minZ + radius), b.maxZ - radius);
  if (!blocked(state, tx, tz, radius)) return { x: tx, z: tz };
  let x = from.x;
  let z = from.z;
  if (!blocked(state, tx, z, radius)) x = tx;
  if (!blocked(state, x, tz, radius)) z = tz;
  return { x, z };
}
