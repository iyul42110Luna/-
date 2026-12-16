import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { attachArsenal } from '../src/systems/arsenal.js';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState } from '../src/world/zoneState.js';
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
    expect(toasts).toContain('메인 코어가 열렸다! 한 방이면 끝이다.');
    expect(game.burstMachine('core', { reward: false })).toBe(true);
    expect(events).toContain('coreDestroyed');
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
