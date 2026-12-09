import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { attachArsenal } from '../src/systems/arsenal.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState } from '../src/world/zoneState.js';
import { createInitialProgress, deriveStats, unlockWeapon } from '../src/state/progress.js';

/** Fake game with real combat + arsenal. opts: {stars, unlockAll, zones} */
function armed({ stars = 0, unlockAll = false, zones = 1 } = {}) {
  const scene = new THREE.Scene();
  let progress = { ...createInitialProgress(), stars };
  if (unlockAll) progress = { ...progress, unlocked: { laser: true, cane: true, ornament: true } };
  const toasts = [];
  const pressed = new Set();
  const game = {
    scene,
    factory: FACTORY,
    blocks: { add: () => ({}), remove() {}, set() {}, flush() {} },
    rudolph: { group: { position: new THREE.Vector3() }, face() {}, nod() {}, launchPoint: () => ({ x: 0, y: 1.9, z: 0 }) },
    input: {
      isFiring: () => false,
      aimPoint: () => null,
      takePressed(code) { const had = pressed.has(code); pressed.delete(code); return had; },
    },
    hooks: [],
    time: 0,
    progress,
    stats: deriveStats(progress),
    state: createWorldState(FACTORY, zones),
    machineParts: new Map(),
    gateParts: new Map(),
    setProgress(p) { game.progress = p; game.stats = deriveStats(p); },
    onProgress() {},
    onModeEvent() {},
  };
  const effects = { explode() {}, shake() {}, pickups() {}, update() {} };
  const hud = { toast(t) { toasts.push(t); } };
  attachCombat(game, effects, hud);
  attachArsenal(game, effects, hud);
  game.resetCombat();
  return { game, toasts, scene, press: (code) => pressed.add(code) };
}

/** Run every frame hook for `sec` seconds at 60 steps/s. */
function step(game, sec) {
  for (let i = 0; i < Math.round(sec * 60); i++) {
    game.time += 1 / 60;
    for (const h of game.hooks) h(1 / 60, game.time);
  }
}

const alive = (game, id) => game.state.machines.get(id).alive;

describe('arsenal: switching and the laser', () => {
  test('laser bursts every machine along its line up to its length', () => {
    const { game } = armed({ stars: 5 });
    game.setProgress(unlockWeapon(game.progress, 'laser'));
    expect(game.selectWeapon('laser')).toBe(true);
    game.rudolph.group.position.set(-20, 0, -6);
    expect(game.fireWeapon({ x: 0, z: -6 })).toBe(true); // length 12 -> reaches x = -8
    expect([alive(game, 'packing-1'), alive(game, 'packing-3'), alive(game, 'packing-7')]).toEqual([false, false, false]);
    expect(alive(game, 'packing-11')).toBe(true);
  });

  test('locked weapon cannot be selected and the player is told why', () => {
    const { game, toasts } = armed();
    expect(game.selectWeapon('cane')).toBe(false);
    expect(game.weaponId).toBe('bomb');
    expect(toasts.at(-1)).toContain('별 10개');
  });

  test('number keys switch weapons only while playing', () => {
    const { game, press } = armed({ unlockAll: true });
    game.firingEnabled = false;
    press('Digit2');
    step(game, 1 / 60);
    expect(game.weaponId).toBe('bomb');
    game.firingEnabled = true;
    press('Digit2');
    step(game, 1 / 60);
    expect(game.weaponId).toBe('laser');
  });

  test('cooldown is per weapon', () => {
    const { game } = armed({ unlockAll: true });
    expect(game.fireWeapon({ x: -8, z: -1 })).toBe(true);
    expect(game.fireWeapon({ x: -8, z: -1 })).toBe(false);
    game.selectWeapon('laser');
    expect(game.fireWeapon({ x: -8, z: -1 })).toBe(true);
  });

  test('a bomb already in the air still lands after switching weapons', () => {
    const { game } = armed({ unlockAll: true });
    game.fireWeapon({ x: -8, z: -1 }); // packing-8
    game.selectWeapon('laser');
    step(game, 0.75);
    expect(alive(game, 'packing-8')).toBe(false);
  });

  test('a new game with weapons locked again falls back to the gift bomb', () => {
    const { game } = armed({ unlockAll: true });
    game.selectWeapon('ornament');
    game.setProgress(createInitialProgress());
    game.resetCombat();
    expect(game.weaponId).toBe('bomb');
  });
});

