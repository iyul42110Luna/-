import * as THREE from 'three';
import { createWeaponState, tryFire, bombTargets, bombArc, BOMB_FLIGHT_TIME } from '../weapons/giftBomb.js';
import { createDebris, spawnBurst, stepDebris } from '../fx/debris.js';
import { destroyMachine, machinesInRadius, updateUnlocks, footprint, isHittable, zoneIndexAt } from '../world/zoneState.js';
import { rewardForMachine, addReward } from '../state/progress.js';
import { makeGift } from '../render/factoryScene.js';

const CORE_CLOSED_HINT = '덮개에 막혔다! 중앙 제어실을 70% 부수면 열린다.';
const gateToast = (name) => `${name} 문이 열렸다!`;
const LOCKED_HINT = '셔터가 열려야 부술 수 있다!';
const CORE_OPEN_TOAST = '메인 코어가 열렸다! 한 방이면 끝이다.';

/**
 * Gift bomb firing, machine bursts, debris, rewards and the main core's cover.
 * Adds game.burstMachine(id, {reward}) and game.firingEnabled.
 */
export function attachCombat(game, effects, hud) {
  const { scene, blocks, rudolph, input } = game;
  const ws = createWeaponState();
  const debris = createDebris(2500);
  const flights = [];
  let coreCover = null;
  // The core's glow light lives for the whole session; it is dimmed, never removed, because changing the
  // number of lights forces every material's shader to recompile (a visible hitch right at the climax).
  const coreLight = new THREE.PointLight(0xff3b3b, 0, 9, 1.5);
  scene.add(coreLight);
  let coreLit = false;
  let lastClosedHint = -Infinity;
  let lastLockedHint = -Infinity;
  game.firingEnabled = true;

  function coreDef() {
    return game.factory.core;
  }

  function buildCoreCover() {
    if (coreCover) disposeCover();
    const d = coreDef();
    const f = footprint(d);
    const w = f.maxX - f.minX + 0.6;
    const dd = f.maxZ - f.minZ + 0.6;
    const h = d.ny * 0.5 + 0.4;
    coreCover = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, dd),
      new THREE.MeshStandardMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 }),
    );
    coreCover.position.set(d.x, h / 2, d.z);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(coreCover.geometry), new THREE.LineBasicMaterial({ color: 0xb3e5fc }));
    coreCover.add(edges);
    scene.add(coreCover);
    coreLight.position.set(d.x, h + 1, d.z);
    coreLit = true;
  }

  function disposeCover() {
    scene.remove(coreCover);
    coreCover.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    coreCover = null;
  }

  function openCore() {
    const d = coreDef();
    if (coreCover) {
      const p = coreCover.position;
      const g = coreCover.geometry.parameters;
      const shell = [];
      for (let i = 0; i < 70; i++) {
        const side = i % 4;
        const u = Math.random() - 0.5;
        const y = Math.random() * g.height;
        const x = side < 2 ? p.x + u * g.width : p.x + (side === 2 ? -0.5 : 0.5) * g.width;
        const z = side < 2 ? p.z + (side === 0 ? -0.5 : 0.5) * g.depth : p.z + u * g.depth;
        shell.push({ x, y, z, handle: blocks.add({ x, y, z, color: 0x81d4fa }) });
      }
      for (const r of spawnBurst(debris, shell, { x: p.x, y: 1, z: p.z })) blocks.remove(r.handle);
      disposeCover();
      effects.explode({ x: d.x, y: 2, z: d.z }, 1.2);
      effects.shake(0.5);
    }
    hud.toast(CORE_OPEN_TOAST, 3500);
  }

  function openGate(i) {
    const g = game.factory.gates[i];
    const parts = game.gateParts.get(i) || [];
    game.gateParts.delete(i);
    const center = { x: (g.minX + g.maxX) / 2, y: 0.8, z: (g.minZ + g.maxZ) / 2 };
    for (const r of spawnBurst(debris, parts, center)) blocks.remove(r.handle);
    effects.explode(center, 1.2);
    effects.shake(0.5);
    hud.toast(gateToast(game.factory.zones[i + 1].name), 3000);
    const reached = Math.max(game.progress.zoneReached, game.state.unlocked);
    if (reached !== game.progress.zoneReached) game.setProgress({ ...game.progress, zoneReached: reached });
    game.onProgress(game.progress, 'unlock');
  }

  /** fx:false bursts without flash/shake/pickups (used for off-screen wreckage in the ending). */
  function burstMachine(id, { reward = true, fx = true } = {}) {
    if (!destroyMachine(game.state, id)) return false;
    const m = game.state.machines.get(id);
    const d = m.def;
    const parts = game.machineParts.get(id) || [];
    game.machineParts.delete(id);
    const center = { x: d.x, y: d.ny * 0.25, z: d.z };
    for (const r of spawnBurst(debris, parts, center)) blocks.remove(r.handle);
    const size = m.blockCount / 60;
    if (fx) {
      effects.explode(center, Math.min(0.6 + size * 0.4, 1.5));
      effects.shake(Math.min(0.25 + size * 0.15, 0.6));
    }
    if (reward) {
      const r = rewardForMachine(m.blockCount, game.stats.gearMult);
      game.setProgress(addReward(game.progress, r));
      game.onProgress(game.progress, 'reward');
      if (fx) {
        effects.pickups(center, 'gear', Math.min(8, 3 + Math.floor(m.blockCount / 20)));
        effects.pickups(center, 'star', Math.min(4, r.stars));
      }
    }
    if (d.isCore) {
      coreLit = false;
      coreLight.intensity = 0;
      game.onModeEvent('coreDestroyed');
    } else {
      for (const e of updateUnlocks(game.state)) {
        if (e.type === 'gate') openGate(e.zone);
        else openCore();
      }
    }
    return true;
  }

  function land(f) {
    scene.remove(f.mesh);
    const { x, z } = f.end;
    effects.explode({ x, y: 0.3, z }, 0.35);
    const hits = machinesInRadius(game.state, x, z, game.stats.bombRadius);
    let any = false;
    for (const id of hits) any = burstMachine(id) || any;
    if (!any && zoneIndexAt(game.state, x) >= game.state.unlocked && game.time - lastLockedHint > 3) {
      lastLockedHint = game.time;
      hud.toast(LOCKED_HINT);
    }
    if (!any && !game.state.coreOpen && coreCover) {
      const f2 = footprint(coreDef());
      const dx = Math.max(f2.minX - x, 0, x - f2.maxX);
      const dz = Math.max(f2.minZ - z, 0, z - f2.maxZ);
      if (Math.hypot(dx, dz) <= game.stats.bombRadius && game.time - lastClosedHint > 3) {
        lastClosedHint = game.time;
        hud.toast(CORE_CLOSED_HINT);
      }
    }
  }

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

    const firing = game.firingEnabled && (game.autoplay || input.isFiring());
    if (firing) {
      const aim = game.autoplay ? nearestTarget() : input.aimPoint();
      if (aim && tryFire(ws, game.time, game.stats.bombCooldown)) {
        rudolph.face(aim.x, aim.z);
        rudolph.nod();
        const start = rudolph.launchPoint();
        for (const t of bombTargets({ x: rudolph.group.position.x, z: rudolph.group.position.z }, aim, game.stats.bombCount)) {
          const mesh = makeGift(scene, 0.55, 0xd32f2f);
          mesh.position.set(start.x, start.y, start.z);
          flights.push({ mesh, start, end: { x: t.x, y: 0.3, z: t.z }, t: 0 });
        }
      }
    }

    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      f.t += dt / BOMB_FLIGHT_TIME;
      const p = bombArc(f.start, f.end, f.t);
      f.mesh.position.set(p.x, p.y, p.z);
      f.mesh.rotation.x += dt * 10;
      f.mesh.rotation.z += dt * 7;
      if (f.t >= 1) {
        flights.splice(i, 1);
        land(f);
      }
    }

    for (const r of stepDebris(debris, dt, game.factory.bounds, { expire: !game.keepDebris })) blocks.remove(r.handle);
    for (const p of debris.items) blocks.set(p.handle, { x: p.x, y: p.y, z: p.z, rx: p.rx, ry: p.ry, rz: p.rz, scale: p.scale });

    coreLight.intensity = coreLit ? 5 + Math.sin(game.time * 5) * 2.5 : 0;
    effects.update(dt);
  }

  function reset() {
    for (const f of flights) scene.remove(f.mesh);
    flights.length = 0;
    for (const p of debris.items) blocks.remove(p.handle);
    debris.items.length = 0;
    ws.lastFire = -Infinity;
    buildCoreCover();
  }

  game.burstMachine = burstMachine;
  game.resetCombat = reset;
  game.debris = debris;
  game.hooks.push(update);
  return { reset };
}
