import * as THREE from 'three';
import { createWeaponState, tryFire, bombTargets, bombArc, BOMB_FLIGHT_TIME } from '../weapons/giftBomb.js';
import { beamEnds } from '../weapons/laser.js';
import { caneSides, canePath } from '../weapons/cane.js';
import { shardTargets } from '../weapons/ornament.js';
import { WEAPONS, weaponById } from '../weapons/catalog.js';
import { isUnlocked } from '../state/progress.js';
import { BASE } from '../config.js';
import { isHittable, machinesInRadius, machinesOnSegment } from '../world/zoneState.js';
import { box, mat } from '../render/factoryScene.js';
import { lookFor } from '../weapons/looks.js';
import { currentWeapon } from '../weapons/evolution.js';


const GIFT = 0.55;

/** A gift bomb dressed for its enhancement tier; geometry and materials come from the shared caches. */
function makeTierGift(scene, look) {
  const g = new THREE.Group();
  box(g, GIFT, GIFT, GIFT, look.box, 0, 0, 0, look.boxGlow);
  box(g, GIFT * 1.02, GIFT * 1.02, GIFT * 0.18, look.ribbon, 0, 0, 0, look.ribbonGlow);
  box(g, GIFT * 0.18, GIFT * 1.02, GIFT * 1.02, look.ribbon, 0, 0, 0, look.ribbonGlow);
  g.scale.setScalar(look.scale);
  scene.add(g);
  return g;
}

/** Gift bomb: arcs to the aim point and blasts an area. */
function bombRuntime(game) {
  const flights = [];
  return {
    cooldown: (s) => s.bombCooldown,
    fire(origin, aim, start) {
      for (const t of bombTargets(origin, aim, game.stats.bombCount)) {
        const mesh = makeTierGift(game.scene, lookFor(game.progress, 'bomb'));
        mesh.position.set(start.x, start.y, start.z);
        flights.push({ mesh, start, end: { x: t.x, y: 0.3, z: t.z }, t: 0 });
      }
    },
    update(dt) {
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.t += dt / BOMB_FLIGHT_TIME;
        const p = bombArc(f.start, f.end, f.t);
        f.mesh.position.set(p.x, p.y, p.z);
        f.mesh.rotation.x += dt * 10;
        f.mesh.rotation.z += dt * 7;
        if (f.t >= 1) {
          flights.splice(i, 1);
          game.scene.remove(f.mesh);
          const kills = game.blastAt(f.end.x, f.end.z, game.stats.bombRadius);
          game.onShot?.({ weapon: 'bomb', kills });
        }
      }
    },
    reset() {
      for (const f of flights) game.scene.remove(f.mesh);
      flights.length = 0;
    },
  };
}

// Projectile meshes share one set of geometries/materials for the whole session: creating them per shot
// leaks GPU buffers, and creating/disposing a material per shot forces shader recompiles (stutter).
let shared = null;
function assets() {
  if (shared) return shared;
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, ...extra });
  shared = {
    beamGeo: new THREE.BoxGeometry(1, 1, 1),
    caneGeo: new THREE.BoxGeometry(0.16, 0.16, 0.16),
    caneMats: [std(0xd32f2f), std(0xf5f5f5)],
    ballGeo: new THREE.SphereGeometry(0.3, 14, 10),
    ballMat: std(0xc62828, { roughness: 0.3 }),
    bandGeo: new THREE.BoxGeometry(0.62, 0.1, 0.62),
    bandMat: std(0xffd54f),
    capGeo: new THREE.BoxGeometry(0.16, 0.12, 0.16),
    capMat: std(0xb0bec5),
    shardGeo: new THREE.SphereGeometry(0.11, 8, 6),
    shardMats: [0xc62828, 0x2e7d32, 0xffd54f].map((c) => std(c, { emissive: c, emissiveIntensity: 0.6 })),
    // enhancement-tier variants: a handful, made once
    goldMat: std(0xffb300, { roughness: 0.35, metalness: 0.3 }),
    caneGlowMats: [0xd32f2f, 0xf5f5f5].map((c) => std(c, { emissive: c, emissiveIntensity: 0.6 })),
    tierMats: new Map(),
  };
  return shared;
}

const BEAM_LIFE = 0.2;

/** Red-nose laser: instant straight beams; everything they cross bursts. */
function laserRuntime(game) {
  const beams = [];
  // One material per runtime, kept for the session; all live beams fade together (cooldown > beam life).
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 1 });
  return {
    cooldown: (s) => s.laserCooldown,
    fire(origin, aim, start) {
      const s = game.stats;
      let kills = 0;
      for (const { a, b } of beamEnds(origin, aim, s.laserLength, s.laserCount, BASE.laserSpreadDeg)) {
        for (const id of machinesOnSegment(game.state, a, b, s.laserHalfWidth)) if (game.burstMachine(id)) kills++;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const look = lookFor(game.progress, 'laser');
        beamMat.color.setHex(look.color); // the one shared beam material, recoloured per shot
        const mesh = new THREE.Mesh(assets().beamGeo, beamMat);
        mesh.position.set((a.x + b.x) / 2, start.y, (a.z + b.z) / 2);
        mesh.scale.set(Math.hypot(dx, dz), 0.18 * look.scale, s.laserHalfWidth * 2 * Math.sqrt(look.scale));
        mesh.rotation.y = -Math.atan2(dz, dx);
        game.scene.add(mesh);
        beams.push({ mesh, life: BEAM_LIFE });
      }
      game.onShot?.({ weapon: 'laser', kills });
    },
    update(dt) {
      let maxLife = 0;
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life -= dt;
        if (b.life <= 0) {
          beams.splice(i, 1);
          game.scene.remove(b.mesh);
        } else maxLife = Math.max(maxLife, b.life);
      }
      beamMat.opacity = maxLife / BEAM_LIFE;
    },
    reset() {
      for (const b of beams) game.scene.remove(b.mesh);
      beams.length = 0;
    },
  };
}

