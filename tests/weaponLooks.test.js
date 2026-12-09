import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { attachArsenal } from '../src/systems/arsenal.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState } from '../src/world/zoneState.js';
import { createInitialProgress, deriveStats } from '../src/state/progress.js';
import { UPGRADES } from '../src/config.js';
import { LOOKS } from '../src/weapons/looks.js';

/** Real combat + arsenal on a fake game. `maxed`: weapons whose upgrades are all at max level. */
function armed(maxed = []) {
  const scene = new THREE.Scene();
  const base = createInitialProgress();
  const upgrades = { ...base.upgrades };
  for (const [id, d] of Object.entries(UPGRADES)) if (maxed.includes(d.weapon)) upgrades[id] = d.maxLevel;
  const progress = { ...base, upgrades, unlocked: { laser: true, cane: true, ornament: true } };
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
  };
  const effects = { explode() {}, shake() {}, pickups() {}, update() {} };
  const hud = { toast() {} };
  attachCombat(game, effects, hud);
  attachArsenal(game, effects, hud);
  game.resetCombat();
  return game;
}

/** Top-level objects the call adds to the scene. */
function addedRoots(scene, fn) {
  const before = new Set(scene.children);
  fn();
  return scene.children.filter((o) => !before.has(o));
}
const meshesOf = (roots) => {
  const out = [];
  for (const r of roots) r.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
};
const fire = (game, weapon, aim = { x: -8, z: -1 }) => {
  game.selectWeapon(weapon);
  return addedRoots(game.scene, () => game.fireWeapon(aim));
};

describe('weapons look stronger when enhanced', () => {
  test('gift bomb grows and turns gold at max', () => {
    const [plain] = fire(armed(), 'bomb');
    const [maxed] = fire(armed(['bomb']), 'bomb');
    expect(plain.scale.x).toBeCloseTo(LOOKS.bomb[0].scale);
    expect(maxed.scale.x).toBeCloseTo(LOOKS.bomb[3].scale);
    const colors = meshesOf([maxed]).map((m) => m.material.color.getHex());
    expect(colors).toContain(LOOKS.bomb[3].box);
  });

  test('laser beam gets thicker and brighter, still one shared material', () => {
    const g0 = armed();
    const [b0] = fire(g0, 'laser');
    const g3 = armed(['laser']);
    const [b3] = fire(g3, 'laser');
    expect(b3.scale.y).toBeGreaterThan(b0.scale.y * 2);
    expect(b3.material.color.getHex()).toBe(LOOKS.laser[3].color);
    for (let i = 0; i < 80; i++) { g3.time += 1 / 60; for (const h of g3.hooks) h(1 / 60, g3.time); }
    const [again] = fire(g3, 'laser');
    expect(again.material).toBe(b3.material);
  });

  test('cane grows and gets a gold tip from tier 2', () => {
    const [c0] = fire(armed(), 'cane');
    const [c3] = fire(armed(['cane']), 'cane');
    expect(c0.scale.x).toBeCloseTo(1);
    expect(c3.scale.x).toBeCloseTo(LOOKS.cane[3].scale);
    expect(meshesOf([c3]).some((m) => m.material.color.getHex() === 0xffb300)).toBe(true);
    expect(meshesOf([c0]).some((m) => m.material.color.getHex() === 0xffb300)).toBe(false);
  });

  test('ornament grows and becomes a gold ball at max', () => {
    const [o3] = fire(armed(['ornament']), 'ornament');
    expect(o3.scale.x).toBeCloseTo(LOOKS.ornament[3].scale);
    expect(meshesOf([o3]).some((m) => m.material.color.getHex() === LOOKS.ornament[3].ball)).toBe(true);
  });

  test('enhanced throws still reuse shared geometry and materials', () => {
    const game = armed(['bomb', 'cane', 'ornament']);
    const step = (sec) => { for (let i = 0; i < sec * 60; i++) { game.time += 1 / 60; for (const h of game.hooks) h(1 / 60, game.time); } };
    const volley = () => {
      const roots = [];
      for (const w of ['bomb', 'cane', 'ornament']) roots.push(...fire(game, w));
      step(2.5);
      return meshesOf(roots);
    };
    const first = volley();
    const second = volley();
    const geos = new Set(first.map((m) => m.geometry));
    const mats = new Set(first.map((m) => m.material));
    expect(second.length).toBe(first.length);
    for (const m of second) {
      expect(geos.has(m.geometry)).toBe(true);
      expect(mats.has(m.material)).toBe(true);
    }
  });
});
