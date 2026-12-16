import { UNLOCK_RATIO } from '../config.js';
import { kindBlocks } from './kinds.js';
import { worldYaw } from './factory.js';

/** @typedef {import('./factory.js').MachineDef} MachineDef */
/** @typedef {import('./factory.js').Rect} Rect */

/** World-space blocks for one object, from its kind's voxel model. */
export function machineBlocks(def) {
  const { nx, ny, nz } = def;
  const seed = [...def.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const angle = worldYaw(def);
  const c = Math.cos(angle), s = Math.sin(angle);
  return kindBlocks(def.kind ?? 'machine', nx, ny, nz, def.accent, seed).map(({ i, j, k, color, glow }) => {
    const x = (i - (nx - 1) / 2) * (def.mirrorX ? -0.5 : 0.5);
    const z = (k - (nz - 1) / 2) * 0.5;
    return { x: def.x + c*x + s*z, y: 0.25 + j * 0.5, z: def.z + c*z - s*x, color, glow };
  });
}

/** @returns {Rect} */
export function footprint(def) {
  return { minX: def.x - def.nx * 0.25, maxX: def.x + def.nx * 0.25, minZ: def.z - def.nz * 0.25, maxZ: def.z + def.nz * 0.25 };
}

// Durability follows the visible equipment, independently of its debris or gear value.
const DURABILITY = {
  teddy: 2, giftPile: 2, bellCrate: 2, giftPallet: 2, printer: 2, conveyor: 2,
  robot: 3, castle: 3, train: 3, machine: 3, ribbonStation: 3, monitors: 3,
  paintBooth: 3, cargo: 3, guard: 3, server: 3, sleighJack: 3,
  wrapPress: 4, robotArm: 4, sleigh: 4, freezer: 4, controlDesk: 4, powerCabinet: 4,
  crane: 5, coolingUnit: 5, palletStacker: 5,
};

export function createWorldState(factory, unlocked = 1, destroyedIds = [], remainingHp = {}) {
  const machines = new Map();
  const guards = [];
  const zoneTotals = factory.zones.map(() => 0);
  for (const def of [...factory.zones.flatMap((z) => z.objects), factory.core]) {
    const blockCount = machineBlocks(def).length;
    const maxHp = def.isCore ? 8 : DURABILITY[def.model ?? def.kind] ?? 3;
    const machine = { def, alive: true, blockCount, maxHp, hp: maxHp };
    if (def.kind === 'guard') {
      machine.def = { ...def };
      guards.push({ machine, home: def, patrolOut: true, waypoint: null, replanIn: 0 });
    }
    machines.set(def.id, machine);
    if (!def.isCore) zoneTotals[def.zone ?? 0] += blockCount;
  }
  const state = { factory, machines, guards, zoneTotals, zoneDestroyed: zoneTotals.map(() => 0), unlocked: 1, coreOpen: false };
  setUnlocked(state, unlocked);
  const saved = new Set(destroyedIds);
  const activeZone = state.unlocked - 1;
  for (const machine of machines.values()) {
    const { id, isCore, zone = 0 } = machine.def;
    if (zone > activeZone || (isCore && zone !== activeZone)) continue;
    if (zone === activeZone && (isCore || !saved.has(id))) {
      const hp = remainingHp[id];
      if (Number.isInteger(hp) && hp > 0 && hp < machine.maxHp) machine.hp = hp;
      continue;
    }
    machine.alive = false;
    machine.hp = 0;
    state.zoneDestroyed[zone] += machine.blockCount;
  }
  state.coreOpen = state.unlocked === factory.zones.length && zoneRatio(state, activeZone) >= UNLOCK_RATIO;
  const core = machines.get(factory.core.id);
  if (!state.coreOpen) core.hp = core.maxHp;
  return state;
}

export function checkpoint(state) {
  const destroyedIds = [], remainingHp = {};
  for (const { def, alive, hp, maxHp } of state.machines.values()) {
    if ((def.zone ?? 0) !== state.unlocked - 1) continue;
    if (!alive && !def.isCore) destroyedIds.push(def.id);
    if (alive && hp < maxHp) remainingHp[def.id] = hp;
  }
  return { destroyedIds, remainingHp };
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
  m.hp = 0;
  if (!m.def.isCore) state.zoneDestroyed[m.def.zone ?? 0] += m.blockCount;
  return true;
}

export function zoneRatio(state, i) {
  const total = state.zoneTotals[i];
  return total ? state.zoneDestroyed[i] / total : 1;
}

export const GUARD_RADIUS = 2.8;

export function guardSlowsAt(state, x, z) {
  const zone = zoneIndexAt(state, x);
  return zone < state.unlocked && state.guards.some(({ machine: { alive, def } }) =>
    alive && def.zone === zone && Math.hypot(x - def.x, z - def.z) < GUARD_RADIUS);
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

/** Guards avoid conveyors. Rudolph can walk onto their decks. */
export function obstacles(state, exceptId, walkOnBelts = false) {
  const f = state.factory;
  const out = [];
  for (const m of state.machines.values()) {
    if (walkOnBelts && m.def.kind === 'conveyor') continue;
    if (m.alive && m.def.id !== exceptId) out.push(footprint(m.def));
  }
  out.push(...f.walls);
  f.gates.forEach((g, i) => { if (i >= state.unlocked - 1) out.push(g); });
  out.push(...(f.decor ?? []));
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
  const rects = obstacles(state, undefined, true);
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / MAX_STEP));
  let pos = { x: from.x, z: from.z };
  const dx = (to.x - from.x) / steps;
  const dz = (to.z - from.z) / steps;
  for (let n = 0; n < steps; n++) pos = stepMove(state.factory.bounds, rects, pos, { x: pos.x + dx, z: pos.z + dz }, radius);
  return pos;
}