const CANE_HEIGHT = 1.0;

/** Cached material for a tier colour (bounded: one per colour/glow pair in LOOKS). */
function tierMat(color, glow = 0) {
  const a = assets();
  const key = `${color}:${glow}`;
  if (!a.tierMats.has(key)) {
    a.tierMats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.3, emissive: glow ? color : 0x000000, emissiveIntensity: glow }));
  }
  return a.tierMats.get(key);
}

/** A blocky J-shaped candy cane, red and white stripes; bigger, gold-tipped and glowing when enhanced. */
function makeCane(scene, look = { scale: 1, goldTip: false, glow: 0 }) {
  const g = new THREE.Group();
  const a = assets();
  const geo = a.caneGeo;
  const mats = look.glow ? a.caneGlowMats : a.caneMats;
  const cells = [];
  for (let j = 0; j < 6; j++) cells.push([0, j]); // shaft
  cells.push([-1, 6], [-2, 6], [-3, 5], [-3, 4]); // hook
  cells.forEach(([i, j], n) => {
    const tip = n >= 6 && look.goldTip;
    const m = new THREE.Mesh(geo, tip ? a.goldMat : mats[n % 2]);
    m.position.set(i * 0.16 + 0.24, j * 0.16 - 0.48, 0);
    g.add(m);
  });
  g.rotation.x = Math.PI / 2; // lie flat, then spin around y via the parent
  const holder = new THREE.Group();
  holder.add(g);
  holder.scale.setScalar(look.scale);
  scene.add(holder);
  return holder;
}

/** Candy-cane boomerang: loops out and back, bursting whatever it touches on the way. */
function caneRuntime(game) {
  const flights = [];
  return {
    cooldown: (s) => s.caneCooldown,
    fire(origin, aim) {
      const s = game.stats;
      let dx = aim.x - origin.x;
      let dz = aim.z - origin.z;
      const len = Math.hypot(dx, dz);
      if (len < 1e-9) { dx = 1; dz = 0; } else { dx /= len; dz /= len; }
      for (const side of caneSides(s.caneCount)) {
        const mesh = makeCane(game.scene, lookFor(game.progress, 'cane'));
        mesh.position.set(origin.x, CANE_HEIGHT, origin.z);
        flights.push({ mesh, origin: { ...origin }, dir: { x: dx, z: dz }, dist: s.caneDist, side, u: 0, kills: 0 });
      }
    },
    update(dt) {
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.u = Math.min(f.u + dt / BASE.caneFlightTime, 1);
        const p = canePath(f.origin, f.dir, f.dist, f.side, f.u);
        f.mesh.position.set(p.x, CANE_HEIGHT, p.z);
        f.mesh.rotation.y += dt * 12;
        for (const id of machinesInRadius(game.state, p.x, p.z, game.stats.caneHitRadius)) if (game.burstMachine(id)) f.kills++;
        if (f.u >= 1) {
          flights.splice(i, 1);
          game.scene.remove(f.mesh);
          game.onShot?.({ weapon: 'cane', kills: f.kills });
        }
      }
    },
    reset() {
      for (const f of flights) game.scene.remove(f.mesh);
      flights.length = 0;
    },
  };
}

function makeOrnament(scene, look = { scale: 1, ball: 0xc62828, band: 0xffd54f, bandGlow: 0 }) {
  const a = assets();
  const g = new THREE.Group();
  const ballMat = look.ball === 0xc62828 ? a.ballMat : tierMat(look.ball);
  const bandMat = look.band === 0xffd54f && !look.bandGlow ? a.bandMat : tierMat(look.band, look.bandGlow);
  g.add(new THREE.Mesh(a.ballGeo, ballMat));
  g.add(new THREE.Mesh(a.bandGeo, bandMat));
  const cap = new THREE.Mesh(a.capGeo, a.capMat);
  cap.position.y = 0.32;
  g.add(cap);
  g.scale.setScalar(look.scale);
  scene.add(g);
  return g;
}

function makeShard(scene, n) {
  const a = assets();
  const m = new THREE.Mesh(a.shardGeo, a.shardMats[n % a.shardMats.length]);
  scene.add(m);
  return m;
}

