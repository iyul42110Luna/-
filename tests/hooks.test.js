import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { attachArsenal } from '../src/systems/arsenal.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState } from '../src/world/zoneState.js';
import { createInitialProgress, deriveStats } from '../src/state/progress.js';
import { createAlarm } from '../src/render/alarm.js';

function rig(unlocked = {}) {
  const scene = new THREE.Scene();
  const base = createInitialProgress();
  const progress = { ...base, unlocked: { ...base.unlocked, ...unlocked } };
  const log = { bursts: 0, gates: [], shots: [] };
  const game = {
    scene,
    factory: FACTORY,
    blocks: { add: () => ({}), remove() {}, set() {}, flush() {} },
    rudolph: { group: { position: new THREE.Vector3() }, face() {}, nod() {}, launchPoint: () => ({ x: 0, y: 1.9, z: 0 }) },
    input: { isFiring: () => false, aimPoint: () => null, takePressed: () => false },
    hooks: [],
    time: 0,
    progress,
    stats: deriveStats(progress),
    state: createWorldState(FACTORY, 1),
    machineParts: new Map(),
    gateParts: new Map(),
    setProgress(p) { game.progress = p; game.stats = deriveStats(p); },
    onProgress() {},
    onModeEvent() {},
    onBurst() { log.bursts++; },
    onGate(i) { log.gates.push(i); },
    onShot(s) { log.shots.push(s); },
  };
  const effects = { explode() {}, shake() {}, pickups() {}, update() {} };
  const hud = { toast() {} };
  attachCombat(game, effects, hud);
  attachArsenal(game, effects, hud);
  game.resetCombat();
  return { game, log };
}

function step(game, sec) {
  for (let i = 0; i < Math.round(sec * 60); i++) {
    game.time += 1 / 60;
    for (const h of game.hooks) h(1 / 60, game.time);
  }
}

describe('combat hooks', () => {
  test('blastAt returns how many things burst', () => {
    const { game } = rig();
    expect(game.blastAt(-8, -1, 1.2)).toBe(0);
    expect(game.blastAt(-8, -1, 1.2)).toBe(0);
    expect(game.state.machines.get('packing-8').hp).toBe(1);
    expect(game.blastAt(-8, -1, 1.2)).toBeGreaterThanOrEqual(1);
    expect(game.blastAt(-19.5, 11.5, 0.3)).toBe(0);
  });

  test('onBurst fires once per destroyed object, onGate when a shutter opens', () => {
    const { game, log } = rig();
    let n = 0;
    for (const o of FACTORY.zones[0].objects) {
      if (game.burstMachine(o.id, { reward: false })) n++;
      if (game.state.unlocked > 1) break;
    }
    expect(log.bursts).toBe(n);
    expect(log.gates).toEqual([0]);
  });
});

describe('per-shot kill counts', () => {
  // These tests exercise the final hit and achievement accounting on damaged targets.
  function finalHitRig(unlocked) {
    const setup = rig(unlocked);
    for (const m of setup.game.state.machines.values()) if (m.def.zone === 0) m.hp = 1;
    return setup;
  }
  test('one laser shot reports its kills', () => {
    const { game, log } = finalHitRig({ laser: true });
    expect(game.weaponId).toBe('laser');
    game.rudolph.group.position.set(-20, 0, -6);
    game.fireWeapon({ x: 0, z: -6 });
    expect(log.shots).toEqual([{ weapon: 'laser', kills: 3 }]);
  });

  test('a bomb reports when it lands', () => {
    const { game, log } = finalHitRig();
    game.fireWeapon({ x: -8, z: -1 });
    expect(log.shots).toEqual([]);
    step(game, 0.75);
    expect(log.shots).toHaveLength(1);
    expect(log.shots[0].weapon).toBe('bomb');
    expect(log.shots[0].kills).toBeGreaterThanOrEqual(1);
  });

  test('a cane reports once, when it comes back', () => {
    const { game, log } = finalHitRig({ laser: true, cane: true });
    game.rudolph.group.position.set(-20, 0, -6);
    game.fireWeapon({ x: 0, z: -6 });
    step(game, 0.7);
    expect(log.shots).toEqual([]);
    step(game, 0.8);
    expect(log.shots).toHaveLength(1);
    expect(log.shots[0]).toMatchObject({ weapon: 'cane' });
    expect(log.shots[0].kills).toBeGreaterThanOrEqual(1);
  });

  test('an ornament reports once, after its last shard lands, counting shard kills', () => {
    const { game, log } = finalHitRig({ laser: true, cane: true, ornament: true });
    game.fireWeapon({ x: -8, z: -1 });
    step(game, 0.85);
    expect(log.shots).toEqual([]);
    step(game, 0.6);
    expect(log.shots).toHaveLength(1);
    expect(log.shots[0].weapon).toBe('ornament');
    expect(log.shots[0].kills).toBeGreaterThanOrEqual(2);
  });
});

describe('factory alarm', () => {
  const bulbAt = (x) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    m.position.set(x, 8, -11.9);
    return m;
  };

  test('bulbs in the zone go out with destruction; beacons spin past half', () => {
    const scene = new THREE.Scene();
    const bulbs = Array.from({ length: 10 }, (_, i) => bulbAt(-15 + i));
    const other = bulbAt(30); // zone 1
    const original = bulbs.map((b) => b.material);
    const alarm = createAlarm(scene, FACTORY, [...bulbs, other]);
    const otherMat = other.material;
    alarm.update(0.1, 0, 0.75);
    expect(bulbs.filter((b, i) => b.material === original[i])).toHaveLength(3);
    expect(other.material).toBe(otherMat);
    expect(alarm.zones[0].beams.every((b) => b.visible)).toBe(true);
    expect(alarm.zones[1].beams.every((b) => !b.visible)).toBe(true);
    alarm.update(0.1, 0, 0.3);
    expect(alarm.zones[0].beams.every((b) => !b.visible)).toBe(true);
    expect(bulbs.filter((b, i) => b.material === original[i])).toHaveLength(7);
  });

  test('moving to another zone relights the old one', () => {
    const scene = new THREE.Scene();
    const bulbs = Array.from({ length: 4 }, (_, i) => bulbAt(-15 + i));
    const original = bulbs.map((b) => b.material);
    const alarm = createAlarm(scene, FACTORY, bulbs);
    alarm.update(0.1, 0, 1);
    alarm.update(0.1, 1, 0);
    expect(bulbs.every((b, i) => b.material === original[i])).toBe(true);
  });
});

describe('effect quality', () => {
  test('screen shake can be switched off', async () => {
    const { createEffects } = await import('../src/render/effects.js');
    const game = { shakeOffset: new THREE.Vector3(), rudolph: { group: { position: new THREE.Vector3() } } };
    const fx = createEffects(new THREE.Scene(), game);
    fx.shake(0.5);
    fx.update(0.016);
    expect(game.shakeOffset.length()).toBeGreaterThan(0);
    fx.setQuality({ shake: false });
    expect(game.shakeOffset.length()).toBe(0);
    fx.shake(0.5);
    fx.update(0.016);
    expect(game.shakeOffset.length()).toBe(0);
  });
});
