import { describe, test, expect } from 'vitest';
import * as THREE from 'three';
import { attachCombat } from '../src/systems/combat.js';
import { ZONE1 } from '../src/world/zone1.js';
import { createZoneState } from '../src/world/zoneState.js';
import { createInitialProgress, deriveStats } from '../src/state/progress.js';

function fakeGame() {
  const scene = new THREE.Scene();
  const progress = createInitialProgress();
  const events = [];
  const game = {
    scene,
    zone: ZONE1,
    blocks: { add: () => ({}), remove() {}, set() {}, flush() {} },
    rudolph: { group: { position: new THREE.Vector3() }, face() {}, nod() {}, launchPoint: () => ({ x: 0, y: 1, z: 0 }) },
    input: { isFiring: () => false, aimPoint: () => null },
    hooks: [],
    time: 0,
    progress,
    stats: deriveStats(progress),
    state: createZoneState(ZONE1),
    machineParts: new Map(),
    setProgress(p) { game.progress = p; },
    onProgress() {},
    onModeEvent(e) { events.push(e); },
  };
  const effects = { explode() {}, shake() {}, pickups() {}, update() {} };
  const hud = { toast() {} };
  const combat = attachCombat(game, effects, hud);
  combat.reset();
  return { game, events, scene };
}

const pointLights = (scene) => {
  let n = 0;
  scene.traverse((o) => { if (o.isPointLight) n++; });
  return n;
};

describe('core destruction', () => {
  test('keeps the same number of point lights (no shader recompile hitch at the climax)', () => {
    const { game, events, scene } = fakeGame();
    for (const m of ZONE1.machines) game.burstMachine(m.id, { reward: false });
    expect(game.state.coreOpen).toBe(true);
    const before = pointLights(scene);
    expect(game.burstMachine('core', { reward: false })).toBe(true);
    expect(events).toContain('coreDestroyed');
    expect(pointLights(scene)).toBe(before);
  });

  test('reset after an ending does not add duplicate lights', () => {
    const { game, scene } = fakeGame();
    const before = pointLights(scene);
    game.resetCombat();
    game.resetCombat();
    expect(pointLights(scene)).toBe(before);
  });
});
