import * as THREE from 'three';
import { createDebris, spawnBurst, stepDebris } from '../fx/debris.js';
import { CHAPTER_BURSTS } from '../fx/chapterBursts.js';
import { destroyMachine, isHittable, machinesInRadius, updateUnlocks, footprint, zoneIndexAt, zoneRatio } from '../world/zoneState.js';
import { rewardForMachine, addReward } from '../state/progress.js';

const CORE_CLOSED_HINT = '중앙 제어실의 구조물을 모두 부수면 코어 덮개가 열려요.';
const gateToast = (name) => `${name} 문이 열렸다!`;
const LOCKED_HINT = '셔터가 열려야 부술 수 있다!';
const CORE_OPEN_TOAST = '메인 코어가 열렸다! 체력을 모두 깎아 파괴하세요.';
const DEFAULT_SHAPES = ['sheet', 'shard', 'sheet', 'bolt', 'shard'];

/**
 * Machine bursts, area blasts, debris, rewards and the main core's cover. Weapons live in arsenal.js.
 * Adds game.burstMachine(id, {reward, fx}), game.blastAt(x, z, radius) and game.firingEnabled.
 */
export function attachCombat(game, effects, hud) {
  const { scene, blocks } = game;
  const debris = createDebris(2500);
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
        shell.push({ x, y, z, color: 0x81d4fa, shape: 'sheet' });
      }
      burstParts(shell, { x: p.x, y: 1, z: p.z });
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
    game.hideGateModel?.(i);
    const center = { x: (g.minX + g.maxX) / 2, y: 0.8, z: (g.minZ + g.maxZ) / 2 };
    burstParts(parts, center);
    effects.explode(center, 1.2, CHAPTER_BURSTS[game.factory.zones[i].key]);
    effects.shake(0.5);
    hud.toast(gateToast(game.factory.zones[i + 1].name), 3000);
    const reached = Math.max(game.progress.zoneReached, game.state.unlocked);
    if (reached !== game.progress.zoneReached) game.setProgress({ ...game.progress, zoneReached: reached });
    // clearing a stage is the only way to earn stars; a star evolves the weapon
    game.setProgress({ ...game.progress, stars: game.progress.stars + 1 });
    game.onProgress(game.progress, 'unlock');
    game.onGate?.(i);
  }

  function burstParts(parts, center, style) {
    const pieces = parts.map((part, i) => {
      const look = style?.pieces?.[i % style.pieces.length];
      const shape = part.shape ?? look?.shape ?? DEFAULT_SHAPES[i % DEFAULT_SHAPES.length];
      const piece = { ...part, ...look, shape, glow: look?.glow ?? (look?.color === undefined && part.glow) };
      return { ...piece, handle: blocks.add(piece) };
    });
    for (const removed of spawnBurst(debris, pieces, center, undefined, style?.motion)) blocks.remove(removed.handle);
  }

  /** fx:false bursts without flash/shake/pickups (used for off-screen wreckage in the ending). */
  function burstMachine(id, { reward = true, fx = true } = {}) {
    if (!destroyMachine(game.state, id)) return false;
    const m = game.state.machines.get(id);
    game.onBurst?.(m.def);
    const d = m.def;
    const parts = game.machineParts.get(id) || [];
    game.machineParts.delete(id);
    game.hideMachineModel?.(id);
    const center = { x: d.x, y: d.ny * 0.25, z: d.z };
    const style = CHAPTER_BURSTS[game.factory.zones[d.zone ?? 0]?.key];
    burstParts(parts, center, style);
    const size = m.blockCount / 60;
    if (fx) {
      effects.explode(center, Math.min(0.6 + size * 0.4, 1.5), style);
      effects.shake(Math.min(0.25 + size * 0.15, 0.6));
    }
    if (reward) {
      const playing = game.controlsEnabled && !game.paused && fx;
      const multiplier = playing && !d.isCore && game.revolt
        ? game.revolt.hit(d.zone, zoneRatio(game.state, d.zone)) : 1;
      const r = rewardForMachine(m.blockCount, game.stats.gearMult * multiplier);
      if (playing) game.onImpact?.(m.blockCount);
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

  // A shot can overlap a target for many frames. Only its first contact removes HP.
  // The return value remains a kill count for the achievement and combo trackers.
  function hitMachine(id, touched) {
    const m = game.state.machines.get(id);
    if (!m || !isHittable(game.state, m) || touched?.has(id)) return false;
    touched?.add(id);
    if (m.hp === 1) return burstMachine(id);
    m.hp--;
    const d = m.def;
    game.damageMachineModel?.(m);
    const wear = (m.maxHp - m.hp) / (m.maxHp - 1);
    const chips = Array.from({ length: 2 + Math.floor(5 * wear) }, (_, i) => {
      const angle = i * 2.4 + m.hp;
      return {
        x: d.x + Math.cos(angle) * d.nx * .17, z: d.z + Math.sin(angle) * d.nz * .17,
        y: d.ny * (.36 - .11 * wear), color: i % 2 ? 0xd9bc7b : d.accent ?? 0x596572,
        shape: i % 3 === 0 ? 'bolt' : 'sheet', scale: .28 + wear * .27,
      };
    });
    burstParts(chips, { x: d.x, y: d.ny * .24, z: d.z },
      { motion: { spread: .48, lift: .55, spin: 1.4 } });
    effects.explode({ x: d.x, y: d.ny * 0.42, z: d.z }, 0.22);
    game.onDamage?.(m);
    game.revolt?.keepCombo?.(d.zone);
    return false;
  }

  /**
   * Burst everything within `radius` of (x, z); returns how many burst (0 is falsy).
   * Explains a miss on a locked zone or the covered core.
   */
  function blastAt(x, z, radius, touched) {
    effects.explode({ x, y: 0.3, z }, 0.35);
    let count = 0;
    const targets = machinesInRadius(game.state, x, z, radius);
    for (const id of targets) if (hitMachine(id, touched)) count++;
    const any = targets.length > 0;
    if (!any && zoneIndexAt(game.state, x) >= game.state.unlocked && game.time - lastLockedHint > 3) {
      lastLockedHint = game.time;
      hud.toast(LOCKED_HINT);
    }
    if (!any && !game.state.coreOpen && coreCover) {
      const f2 = footprint(coreDef());
      const dx = Math.max(f2.minX - x, 0, x - f2.maxX);
      const dz = Math.max(f2.minZ - z, 0, z - f2.maxZ);
      if (Math.hypot(dx, dz) <= radius && game.time - lastClosedHint > 3) {
        lastClosedHint = game.time;
        hud.toast(CORE_CLOSED_HINT);
      }
    }
    return count;
  }

  function update(dt) {
    if (dt === 0) return;

    for (const r of stepDebris(debris, dt, game.factory.bounds, { expire: !game.keepDebris })) blocks.remove(r.handle);
    for (const p of debris.items) blocks.set(p.handle, p);

    coreLight.intensity = coreLit ? 5 + Math.sin(game.time * 5) * 2.5 : 0;
    effects.update(dt);
  }

  function reset() {
    for (const p of debris.items) blocks.remove(p.handle);
    debris.items.length = 0;
    effects.resetBursts?.();
    if (game.state.coreOpen) {
      if (coreCover) disposeCover();
      const { x, z, ny } = coreDef();
      coreLight.position.set(x, ny * 0.5 + 1.4, z);
      coreLit = true;
    } else {
      buildCoreCover();
    }
  }

  game.burstMachine = burstMachine;
  game.hitMachine = hitMachine;
  game.blastAt = blastAt;
  game.resetCombat = reset;
  game.debris = debris;
  game.hooks.push(update);
  return { reset };
}
