import * as THREE from 'three';
import { ZONE1 } from './world/zone1.js';
import { createZoneState, machineBlocks, resolveMove } from './world/zoneState.js';
import { deriveStats } from './state/progress.js';
import { clampDt } from './fx/debris.js';
import { createBlockRenderer } from './render/blockRenderer.js';
import { buildFactoryScene } from './render/factoryScene.js';
import { createRudolph } from './render/rudolph.js';
import { createInput, moveVectorFromKeys } from './systems/input.js';

// Same angle as the preview's (15, 13, 16), pulled back 1.3x so more of the factory is on screen.
const CAM_OFFSET = new THREE.Vector3(15, 13, 16).multiplyScalar(1.3);
// Keep the camera focus this far inside the zone edges so the screen isn't half empty void.
const FOCUS_INSET = { x: 9, z: 5 };

function focusTarget(zone, x, z) {
  const b = zone.bounds;
  return new THREE.Vector3(
    Math.min(Math.max(x, b.minX + FOCUS_INSET.x), b.maxX - FOCUS_INSET.x),
    0.5,
    Math.min(Math.max(z, b.minZ + FOCUS_INSET.z), b.maxZ - FOCUS_INSET.z),
  );
}

export function createGame({ container, progress, onProgress = () => {}, onModeEvent = () => {}, zone = ZONE1 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const factory = buildFactoryScene(scene, zone);
  const blocks = createBlockRenderer(scene);
  const rudolph = createRudolph(scene);
  const input = createInput(renderer.domElement, camera);

  const game = {
    renderer, scene, camera, input, rudolph, blocks, zone,
    lights: factory,
    progress,
    stats: deriveStats(progress),
    state: null,
    /** machine id -> array of {x,y,z,color,glow,handle} */
    machineParts: new Map(),
    paused: false,
    time: 0,
    focus: new THREE.Vector3(),
    hooks: [], // extra per-frame updaters added by other systems: (dt, t) => void
    onProgress,
    onModeEvent,
  };

  function buildMachines() {
    for (const parts of game.machineParts.values()) for (const p of parts) blocks.remove(p.handle);
    game.machineParts.clear();
    game.state = createZoneState(zone);
    for (const { def } of game.state.machines.values()) {
      game.machineParts.set(def.id, machineBlocks(def).map((b) => ({ ...b, handle: blocks.add(b) })));
    }
  }

  function resetRudolph() {
    rudolph.group.position.set(zone.spawn.x, 0, zone.spawn.z);
    rudolph.face(zone.spawn.x + 1, zone.spawn.z - 1);
    game.focus.copy(focusTarget(zone, zone.spawn.x, zone.spawn.z));
    camera.position.copy(game.focus).add(CAM_OFFSET);
    camera.lookAt(game.focus);
  }

  function resize() {
    const w = container.clientWidth || innerWidth;
    const h = container.clientHeight || innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  game.reset = () => { buildMachines(); resetRudolph(); game.resetCombat?.(); };
  game.setProgress = (p) => { game.progress = p; game.stats = deriveStats(p); };
  game.setPaused = (v) => { game.paused = v; if (v) input.stopFiring(); };
  game.cameraOffset = CAM_OFFSET;
  game.shakeOffset = new THREE.Vector3();

  const clock = new THREE.Clock();
  function frame() {
    step(clampDt(clock.getDelta()));
    blocks.flush();
    renderer.render(scene, camera);
  }

  /** Advance the simulation by dt seconds (no rendering). */
  function step(dt) {
    game.time += dt;
    const t = game.time;

    let dir = { x: 0, z: 0 };
    if (!game.paused && game.controlsEnabled !== false) {
      dir = moveVectorFromKeys(input.keys);
      const p = rudolph.group.position;
      const step = game.stats.moveSpeed * dt;
      const next = resolveMove(game.state, { x: p.x, z: p.z }, { x: p.x + dir.x * step, z: p.z + dir.z * step });
      p.x = next.x;
      p.z = next.z;
    }
    rudolph.update(game.paused ? 0 : dt, t, dir);
    factory.update(game.paused ? 0 : dt, t);
    for (const h of game.hooks) h(game.paused ? 0 : dt, t);

    if (game.cameraOverride) {
      game.cameraOverride(dt, t);
    } else {
      const k = 1 - Math.exp(-6 * dt);
      game.focus.lerp(focusTarget(zone, rudolph.group.position.x, rudolph.group.position.z), k);
      camera.position.copy(game.focus).add(CAM_OFFSET).add(game.shakeOffset);
      camera.lookAt(game.focus);
    }
  }

  /** Dev helper (?sim=seconds): run the simulation ahead at 60 steps/s so headless screenshots show later moments. */
  game.fastForward = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60);
  };

  game.start = () => {
    addEventListener('resize', resize);
    resize();
    game.reset();
    renderer.setAnimationLoop(frame);
  };

  return game;
}