/** Ornament grenade: arcs like a bomb, bursts, then throws shards that burst again where they land. */
function ornamentRuntime(game) {
  const balls = [];
  const shards = [];
  const drop = (m) => game.scene.remove(m);
  return {
    cooldown: (s) => s.ornCooldown,
    fire(origin, aim, start) {
      const mesh = makeOrnament(game.scene, lookFor(game.progress, 'ornament'));
      mesh.position.set(start.x, start.y, start.z);
      balls.push({ mesh, start, end: { x: aim.x, y: 0.3, z: aim.z }, t: 0 });
    },
    update(dt) {
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.t += dt / BASE.ornFlightTime;
        const p = bombArc(b.start, b.end, b.t);
        b.mesh.position.set(p.x, p.y, p.z);
        b.mesh.rotation.y += dt * 8;
        if (b.t >= 1) {
          balls.splice(i, 1);
          game.scene.remove(b.mesh);
          const { x, z } = b.end;
          // one tally per ornament: its own blast plus every shard; reported when the last shard lands
          const tally = { kills: game.blastAt(x, z, game.stats.ornRadius), left: 0 };
          shardTargets({ x, z }, game.stats.ornShards, BASE.ornShardDist).forEach((to, n) => {
            const mesh = makeShard(game.scene, n);
            mesh.position.set(x, 0.3, z);
            shards.push({ mesh, from: { x, z }, to, k: 0, tally });
            tally.left++;
          });
          if (tally.left === 0) game.onShot?.({ weapon: 'ornament', kills: tally.kills });
        }
      }
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.k = Math.min(s.k + dt / BASE.ornShardTime, 1);
        s.mesh.position.set(
          s.from.x + (s.to.x - s.from.x) * s.k,
          0.3 + 1.5 * 4 * s.k * (1 - s.k),
          s.from.z + (s.to.z - s.from.z) * s.k,
        );
        if (s.k >= 1) {
          shards.splice(i, 1);
          drop(s.mesh);
          s.tally.kills += game.blastAt(s.to.x, s.to.z, BASE.ornShardRadius);
          if (--s.tally.left === 0) game.onShot?.({ weapon: 'ornament', kills: s.tally.kills });
        }
      }
    },
    reset() {
      for (const b of balls) game.scene.remove(b.mesh);
      for (const s of shards) drop(s.mesh);
      balls.length = 0;
      shards.length = 0;
    },
  };
}

/**
 * Weapon selection (number keys), firing with per-weapon cooldowns, and every projectile in flight.
 * Adds game.weaponId, game.selectWeapon(id) and game.fireWeapon(aim). Needs attachCombat first (game.blastAt).
 */
export function attachArsenal(game, effects, hud) {
  const { rudolph, input } = game;
  const runtimes = { bomb: bombRuntime(game), laser: laserRuntime(game), cane: caneRuntime(game), ornament: ornamentRuntime(game) };
  const cooldowns = Object.fromEntries(WEAPONS.map((w) => [w.id, createWeaponState()]));
  // One weapon at a time: it follows the save's evolution (see weapons/evolution.js).
  game.weaponId = currentWeapon(game.progress);
  const setProgress = game.setProgress;
  game.setProgress = (p) => {
    const before = currentWeapon(game.progress);
    setProgress(p);
    const now = currentWeapon(game.progress);
    if (now !== before) game.weaponId = now; // evolved (or a new game): carry the new weapon
  };

  /** Dev/test hook: use an earlier weapon already reached. Players have no key for this. */
  game.selectWeapon = (id) => {
    const w = weaponById(id);
    if (!w || !isUnlocked(game.progress, id)) return false;
    if (!runtimes[id]) return false;
    game.weaponId = id;
    return true;
  };

  game.fireWeapon = (aim) => {
    const rt = runtimes[game.weaponId];
    if (!tryFire(cooldowns[game.weaponId], game.time, rt.cooldown(game.stats))) return false;
    rudolph.face(aim.x, aim.z);
    rudolph.nod();
    const p = rudolph.group.position;
    rt.fire({ x: p.x, z: p.z }, aim, rudolph.launchPoint());
    game.onFire?.();
    return true;
  };

  function nearestTarget() {
    const p = rudolph.group.position;
    let best = null;
    let bestD = Infinity;
    for (const [, m] of game.state.machines) {
      if (!isHittable(game.state, m)) continue;
      const dd = Math.hypot(m.def.x - p.x, m.def.z - p.z);
      if (dd < bestD) { bestD = dd; best = m.def; }
    }
    return best && { x: best.x, z: best.z };
  }

  function update(dt) {
    if (dt === 0) return;
    if (game.firingEnabled && (game.autoplay || input.isFiring())) {
      const aim = game.autoplay ? nearestTarget() : input.aimPoint();
      if (aim) game.fireWeapon(aim);
    }
    for (const rt of Object.values(runtimes)) rt.update(dt);
  }

  function reset() {
    for (const rt of Object.values(runtimes)) rt.reset();
    for (const ws of Object.values(cooldowns)) ws.lastFire = -Infinity;
    game.weaponId = currentWeapon(game.progress);
  }

  const resetCombat = game.resetCombat;
  game.resetCombat = () => { resetCombat?.(); reset(); };
  game.hooks.push(update);
  return { reset };
}
