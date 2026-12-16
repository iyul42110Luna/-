import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { createRevolt } from '../src/systems/revolt.js';
import { attachArsenal } from '../src/systems/arsenal.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState, machineBlocks, resolveMove } from '../src/world/zoneState.js';
import { createMachineModels } from '../src/render/machineModels.js';
import { createInitialProgress, deriveStats } from '../src/state/progress.js';

function fakeGame(unlocked = 1) {
  const scene = new THREE.Scene();
  const progress = createInitialProgress();
  const events = [];
  const toasts = [];
  const saves = [];
  const game = {
    scene,
    factory: FACTORY,
    blocks: { add: () => ({}), remove() {}, set() {}, flush() {} },
    rudolph: { group: { position: new THREE.Vector3() }, face() {}, nod() {}, launchPoint: () => ({ x: 0, y: 1, z: 0 }) },
    input: { isFiring: () => game.firing === true, aimPoint: () => game.aim ?? null },
    hooks: [],
    time: 0,
    progress,
    stats: deriveStats(progress),
    state: createWorldState(FACTORY, unlocked),
    machineParts: new Map(),
    gateParts: new Map(),
    setProgress(p) { game.progress = p; },
    onProgress(p, reason) { saves.push(reason); },
    onModeEvent(e) { events.push(e); },
  };
  const fx = [];
  const effects = { explode() { fx.push('explode'); }, shake() { fx.push('shake'); }, pickups() { fx.push('pickups'); }, update() {} };
  const hud = { toast(t) { toasts.push(t); } };
  attachCombat(game, effects, hud);
  attachArsenal(game, effects, hud);
  game.resetCombat();
  return { game, events, toasts, saves, scene, fx };
}

test('one hit dents only its target, sheds chips and settles without healing', () => {
  const { game, scene } = fakeGame();
  const def = FACTORY.zones[0].objects.find(d => d.model === 'wrapPress');
  const twin = { ...def, id: 'twin', x: def.x + 5 };
  const models = createMachineModels(scene, [def, twin]);
  models.show(def);
  models.show(twin);
  game.damageMachineModel = models.hit;
  const wear = models.meshes[0].geometry.attributes.damageState;
  const touched = new Set();
  game.hitMachine(def.id, touched);
  const first = game.debris.items.length;
  expect(first).toBeGreaterThan(0);
  game.hitMachine(def.id, touched);
  expect(game.debris.items.length).toBe(first);
  models.updateArms(.03);
  expect(wear.getX(0)).toBeGreaterThan(0);
  expect(wear.getX(0)).toBeLessThan(1/3);
  models.updateArms(.035);
  expect(wear.getX(0)).toBeCloseTo(1/3);
  expect(wear.getY(0)).toBe(1);
  expect(wear.getX(1)).toBe(0);
  models.updateArms(.5);
  expect(wear.getY(0)).toBe(0);
  expect(wear.getX(0)).toBeCloseTo(1/3);
  game.hitMachine(def.id);
  expect(game.debris.items.length).toBeGreaterThan(first*2);
  models.updateArms(.1);
  expect(wear.getX(0)).toBeCloseTo(2/3);
  models.hide(def.id);
  models.show(def, 2, 4);
  expect(wear.getX(0)).toBeCloseTo(2/3);
  expect(wear.getY(0)).toBe(0);
  models.show(def);
  expect(wear.getX(0)).toBe(0);
});

test('only rewarded live breaks earn combo gears and trigger sounds', () => {
  const { game } = fakeGame();
  game.controlsEnabled = true;
  game.revolt = createRevolt();
  const hits = [];
  game.onImpact = n => hits.push(n);
  const [a, b, c, d] = FACTORY.zones[0].objects;
  game.burstMachine(a.id, { reward: false });
  for (const def of [b, b, c]) game.burstMachine(def.id);
  const before = game.progress.gears;
  game.burstMachine(d.id);
  expect(game.progress.gears - before).toBe(Math.round(hits[2] * 1.2));
  expect(hits).toHaveLength(3);
  expect(game.revolt.count).toBe(3);
});

