import * as THREE from 'three';
import { FACTORY } from './world/factory.js';
import { createWorldState, machineBlocks, resolveMove, zoneIndexAt, setUnlocked, guardSlowsAt, GUARD_RADIUS, updateGuards } from './world/zoneState.js';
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

function focusTarget(factory, x, z) {
  const b = factory.bounds;
  return new THREE.Vector3(
    Math.min(Math.max(x, b.minX + FOCUS_INSET.x), b.maxX - FOCUS_INSET.x),
    0.5,
    Math.min(Math.max(z, b.minZ + FOCUS_INSET.z), b.maxZ - FOCUS_INSET.z),
  );
}

export function createGame({ container, progress, onProgress = () => {}, onModeEvent = () => {}, factory = FACTORY }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const world = buildFactoryScene(scene, factory);
  const blocks = createBlockRenderer(scene, 16000);
  const rudolph = createRudolph(scene);
  const input = createInput(renderer.domElement, camera);
  const guardGeometry = new THREE.RingGeometry(GUARD_RADIUS - 0.12, GUARD_RADIUS, 40);
  const guardMaterial = new THREE.MeshBasicMaterial({ color: 0xff9829 });
  const guardRings = new Map();
  for (const def of factory.zones.flatMap((zone) => zone.objects)) {
    if (def.kind !== 'guard') continue;
    const ring = new THREE.Mesh(guardGeometry, guardMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(def.x, 0.03, def.z);
    scene.add(ring);
    guardRings.set(def.id, ring);
  }

  const game = {
    renderer, scene, camera, input, rudolph, blocks, factory,
    lights: world,
    progress,
    stats: deriveStats(progress),
    state: null,
    /** machine id -> array of {x,y,z,color,glow,handle} */
    machineParts: new Map(),
    /** gate index -> shutter blocks (removed when the gate opens) */
    gateParts: new Map(),
    paused: false,
    time: 0,
    focus: new THREE.Vector3(),
    hooks: [], // extra per-frame updaters added by other systems: (dt, t) => void
    onProgress,
    onModeEvent,
  };

  function buildMachines(unlocked) {
    for (const parts of [...game.machineParts.values(), ...game.gateParts.values()]) for (const p of parts) blocks.remove(p.handle);
    game.machineParts.clear();
    game.gateParts.clear();
    game.state = createWorldState(factory, unlocked);
    for (const { def, alive } of game.state.machines.values()) {
      guardRings.get(def.id)?.position.set(def.x, 0.03, def.z);
      if (!alive) continue;
      game.machineParts.set(def.id, machineBlocks(def).map((b) => ({ ...b, handle: blocks.add(b) })));
    }
    factory.gates.forEach((g, i) => {
      if (i < game.state.unlocked - 1) return; // already open
      game.gateParts.set(i, world.gateBlocks(i).map((b) => ({ ...b, handle: blocks.add(b) })));
    });
  }

  function resetRudolph() {
    const at = factory.zones[game.state.unlocked - 1].entry;
    rudolph.group.position.set(at.x, 0, at.z);
    rudolph.face(at.x + 1, at.z - 1);
    game.focus.copy(focusTarget(factory, at.x, at.z));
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

  /** Rebuild every zone; zones before `unlocked` start with their gates already open. */
  game.reset = (unlocked = 1) => { buildMachines(unlocked); resetRudolph(); game.resetCombat?.(); };
  game.currentZone = () => factory.zones[zoneIndexAt(game.state, rudolph.group.position.x)];
  game.setUnlocked = (n) => setUnlocked(game.state, n);
  game.setProgress = (p) => { game.progress = p; game.stats = deriveStats(p); };
  game.setPaused = (v) => { game.paused = v; if (v) input.stopFiring(); };
  /** Low-spec switch: render scale, the sun's shadow and the debris cap (see state/settings.js qualityFor). */
  game.applyQuality = ({ debrisCap, shadows, pixelRatio }) => {
    renderer.setPixelRatio(pixelRatio);
    world.sun.castShadow = shadows;
    if (game.debris) game.debris.max = debrisCap;
    resize();
  };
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
    const p = rudolph.group.position;
    game.guardSlowed = guardSlowsAt(game.state, p.x, p.z);
    if (!game.paused && game.controlsEnabled !== false) {
      dir = moveVectorFromKeys(input.keys);
      const step = game.stats.moveSpeed * dt * (game.guardSlowed ? 0.55 : 1);
      const next = resolveMove(game.state, { x: p.x, z: p.z }, { x: p.x + dir.x * step, z: p.z + dir.z * step });
      p.x = next.x;
      p.z = next.z;
      updateGuards(game.state, p, dt);
    }
    for (const [id, ring] of guardRings) {
      const { def } = game.state.machines.get(id);
      const dx = def.x - ring.position.x;
      const dz = def.z - ring.position.z;
      if (dx === 0 && dz === 0) continue;
      ring.position.set(def.x, 0.03, def.z);
      for (const part of game.machineParts.get(id)) {
        part.x += dx;
        part.z += dz;
        blocks.set(part.handle, part);
      }
    }
    rudolph.update(game.paused ? 0 : dt, t, dir);
    world.update(game.paused ? 0 : dt, t, game.focus);
    for (const h of game.hooks) h(game.paused ? 0 : dt, t);
    for (const [id, ring] of guardRings) {
      const machine = game.state.machines.get(id);
      ring.visible = machine.alive && machine.def.zone < game.state.unlocked;
    }

    if (game.cameraOverride) {
      game.cameraOverride(dt, t);
    } else {
      const k = 1 - Math.exp(-6 * dt);
      game.focus.lerp(focusTarget(factory, rudolph.group.position.x, rudolph.group.position.z), k);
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