export const BELT_HEIGHT = 1.18;

export function beltUnder(state, pos) {
  const zone = state.factory.zones[zoneIndexAt(state, pos.x)];
  for (const def of zone.objects) {
    if (def.kind !== 'conveyor' || Math.abs(pos.z - def.z) > def.nz * 0.25) continue;
    if (Math.abs(pos.x - def.x) <= def.nx * 0.25 && state.machines.get(def.id).alive) return def.id;
  }
  return null;
}

/** Combine walking and deck travel before resolving walls and machinery. */
export function moveRudolph(state, pos, dx, dz, travel, dt) {
  const next = resolveMove(state, pos, { x: pos.x + dx + travel, z: pos.z + dz });
  const height = beltUnder(state, next) ? BELT_HEIGHT : 0;
  pos.x = next.x;
  pos.z = next.z;
  pos.y += Math.max(-8 * dt, Math.min(12 * dt, height - pos.y));
}

function stepMove(b, rects, from, to, radius) {
  const tx = Math.min(Math.max(to.x, b.minX + radius), b.maxX - radius);
  const tz = Math.min(Math.max(to.z, b.minZ + radius), b.maxZ - radius);
  if (!blocked(rects, tx, tz, radius)) return { x: tx, z: tz };
  let x = from.x;
  let z = from.z;
  if (!blocked(rects, tx, z, radius)) x = tx;
  if (!blocked(rects, x, tz, radius)) z = tz;
  return { x, z };
}

const GUARD_BODY = 1;
const GUARD_ALERT = 8;
const GUARD_STOP = 1.65;
const PATROL_SPEED = 1.6;
const CHASE_SPEED = 3.8;
const NEIGHBORS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function guardWaypoint(from, target, bounds, obstacles) {
  const blockers = obstacles.map((r) => ({
    minX: r.minX - GUARD_BODY, maxX: r.maxX + GUARD_BODY,
    minZ: r.minZ - GUARD_BODY, maxZ: r.maxZ + GUARD_BODY,
  }));
  const clear = (a, b) => !blockers.some((r) => segmentHitsRect(a, b, r));
  if (clear(from, target)) return target;

  // Search the nearby aisles on a grid anchored at the guard's current position.
  const queue = [{ ...from, first: null }];
  const visited = new Set([`${from.x},${from.z}`]);
  let nearest = queue[0];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (node.first && clear(node, target)) return node.first;
    if (distance(node, target) < distance(nearest, target)) nearest = node;
    for (const [dx, dz] of NEIGHBORS) {
      const x = node.x + dx * 0.75;
      const z = node.z + dz * 0.75;
      if (x < bounds.minX + GUARD_BODY || x > bounds.maxX - GUARD_BODY ||
          z < bounds.minZ + GUARD_BODY || z > bounds.maxZ - GUARD_BODY) continue;
      const key = `${x.toFixed(3)},${z.toFixed(3)}`;
      if (visited.has(key) || distance(from, { x, z }) > GUARD_ALERT + 2 || !clear(node, { x, z })) continue;
      const next = { x, z };
      queue.push({ ...next, first: node.first ?? next });
      visited.add(key);
    }
  }
  return nearest.first;
}

export function updateGuards(state, player, dt) {
  if (dt <= 0) return;
  const playerZone = zoneIndexAt(state, player.x);
  for (const guard of state.guards) {
    const { machine, home } = guard;
    const { def } = machine;
    if (!isHittable(state, machine) || def.zone !== playerZone) continue;
    const from = { x: def.x, z: def.z };
    const playerDistance = distance(from, player);
    const emergency = zoneRatio(state, playerZone) >= 0.75;
    const chasing = emergency || playerDistance < GUARD_ALERT;
    if (chasing && playerDistance <= GUARD_STOP) continue;

    const patrolEnd = { x: home.x, z: home.z + (home.z < 4 ? 2.5 : -2.5) };
    const target = chasing ? player : guard.patrolOut ? patrolEnd : home;
    const targetDistance = distance(from, target);
    if (!chasing && targetDistance < 0.12) {
      guard.patrolOut = !guard.patrolOut;
      guard.waypoint = null;
      continue;
    }

    const bounds = state.factory.zones[def.zone].bounds;
    const rects = obstacles(state, def.id).filter((r) => r.minX < bounds.maxX && r.maxX > bounds.minX);
    guard.replanIn -= dt;
    if (!guard.waypoint || guard.replanIn <= 0 || guard.chasing !== chasing) {
      guard.waypoint = guardWaypoint(from, target, bounds, rects) ?? from;
      guard.chasing = chasing;
      guard.replanIn = 0.25;
    }
    const waypoint = guard.waypoint;
    const length = distance(from, waypoint);
    if (length < 0.001) continue;
    const reach = chasing ? playerDistance - GUARD_STOP : targetDistance;
    const step = Math.min((chasing ? CHASE_SPEED : PATROL_SPEED) * dt, length, reach, MAX_STEP);
    const next = stepMove(bounds, rects, from, {
      x: from.x + (waypoint.x - from.x) * step / length,
      z: from.z + (waypoint.z - from.z) * step / length,
    }, GUARD_BODY);
    if (distance(next, player) < GUARD_STOP && distance(next, player) < playerDistance) continue;
    Object.assign(def, next);
  }
}