test('assembly arms move, break independently, open a path and count toward the shutter', () => {
  const arms = FACTORY.zones[1].objects.filter(o => o.kind === 'robotArm');
  expect(arms).toHaveLength(3);
  const [arm] = arms;
  const { x, z, id } = arm;
  expect(fakeGame(1).game.blastAt(x, z, 0.9)).toBe(0);
  const { game } = fakeGame(2);
  const models = createMachineModels(game.scene, arms);
  arms.forEach(models.show);
  game.hideMachineModel = models.hide;
  game.machineParts.set(id, machineBlocks(arm));
  const matrix = (mesh, index = 0) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(index, m);
    return m;
  };
  const wrist = models.meshes.find(m => m.userData.joint === 'wrist');
  const before = matrix(wrist);
  models.updateArms(0.2);
  expect(matrix(wrist).equals(before)).toBe(false);
  const cross = () => resolveMove(game.state, { x: x - 2.2, z }, { x: x + 2.2, z }).x;
  expect(cross()).toBeLessThan(x);
  for (const o of FACTORY.zones[1].objects) if (o.id !== id) game.burstMachine(o.id, { reward: false, fx: false });
  expect(game.state.unlocked).toBe(2);
  const gears = game.progress.gears;
  for (let i = 0; i < 3; i++) {
    expect(game.blastAt(x, z, 0.9)).toBe(0);
    expect(game.state.unlocked).toBe(2);
    expect(cross()).toBeLessThan(x);
  }
  expect(game.blastAt(x, z, 0.9)).toBe(1);
  expect(game.progress.gears).toBeGreaterThan(gears);
  expect(game.debris.items.length).toBeGreaterThan(0);
  expect(cross()).toBeGreaterThan(x);
  expect(game.state.unlocked).toBe(3);
  models.updateArms(0.4);
  for (const mesh of models.meshes) expect(matrix(mesh).determinant()).toBe(0);
  expect(createWorldState(FACTORY, 3).machines.get(id).alive).toBe(false);
  models.show(arm);
  expect(matrix(wrist).determinant()).toBeGreaterThan(0);
});

/** Burst objects of zone i (in order) until its gate/core event fires. */
function wreckZone(game, i) {
  for (const o of FACTORY.zones[i].objects) {
    game.burstMachine(o.id, { reward: false });
    if (game.state.unlocked > i + 1 || game.state.coreOpen) return;
  }
}

const pointLights = (scene) => {
  let n = 0;
  scene.traverse((o) => { if (o.isPointLight) n++; });
  return n;
};

describe('zone gates', () => {
  test('the packing line gate opens and saves only after the last structure breaks', () => {
    const { game, toasts, saves } = fakeGame();
    expect(game.burstMachine(FACTORY.zones[1].objects[0].id, { reward: false })).toBe(false);
    const objects = FACTORY.zones[0].objects;
    for (const o of objects.slice(0, -1)) game.burstMachine(o.id, { reward: false });
    expect(game.state.unlocked).toBe(1);
    expect(game.progress.stars).toBe(0);
    game.burstMachine(objects.at(-1).id, { reward: false });
    expect(game.state.unlocked).toBe(2);
    expect(toasts).toContain('장난감 조립실 문이 열렸다!');
    expect(game.progress.zoneReached).toBe(2);
    expect(saves).toContain('unlock');
    expect(game.burstMachine(FACTORY.zones[1].objects[0].id, { reward: false })).toBe(true);
  });

  test('each stage clear (gate opening) gives one star and reports the gate', () => {
    const { game } = fakeGame();
    const opened = [];
    game.onGate = (i) => opened.push(i);
    expect(game.progress.stars).toBe(0);
    wreckZone(game, 0);
    expect(game.progress.stars).toBe(1);
    expect(opened).toEqual([0]);
    wreckZone(game, 1);
    expect(game.progress.stars).toBe(2);
    expect(opened).toEqual([0, 1]);
  });

  test('wrecking machines gives gears but no stars', () => {
    const { game } = fakeGame();
    game.burstMachine(FACTORY.zones[0].objects[0].id);
    expect(game.progress.gears).toBeGreaterThan(0);
    expect(game.progress.stars).toBe(0);
  });

  test('all six zones, then the core, ends the game', () => {
    const { game, events, toasts } = fakeGame();
    for (const { index } of FACTORY.zones) wreckZone(game, index);
    expect(game.state.coreOpen).toBe(true);
    expect(toasts).toContain('메인 코어가 열렸다! 체력을 모두 깎아 파괴하세요.');
    for (let i = 0; i < 7; i++) expect(game.hitMachine('core')).toBe(false);
    expect(game.hitMachine('core')).toBe(true);
    expect(events).toContain('coreDestroyed');
  });
});

