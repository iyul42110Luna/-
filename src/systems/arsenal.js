import * as THREE from 'three';
import { createWeaponState, tryFire, bombTargets, bombArc, BOMB_FLIGHT_TIME } from '../weapons/giftBomb.js';
import { beamEnds } from '../weapons/laser.js';
import { WEAPONS, weaponById } from '../weapons/catalog.js';
import { isUnlocked } from '../state/progress.js';
import { BASE } from '../config.js';
import { isHittable, machinesOnSegment } from '../world/zoneState.js';
import { makeGift } from '../render/factoryScene.js';

const lockedToast = (w) => `${w.name}: 상점에서 별 ${w.starCost}개로 해금할 수 있어요.`;

/** Gift bomb: arcs to the aim point and blasts an area. */
function bombRuntime(game) {
  const flights = [];
  return {
    cooldown: (s) => s.bombCooldown,
    fire(origin, aim, start) {
      for (const t of bombTargets(origin, aim, game.stats.bombCount)) {
        const mesh = makeGift(game.scene, 0.55, 0xd32f2f);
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
          game.blastAt(f.end.x, f.end.z, game.stats.bombRadius);
        }
      }
    },
    reset() {
      for (const f of flights) game.scene.remove(f.mesh);
      flights.length = 0;
    },
  };
}

const BEAM_LIFE = 0.2;

/** Red-nose laser: instant straight beams; everything they cross bursts. */
function laserRuntime(game) {
  const beams = [];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  return {
    cooldown: (s) => s.laserCooldown,
    fire(origin, aim, start) {
      const s = game.stats;
      for (const { a, b } of beamEnds(origin, aim, s.laserLength, s.laserCount, BASE.laserSpreadDeg)) {
        for (const id of machinesOnSegment(game.state, a, b, s.laserHalfWidth)) game.burstMachine(id);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 1 }));
        mesh.position.set((a.x + b.x) / 2, start.y, (a.z + b.z) / 2);
        mesh.scale.set(Math.hypot(dx, dz), 0.18, s.laserHalfWidth * 2);
        mesh.rotation.y = -Math.atan2(dz, dx);
        game.scene.add(mesh);
        beams.push({ mesh, life: BEAM_LIFE });
      }
    },
    update(dt) {
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life -= dt;
        b.mesh.material.opacity = Math.max(b.life / BEAM_LIFE, 0);
        if (b.life <= 0) {
          beams.splice(i, 1);
          game.scene.remove(b.mesh);
          b.mesh.material.dispose();
        }
      }
    },
    reset() {
      for (const b of beams) { game.scene.remove(b.mesh); b.mesh.material.dispose(); }
      beams.length = 0;
    },
  };
}

/**
 * Weapon selection (number keys), firing with per-weapon cooldowns, and every projectile in flight.
 * Adds game.weaponId, game.selectWeapon(id) and game.fireWeapon(aim). Needs attachCombat first (game.blastAt).
 */
export function attachArsenal(game, effects, hud, extraRuntimes = {}) {
  const { rudolph, input } = game;
  const runtimes = { bomb: bombRuntime(game), laser: laserRuntime(game), ...extraRuntimes };
  const cooldowns = Object.fromEntries(WEAPONS.map((w) => [w.id, createWeaponState()]));
  game.weaponId = 'bomb';

  game.selectWeapon = (id) => {
    const w = weaponById(id);
    if (!w) return false;
    if (!isUnlocked(game.progress, id)) {
      hud.toast(lockedToast(w));
      return false;
    }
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
    if (game.firingEnabled) {
      for (const w of WEAPONS) if (input.takePressed?.(w.key)) game.selectWeapon(w.id);
    }
    if (game.firingEnabled && (game.autoplay || input.isFiring())) {
      const aim = game.autoplay ? nearestTarget() : input.aimPoint();
      if (aim) game.fireWeapon(aim);
    }
    for (const rt of Object.values(runtimes)) rt.update(dt);
  }

  function reset() {
    for (const rt of Object.values(runtimes)) rt.reset();
    for (const ws of Object.values(cooldowns)) ws.lastFire = -Infinity;
    if (!isUnlocked(game.progress, game.weaponId)) game.weaponId = 'bomb';
  }

  const resetCombat = game.resetCombat;
  game.resetCombat = () => { resetCombat?.(); reset(); };
  game.hooks.push(update);
  return { reset };
}
