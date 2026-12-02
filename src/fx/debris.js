import { MAX_DT } from '../config.js';

const GRAVITY = 22;
const FLOOR = 0.24;
const REST_SPEED = 0.3;
const REST_DELAY = 4;
const SHRINK_TIME = 0.5;

/**
 * @typedef {{x:number,y:number,z:number,vx:number,vy:number,vz:number,rx:number,ry:number,rz:number,
 *   wx:number,wy:number,wz:number,scale:number,rest:number,handle:any}} Debris
 */

export function clampDt(dt) {
  return Math.min(Math.max(dt, 0), MAX_DT);
}

export function createDebris(max = 1500) {
  return { items: /** @type {Debris[]} */ ([]), max };
}

/** Blocks fly away from `center`, always with an upward kick (same feel as the preview). */
export function spawnBurst(sys, blocks, center, rng = Math.random) {
  const rand = (a, b) => a + rng() * (b - a);
  for (const b of blocks) {
    let dx = b.x - center.x;
    let dy = Math.max(b.y - center.y, 0.1);
    let dz = b.z - center.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const speed = rand(4, 10);
    dx = (dx / len) * speed;
    dy = (dy / len) * speed + rand(4, 10);
    dz = (dz / len) * speed;
    sys.items.push({
      x: b.x, y: b.y, z: b.z,
      vx: dx, vy: dy, vz: dz,
      rx: 0, ry: 0, rz: 0,
      wx: rand(-9, 9), wy: rand(-9, 9), wz: rand(-9, 9),
      scale: 1, rest: 0, handle: b.handle,
    });
  }
  const over = sys.items.length - sys.max;
  return over > 0 ? sys.items.splice(0, over) : [];
}

/**
 * @param {{expire?: boolean}} [opts] expire:false keeps settled pieces forever (ending ruins)
 * @returns {Debris[]} pieces removed this step
 */
export function stepDebris(sys, dt, bounds, { expire = true } = {}) {
  const removed = [];
  const keep = [];
  for (const p of sys.items) {
    p.vy -= GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.rx += p.wx * dt;
    p.ry += p.wy * dt;
    p.rz += p.wz * dt;

    let onFloor = false;
    if (p.y < FLOOR) {
      p.y = FLOOR;
      p.vy *= -0.35;
      if (Math.abs(p.vy) < 1) p.vy = 0;
      p.vx *= 0.75;
      p.vz *= 0.75;
      p.wx *= 0.7; p.wy *= 0.7; p.wz *= 0.7;
      onFloor = true;
    }
    if (p.x < bounds.minX) { p.x = bounds.minX; p.vx = Math.abs(p.vx) * 0.4; }
    if (p.x > bounds.maxX) { p.x = bounds.maxX; p.vx = -Math.abs(p.vx) * 0.4; }
    if (p.z < bounds.minZ) { p.z = bounds.minZ; p.vz = Math.abs(p.vz) * 0.4; }
    if (p.z > bounds.maxZ) { p.z = bounds.maxZ; p.vz = -Math.abs(p.vz) * 0.4; }

    if (onFloor && Math.hypot(p.vx, p.vy, p.vz) < REST_SPEED) p.rest += dt;
    if (expire && p.rest > REST_DELAY) p.scale -= dt / SHRINK_TIME;

    if (p.scale <= 0.001) removed.push(p);
    else keep.push(p);
  }
  sys.items = keep;
  return removed;
}