describe('models and debris', () => {
  test.each([
    ['packing', 'ribbon', 10], ['toys', 'wood', 23], ['hangar', 'bolt', 32],
    ['freezer', 'ice', 15], ['dispatch', 'plank', 27], ['control', 'sheet', 24],
  ])('%s breaks into its own pieces with its own weight', (key, shape, gravity) => {
    const zone = FACTORY.zones.find((z) => z.key === key);
    const { game } = fakeGame(zone.index + 1);
    const def = zone.objects[0];
    const parts = machineBlocks(def);
    const added = [];
    game.machineParts.set(def.id, parts);
    game.blocks.add = (piece) => { added.push(piece); return {}; };

    expect(game.burstMachine(def.id)).toBe(true);
    expect(added).toHaveLength(parts.length);
    expect(added[0].shape).toBe(shape);
    expect(game.debris.items[0].motion.gravity).toBe(gravity);
    expect(game.state.zoneDestroyed[zone.index]).toBe(parts.length);
  });

  test('a burst hides the object model and throws debris from its voxel cells (only then are pieces drawn)', () => {
    const { game } = fakeGame();
    const hidden = [];
    const added = [];
    game.hideMachineModel = (id) => hidden.push(id);
    game.blocks.add = (b) => { added.push(b); return { g: 0, i: added.length - 1 }; };
    const def = FACTORY.zones[0].objects[0];
    game.machineParts.set(def.id, [{ x: def.x, y: 0.25, z: def.z, color: 0xff0000, glow: false, handle: null },
      { x: def.x + 0.5, y: 0.25, z: def.z, color: 0x00ff00, glow: false, handle: null }]);
    expect(game.burstMachine(def.id, { reward: false })).toBe(true);
    expect(hidden).toEqual([def.id]);
    expect(added).toHaveLength(2);
    expect(game.debris.items.map((p) => p.handle)).toEqual([{ g: 0, i: 0 }, { g: 0, i: 1 }]);
  });

  test('an opening gate hides its shutter model and bursts into pieces', () => {
    const { game } = fakeGame();
    const hiddenGates = [];
    game.hideGateModel = (i) => hiddenGates.push(i);
    let n = 0;
    game.blocks.add = () => ({ g: 0, i: n++ });
    game.gateParts.set(0, [{ x: 20, y: 0.25, z: 0, color: 0xd32f2f, handle: null }]);
    wreckZone(game, 0);
    expect(hiddenGates).toEqual([0]);
    expect(game.debris.items.some((p) => p.x !== undefined && p.handle)).toBe(true);
  });
});

describe('quiet bursts and locked-zone feedback', () => {
  test('burstMachine with fx:false makes no flash, shake or pickups', () => {
    const { game, fx } = fakeGame();
    expect(game.burstMachine(FACTORY.zones[0].objects[0].id, { reward: false, fx: false })).toBe(true);
    expect(fx).toEqual([]);
  });

  test('a bomb landing on a locked zone says why nothing broke', () => {
    const { game, toasts } = fakeGame();
    const target = FACTORY.zones[1].objects[0];
    game.firing = true;
    game.aim = { x: target.x, z: target.z };
    for (let i = 0; i < 60; i++) { game.time += 1 / 60; for (const h of game.hooks) h(1 / 60); }
    expect(toasts).toContain('셔터가 열려야 부술 수 있다!');
    expect(game.state.machines.get(target.id).alive).toBe(true);
  });
});

describe('core light', () => {
  test('keeps the same number of point lights (no shader recompile hitch at the climax)', () => {
    const { game, scene } = fakeGame(6);
    wreckZone(game, 5);
    const before = pointLights(scene);
    game.burstMachine('core', { reward: false });
    expect(pointLights(scene)).toBe(before);
  });

  test('reset does not add duplicate lights', () => {
    const { game, scene } = fakeGame();
    const before = pointLights(scene);
    game.resetCombat();
    game.resetCombat();
    expect(pointLights(scene)).toBe(before);
  });
});