describe('arsenal: cane and ornament', () => {
  test('cane flies out and back, bursting machines it passes', () => {
    const { game } = armed({ unlockAll: true });
    expect(game.selectWeapon('cane')).toBe(true);
    game.rudolph.group.position.set(-20, 0, -6);
    game.fireWeapon({ x: 0, z: -6 });
    step(game, 1.5);
    expect(alive(game, 'packing-1')).toBe(false); // on the outbound path
    expect(alive(game, 'packing-24')).toBe(true); // far corner (12, 9)
  });

  test('ornament bursts its target, then shards burst neighbours', () => {
    const { game } = armed({ unlockAll: true });
    game.selectWeapon('ornament');
    game.fireWeapon({ x: -8, z: -1 }); // packing-8
    step(game, 0.85);
    expect(alive(game, 'packing-8')).toBe(false);
    expect(alive(game, 'packing-12')).toBe(true); // shard not landed yet
    step(game, 0.6);
    expect(alive(game, 'packing-12')).toBe(false); // shard at angle 0 lands at (-4.5, -1)
  });

  test('closed core survives a cane pass', () => {
    const { game } = armed({ unlockAll: true, zones: 4 });
    game.selectWeapon('cane');
    game.rudolph.group.position.set(112, 0, 1); // core at (120, 1)
    game.fireWeapon({ x: 130, z: 1 });
    step(game, 1.5);
    expect(alive(game, 'core')).toBe(true);
  });

  test('reset removes canes, ornaments and shards in flight', () => {
    const { game, scene } = armed({ unlockAll: true });
    const before = scene.children.length;
    for (const w of ['cane', 'ornament']) { game.selectWeapon(w); game.fireWeapon({ x: -8, z: -1 }); }
    step(game, 0.85); // ornament landed -> shards flying
    game.resetCombat();
    expect(scene.children.length).toBe(before);
  });
});

describe('arsenal: review fixes', () => {
  /** Meshes added to the scene while `fn` runs. */
  function added(scene, fn) {
    const out = [];
    const orig = scene.add.bind(scene);
    scene.add = (...objs) => { for (const o of objs) o.traverse((m) => { if (m.isMesh) out.push(m); }); return orig(...objs); };
    fn();
    scene.add = orig;
    return out;
  }

  test('a number key pressed while not playing is dropped, not applied later', () => {
    const { game, press } = armed({ unlockAll: true });
    game.firingEnabled = false;
    press('Digit2');
    step(game, 1 / 60);
    game.firingEnabled = true;
    step(game, 1 / 60);
    expect(game.weaponId).toBe('bomb');
  });

  test('a number key pressed while paused (dt = 0) is dropped too', () => {
    const { game, press } = armed({ unlockAll: true });
    press('Digit3');
    for (const h of game.hooks) h(0, game.time);
    game.firingEnabled = false;
    step(game, 1 / 60);
    game.firingEnabled = true;
    step(game, 1 / 60);
    expect(game.weaponId).toBe('bomb');
  });

  test('laser beams reuse one material across shots', () => {
    const { game, scene } = armed({ unlockAll: true });
    game.selectWeapon('laser');
    const a = added(scene, () => game.fireWeapon({ x: 5, z: 0 }));
    step(game, 1.3);
    const b = added(scene, () => game.fireWeapon({ x: 5, z: 0 }));
    expect(a.length).toBeGreaterThan(0);
    expect(b[0].material).toBe(a[0].material);
  });

  test('canes, ornaments and shards reuse shared geometry and materials', () => {
    const { game, scene } = armed({ unlockAll: true });
    const throwBoth = () => added(scene, () => {
      for (const w of ['cane', 'ornament']) { game.selectWeapon(w); game.fireWeapon({ x: -8, z: -1 }); }
      step(game, 0.85);
    });
    const first = throwBoth();
    step(game, 2);
    const second = throwBoth();
    const geos = new Set(first.map((m) => m.geometry));
    const mats = new Set(first.map((m) => m.material));
    expect(second.length).toBe(first.length);
    for (const m of second) {
      expect(geos.has(m.geometry)).toBe(true);
      expect(mats.has(m.material)).toBe(true);
    }
  });
});
