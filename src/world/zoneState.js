import { UNLOCK_RATIO } from '../config.js';
import { kindBlocks } from './kinds.js';

/** @typedef {import('./factory.js').MachineDef} MachineDef */
/** @typedef {import('./factory.js').Rect} Rect */

/** World-space blocks for one object, from its kind's voxel model. */
export function machineBlocks(def) {
  const { nx, ny, nz } = def;
  const seed = [...def.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return kindBlocks(def.kind ?? 'machine', nx, ny, nz, def.accent, seed).map(({ i, j, k, color, glow }) => ({
    x: def.x + (i - (nx - 1) / 2) * 0.5,
    y: 0.25 + j * 0.5,
    z: def.z + (k - (nz - 1) / 2) * 0.5,
    color,
    glow,
  }));
}

/** @returns {Rect} */
export function footprint(def) {
  return { minX: def.x - def.nx * 0.25, maxX: def.x + def.nx * 0.25, minZ: def.z - def.nz * 0.25, maxZ: def.z + def.nz * 0.25 };
}

export function createWorldState(factory, unlocked = 1) {
  const machines = new Map();
  const zoneTotals = factory.zones.map(() => 0);
  for (const def of [...factory.zones.flatMap((z) => z.objects), factory.core]) {
    const blockCount = machineBlocks(def).length;
    machines.set(def.id, { def, alive: true, blockCount });
    if (!def.isCore) zoneTotals[def.zone ?? 0] += blockCount;
  }
  const state = { factory, machines, zoneTotals, zoneDestroyed: zoneTotals.map(() => 0), unlocked: 1, coreOpen: false };
  setUnlocked(state, unlocked);
  return state;
}

export function setUnlocked(state, n) {
  const max = state.factory.zones.length;
  state.unlocked = Math.min(Math.max(Math.floor(Number(n) || 1), 1), max);
  return state.unlocked;
}

/** Can a weapon hit this object right now? Alive, in an opened zone, and not a still-covered core. */
export function isHittable(state, m) {
  if (!m.alive) return false;
  if ((m.def.zone ?? 0) >= state.unlocked) return false;
  if (m.def.isCore && !state.coreOpen) return false;
  return true;
}

export function destroyMachine(state, id) {
  const m = state.machines.get(id);
  if (!m || !isHittable(state, m)) return false;
  m.alive = false;
  if (!m.def.isCore) state.zoneDestroyed[m.def.zone ?? 0] += m.blockCount;
  return true;
}

export function zoneRatio(state, i) {
  const total = state.zoneTotals[i];
  return total ? state.zoneDestroyed[i] / total : 1;
}

export function zoneIndexAt(state, x) {
  const zones = state.factory.zones;
  for (const z of zones) if (x >= z.bounds.minX && x < z.bounds.maxX) return z.index;
  return x < zones[0].bounds.minX ? 0 : zones.length - 1;
}

/** One step of progression: opens the next gate, or the core once the last zone is wrecked. */
export function updateUnlocks(state) {
  const last = state.unlocked - 1;
  if (zoneRatio(state, last) < UNLOCK_RATIO) return [];
  if (state.unlocked < state.factory.zones.length) {
    state.unlocked++;
    return [{ type: 'gate', zone: last }];
  }
  if (!state.coreOpen) {
    state.coreOpen = true;
    return [{ type: 'core' }];
  }
  return [];
}

function distToRect(x, z, r) {
  return Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
}

export function machinesInRadius(state, x, z, r) {
  const hits = [];
  for (const [id, m] of state.machines) {
    if (isHittable(state, m) && distToRect(x, z, footprint(m.def)) <= r) hits.push(id);
  }
  return hits;
}

/** Everything Rudolph can't walk through right now. */
export function obstacles(state) {
  const f = state.factory;
  const out = [];
  for (const m of state.machines.values()) if (m.alive) out.push(footprint(m.def));
  out.push(...f.walls);
  f.gates.forEach((g, i) => { if (i >= state.unlocked - 1) out.push(g); });
  out.push(...f.decor);
  return out;
}

/** Does segment a->b cross the rectangle? (slab clipping) */
function segmentHitsRect(a, b, r) {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, r.minX, r.maxX], [a.z, b.z - a.z, r.minZ, r.maxZ]]) {
    if (Math.abs(d) < 1e-12) {
      if (p < lo || p > hi) return false;
      continue;
    }
    let ta = (lo - p) / d;
    let tb = (hi - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/** Hittable machines whose footprint, widened by `halfWidth`, the segment a->b crosses. */
export function machinesOnSegment(state, a, b, halfWidth) {
  const hits = [];
  for (const [id, m] of state.machines) {
    if (!isHittable(state, m)) continue;
    const f = footprint(m.def);
    const r = { minX: f.minX - halfWidth, maxX: f.maxX + halfWidth, minZ: f.minZ - halfWidth, maxZ: f.maxZ + halfWidth };
    if (segmentHitsRect(a, b, r)) hits.push(id);
  }
  return hits;
}

function blocked(rects, x, z, radius) {
  return rects.some((f) => x > f.minX - radius && x < f.maxX + radius && z > f.minZ - radius && z < f.maxZ + radius);
}

const MAX_STEP = 0.25;

/** Slide-collide a move; long moves are split into short steps so thin walls can't be skipped. */
export function resolveMove(state, from, to, radius = 0.6) {
  const rects = obstacles(state);
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / MAX_STEP));
  let pos = { x: from.x, z: from.z };
  const dx = (to.x - from.x) / steps;
  const dz = (to.z - from.z) / steps;
  for (let n = 0; n < steps; n++) pos = stepMove(state, rects, pos, { x: pos.x + dx, z: pos.z + dz }, radius);
  return pos;
}

function stepMove(state, rects, from, to, radius) {
  const b = state.factory.bounds;
  const tx = Math.min(Math.max(to.x, b.minX + radius), b.maxX - radius);
  const tz = Math.min(Math.max(to.z, b.minZ + radius), b.maxZ - radius);
  if (!blocked(rects, tx, tz, radius)) return { x: tx, z: tz };
  let x = from.x;
  let z = from.z;
  if (!blocked(rects, tx, z, radius)) x = tx;
  if (!blocked(rects, x, tz, radius)) z = tz;
  return { x, z };
}
