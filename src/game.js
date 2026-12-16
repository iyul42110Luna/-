import * as THREE from 'three';
import { createRevolt } from './systems/revolt.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FACTORY } from './world/factory.js';
import { createWorldState, machineBlocks, beltUnder, moveRudolph, zoneIndexAt, setUnlocked, guardSlowsAt, GUARD_RADIUS, updateGuards } from './world/zoneState.js';
import { deriveStats } from './state/progress.js';
import { clampDt } from './fx/debris.js';
import { createBlockRenderer } from './render/blockRenderer.js';
import { buildFactoryScene } from './render/factoryScene.js';
import { createMachineModels } from './render/machineModels.js';
import { createRudolph } from './render/rudolph.js';
import { aimAtStructure, createInput, moveVectorFromKeys } from './systems/input.js';
import { createAimIndicator } from './render/aim.js';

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

export class GraphicsUnavailableError extends Error {}

export function createGame({ container, progress, onProgress = () => {}, onModeEvent = () => {}, factory = FACTORY }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (cause) {
    throw new GraphicsUnavailableError('Could not start WebGL', { cause });
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  renderer.domElement.tabIndex = -1;
  renderer.domElement.setAttribute('aria-label', '루돌프의 반란 게임 화면');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environmentIntensity = 0.65;
  let reflections = null;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const world = buildFactoryScene(scene, factory);
  const defs = [...factory.zones.flatMap((zone) => zone.objects), factory.core];
  const models = createMachineModels(scene, defs);
  const blocks = createBlockRenderer(scene, 3000);
  const rudolph = createRudolph(scene);
  const input = createInput(renderer.domElement, camera, (ray) => aimAtStructure(ray, game.state.machines));
  const updateAim = createAimIndicator(scene, factory.bounds);
  const guardGeometry = new THREE.RingGeometry(GUARD_RADIUS - 0.12, GUARD_RADIUS, 40);
  const guardMaterial = new THREE.MeshBasicMaterial({ color: 0xff9829 });
  const guardRings = new Map();
  for (const def of defs) {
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
    /** machine id -> debris source cells in world space */
    machineParts: new Map(),
    /** gate index -> debris source cells in world space */
    gateParts: new Map(),
    paused: false,
    time: 0,
    focus: new THREE.Vector3(),
    hooks: [], // extra per-frame updaters added by other systems: (dt, t) => void
    onProgress,
    onModeEvent,
  };

  function buildMachines(unlocked, destroyedIds, remainingHp) {
    game.machineParts.clear();
    game.gateParts.clear();
    game.state = createWorldState(factory, unlocked, destroyedIds, remainingHp);
    models.clearParcels();
    for (const { def, alive, hp, maxHp } of game.state.machines.values()) {
      guardRings.get(def.id)?.position.set(def.x, 0.03, def.z);
      if (alive) models.show(def, hp, maxHp);
      else models.hide(def.id);
      if (!alive) continue;
      game.machineParts.set(def.id, machineBlocks(def));
    }
    factory.gates.forEach((_, i) => {
      const closed = i >= game.state.unlocked - 1;
      world.setGateClosed(i, closed);
      if (closed) game.gateParts.set(i, world.gateBlocks(i));
    });
    world.resetBelts(game.state.machines);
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
  game.reset = (unlocked = 1, destroyedIds = [], remainingHp = {}) => {
    game.revolt = createRevolt();
    buildMachines(unlocked, destroyedIds, remainingHp);
    resetRudolph();
    game.resetCombat?.();
  };
  game.hideMachineModel = models.hide;
  game.damageMachineModel = models.hit;
  game.hideGateModel = (i) => world.setGateClosed(i, false);
  game.currentZone = () => factory.zones[zoneIndexAt(game.state, rudolph.group.position.x)];
  game.setUnlocked = (n) => setUnlocked(game.state, n);
  game.setProgress = (p) => { game.progress = p; game.stats = deriveStats(p); };
  game.setPaused = (v) => { game.paused = v; if (v) input.stopFiring(); };
  /** Scale back shadows, environment reflections and debris in low-spec mode. */
  game.applyQuality = ({ debrisCap, shadows, pixelRatio }) => {
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = shadows;
    world.sun.castShadow = shadows;
    if (shadows && !reflections) {
      const room = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(renderer);
      reflections = pmrem.fromScene(room, 0.04);
      room.dispose();
      pmrem.dispose();
    }
    scene.environment = shadows ? reflections.texture : null;
    if (game.debris) {
      game.debris.max = debrisCap;
      const excess = game.debris.items.length - debrisCap;
      if (excess > 0) for (const part of game.debris.items.splice(0, excess)) blocks.remove(part.handle);
    }
    resize();
  };
  game.cameraOffset = CAM_OFFSET;
  game.shakeOffset = new THREE.Vector3();

  const clock = new THREE.Clock();
  function frame() {
    step(clampDt(clock.getDelta()));
    camera.updateMatrixWorld();
    updateAim(game.controlsEnabled && !game.paused ? input.aimPoint() : null, game);
    blocks.flush();
    renderer.render(scene, camera);
  }

  /** Advance the simulation by dt seconds (no rendering). */
  function step(dt) {
    game.time += dt;
    const t = game.time;

    let dir = { x: 0, z: 0 };
    const p = rudolph.group.position;
    const belt = beltUnder(game.state, p);
    const before = models.drive?.distance(belt) ?? 0;
    const beltDt = game.paused ? 0 : dt;
    models.updateArms(beltDt, game.state.machines);
    world.update(beltDt, t, game.focus, game.state.machines, models.drive);
    const activate = input.takePressed('Space');
    const scan = input.takePressed('KeyQ');
    if (!game.paused && game.controlsEnabled !== false) {
      game.revolt.tick(dt, activate, scan);
      game.guardSlowed = !game.revolt.rush && guardSlowsAt(game.state, p.x, p.z);
      dir = moveVectorFromKeys(input.keys);
      const step = game.stats.moveSpeed * dt * (game.revolt.rush ? 1.5 : game.guardSlowed ? 0.55 : 1);
      const travel = belt ? models.drive.distance(belt) - before : 0;
      moveRudolph(game.state, p, dir.x * step, dir.z * step, travel, dt);
      updateGuards(game.state, p, dt);
    }
    for (const [id, ring] of guardRings) {
      const { def } = game.state.machines.get(id);
      const dx = def.x - ring.position.x;
      const dz = def.z - ring.position.z;
      if (dx === 0 && dz === 0) continue;
      ring.position.set(def.x, 0.03, def.z);
      models.move(id, def.x, def.z);
      for (const part of game.machineParts.get(id)) {
        part.x += dx;
        part.z += dz;
      }
    }
    rudolph.update(game.paused ? 0 : dt, t, dir, game.controlsEnabled && game.revolt.rush > 0);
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
