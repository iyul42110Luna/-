import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { attachArsenal } from '../src/systems/arsenal.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState, resolveMove, zoneRatio } from '../src/world/zoneState.js';
import { createInitialProgress, deriveStats, unlockWeapon } from '../src/state/progress.js';
import { UPGRADES } from '../src/config.js';
import { createAimIndicator } from '../src/render/aim.js';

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
  test('laser damages each machine on its line once and stops at its range', () => {
    const { game } = armed({ stars: 5 });
    game.setProgress(unlockWeapon(game.progress, 'laser'));
    expect(game.selectWeapon('laser')).toBe(true);
    game.rudolph.group.position.set(-20, 0, -6);
    expect(game.fireWeapon({ x: 0, z: -6 })).toBe(true); // length 12 -> reaches x = -8
    for (const id of ['packing-1', 'packing-3', 'packing-7', 'packing-11']) {
      const m = game.state.machines.get(id);
      expect(m.maxHp - m.hp).toBe(id === 'packing-11' ? 0 : 1);
    }
  });

  test('a weapon not reached yet cannot be selected', () => {
    const { game } = armed();
    expect(game.selectWeapon('cane')).toBe(false);
    expect(game.weaponId).toBe('bomb');
  });

  test('number keys no longer switch weapons (one weapon that evolves)', () => {
    const { game, press } = armed({ unlockAll: true });
    expect(game.weaponId).toBe('ornament');
    for (const k of ['Digit1', 'Digit2', 'Digit3']) { press(k); step(game, 1 / 60); }
    expect(game.weaponId).toBe('ornament');
  });

  test('cooldown is per weapon', () => {
    const { game } = armed({ unlockAll: true });
    game.selectWeapon('bomb');
    expect(game.fireWeapon({ x: -8, z: -1 })).toBe(true);
    expect(game.fireWeapon({ x: -8, z: -1 })).toBe(false);
    game.selectWeapon('laser');
    expect(game.fireWeapon({ x: -8, z: -1 })).toBe(true);
  });

  test('a bomb already in the air still lands after the weapon evolves', () => {
    const { game } = armed();
    game.fireWeapon({ x: -8, z: -1 }); // packing-8
    game.setProgress({ ...game.progress, unlocked: { ...game.progress.unlocked, laser: true } });
    expect(game.weaponId).toBe('laser');
    step(game, 0.75);
    expect(game.state.machines.get('packing-8').hp).toBe(2);
  });

  test('two starting bombs clear a walkable conveyor section', () => {
    const { game } = armed();
    const belt = FACTORY.zones[0].objects.find((o) => o.kind === 'conveyor');
    const from = { x: belt.x, z: -8 };
    const to = { x: belt.x, z: belt.z };
    expect(resolveMove(game.state, from, to)).toEqual(to);
    expect(game.fireWeapon(to)).toBe(true);
    step(game, 0.75);
    expect(game.state.machines.get(belt.id).hp).toBe(1);
    expect(zoneRatio(game.state, 0)).toBe(0);
    step(game, 0.65);
    expect(game.fireWeapon(to)).toBe(true);
    step(game, 0.75);
    expect(alive(game, belt.id)).toBe(false);
    expect(alive(game, 'packing-conveyor-2')).toBe(true);
    expect(zoneRatio(game.state, 0)).toBeGreaterThan(0);
    expect(resolveMove(game.state, from, to)).toEqual(to);
  });

  test('continuing a save starts with the furthest weapon reached', () => {
    const { game } = armed();
    game.setProgress({ ...game.progress, unlocked: { laser: true, cane: true, ornament: false } });
    game.resetCombat();
    expect(game.weaponId).toBe('cane');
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
  test('a cane hits once even when it spends several frames passing a target', () => {
    const { game } = armed({ unlockAll: true });
    expect(game.selectWeapon('cane')).toBe(true);
    game.rudolph.group.position.set(-20, 0, -6);
    game.fireWeapon({ x: 0, z: -6 });
    step(game, 1.5);
    expect(game.state.machines.get('packing-1').hp).toBe(3);
    expect(alive(game, 'packing-24')).toBe(true); // far corner (12, 9)
  });

  test('ornament damages its target, then shards damage neighbours', () => {
    const { game } = armed({ unlockAll: true });
    game.selectWeapon('ornament');
    game.fireWeapon({ x: -8, z: -1 }); // packing-8
    step(game, 0.85);
    expect(game.state.machines.get('packing-8').hp).toBe(2);
    expect(game.state.machines.get('packing-12').hp).toBe(4);
    step(game, 0.6);
    expect(game.state.machines.get('packing-12').hp).toBe(3);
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

describe('map boundaries', () => {
  test.each(['bomb', 'laser', 'cane', 'ornament'])('%s stays inside the factory at both corners when fully upgraded', (weapon) => {
    const { minX, maxX, minZ, maxZ } = FACTORY.bounds;
    const corners = [[minX, minZ, -1], [maxX, maxZ, 1]];
    for (const [x, z, outward] of corners) {
      const { game, scene } = armed({ unlockAll: true });
      const upgrades = { ...game.progress.upgrades };
      for (const [id, def] of Object.entries(UPGRADES)) {
        if (def.weapon === weapon) upgrades[id] = def.maxLevel;
      }
      game.setProgress({ ...game.progress, upgrades });
      game.selectWeapon(weapon);
      game.rudolph.group.position.set(x - outward * 0.6, 0, z - outward * 0.6);
      game.rudolph.launchPoint = () => ({ x: x + outward * 0.3, y: 1.9, z: z + outward * 0.3 });
      const impacts = [];
      game.blastAt = (x, z) => { impacts.push({ x, z }); return 0; };
      const shots = [];
      game.onShot = (shot) => shots.push(shot);
      const existing = new Set(scene.children);
      const box = new THREE.Box3();
      const expectInside = () => {
        for (const mesh of scene.children) {
          if (existing.has(mesh)) continue;
          box.setFromObject(mesh, true);
          expect(box.min.x).toBeGreaterThanOrEqual(minX - 1e-6);
          expect(box.max.x).toBeLessThanOrEqual(maxX + 1e-6);
          expect(box.min.z).toBeGreaterThanOrEqual(minZ - 1e-6);
          expect(box.max.z).toBeLessThanOrEqual(maxZ + 1e-6);
        }
      };

      expect(game.fireWeapon({ x: x + outward * 20, z: z + outward * 15 })).toBe(true);
      expect(scene.children.some((mesh) => !existing.has(mesh))).toBe(true);
      expectInside();
      for (let i = 0; i < 100; i++) {
        step(game, 1 / 60);
        expectInside();
      }
      const count = weapon === 'bomb' ? game.stats.bombCount : weapon === 'ornament' ? 1 + game.stats.ornShards : 0;
      expect(impacts).toHaveLength(count);
      for (const p of impacts) {
        expect(p.x).toBeGreaterThanOrEqual(minX);
        expect(p.x).toBeLessThanOrEqual(maxX);
        expect(p.z).toBeGreaterThanOrEqual(minZ);
        expect(p.z).toBeLessThanOrEqual(maxZ);
      }
      expect(shots.length).toBeGreaterThan(0);
      expect(scene.children.every((mesh) => existing.has(mesh))).toBe(true);
    }
  });

  test.each(['bomb', 'ornament'])('%s aiming ring marks the actual landing point for an aim outside the map', (weapon) => {
    const { game, scene } = armed({ unlockAll: true });
    game.selectWeapon(weapon);
    const updateAim = createAimIndicator(scene, FACTORY.bounds);
    const aim = { x: -200, z: 0 };
    updateAim(aim, game);
    const ring = scene.children.find((mesh) => mesh.geometry?.type === 'RingGeometry' && mesh.visible);
    const impacts = [];
    game.blastAt = (x, z) => { impacts.push({ x, z }); return 0; };
    game.fireWeapon(aim);
    step(game, 1.5);
    expect(impacts[0]).toEqual({ x: ring.position.x, z: ring.position.z });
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
