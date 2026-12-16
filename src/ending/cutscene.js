import * as THREE from 'three';
import { box } from '../render/factoryScene.js';
import { phaseAt, phaseProgress, collapseSchedule, splitCollapse } from './timeline.js';

const ease = (k) => 1 - (1 - k) ** 3;
const smooth = (k) => k * k * (3 - 2 * k);

function buildSanta() {
  const santa = new THREE.Group();
  const body = new THREE.Group(); // tilts forward when kneeling
  santa.add(body);
  const RED = 0xc62828;
  const WHITE = 0xf5f5f5;
  const BLACK = 0x212121;
  const SKIN = 0xf2c9a0;

  const legs = [-0.25, 0.25].map((z) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.9, z);
    box(leg, 0.36, 0.6, 0.34, RED, 0, -0.3, 0);
    box(leg, 0.46, 0.3, 0.38, BLACK, 0.05, -0.75, 0);
    santa.add(leg);
    return leg;
  });
  box(body, 0.95, 1.1, 1.0, RED, 0, 1.45, 0);
  box(body, 1.0, 0.18, 1.05, BLACK, 0, 1.15, 0);
  box(body, 0.06, 0.2, 0.24, 0xffd54f, 0.5, 1.15, 0);
  box(body, 0.98, 0.16, 1.02, WHITE, 0, 0.92, 0);
  const head = new THREE.Group();
  head.position.set(0, 2.25, 0);
  body.add(head);
  box(head, 0.62, 0.58, 0.62, SKIN, 0, 0, 0);
  box(head, 0.2, 0.42, 0.66, WHITE, 0.26, -0.3, 0); // beard
  box(head, 0.1, 0.12, 0.12, 0xff8a80, 0.34, 0.02, 0); // nose
  box(head, 0.06, 0.08, 0.08, BLACK, 0.32, 0.12, 0.16);
  box(head, 0.06, 0.08, 0.08, BLACK, 0.32, 0.12, -0.16);
  box(head, 0.7, 0.16, 0.7, WHITE, 0, 0.32, 0); // hat brim
  box(head, 0.5, 0.36, 0.5, RED, -0.04, 0.56, 0);
  box(head, 0.3, 0.26, 0.3, RED, -0.16, 0.82, 0);
  box(head, 0.18, 0.18, 0.18, WHITE, -0.3, 0.98, 0);
  const arms = [-0.62, 0.62].map((z) => {
    const arm = new THREE.Group();
    arm.position.set(0, 1.9, z);
    box(arm, 0.3, 0.75, 0.3, RED, 0, -0.38, 0);
    box(arm, 0.34, 0.12, 0.34, WHITE, 0, -0.78, 0);
    box(arm, 0.26, 0.22, 0.26, BLACK, 0, -0.95, 0);
    body.add(arm);
    return arm;
  });
  return { santa, body, head, legs, arms };
}

function buildSleigh() {
  const sleigh = new THREE.Group();
  box(sleigh, 2.8, 0.9, 1.5, 0xb71c1c, 0, 0.95, 0);
  box(sleigh, 0.5, 1.4, 1.5, 0xb71c1c, -1.2, 1.4, 0); // back rest
  box(sleigh, 2.9, 0.12, 1.56, 0xffd54f, 0, 1.42, 0); // gold trim
  for (const z of [-0.6, 0.6]) {
    box(sleigh, 3.4, 0.12, 0.12, 0xffc107, 0.1, 0.12, z); // runner
    box(sleigh, 0.12, 0.5, 0.12, 0xffc107, 1.75, 0.35, z); // runner curl
    box(sleigh, 0.12, 0.45, 0.12, 0xffc107, -0.8, 0.4, z);
    box(sleigh, 0.12, 0.45, 0.12, 0xffc107, 0.8, 0.4, z);
  }
  box(sleigh, 1.0, 0.9, 1.0, 0x6d4c41, -1.7, 1.9, 0); // empty sack
  return sleigh;
}

/**
 * Santa returns to the wrecked factory and despairs. update(dt) returns true once finished.
 * `screens.showEnding()` is called when the title phase begins.
 */
export function createCutscene(game, { lights, screens, effects }) {
  const { scene, camera, rudolph, factory } = game;
  // Santa comes home to the control room, where the core used to be.
  const zone = factory.zones[factory.zones.length - 1];
  const b = zone.bounds;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  let t = 0;
  let titleShown = false;
  let finished = false;

  const standing = [...game.state.machines.values()].filter((m) => m.alive).map((m) => ({ id: m.def.id, zone: m.def.zone }));
  const { visible, quiet } = splitCollapse(standing, zone.index);
  // off-screen zones are wrecked at once without effects, so the flash and confetti stay in the control room
  for (const id of quiet) game.burstMachine(id, { reward: false, fx: false });
  const pending = collapseSchedule(visible, b);

  const bg0 = scene.background.clone();
  const bg1 = new THREE.Color(0x0b1020);
  const hemi0 = lights.hemi.intensity;
  const sun0 = lights.sun.intensity;
  const reflections0 = scene.environmentIntensity;

  const { santa, body, head, arms } = buildSanta();
  const sleigh = buildSleigh();
  const land = new THREE.Vector3(cx + 1, 0, cz + 2);
  const sky = new THREE.Vector3(cx + 26, 16, cz - 10);
  santa.scale.setScalar(1.3);
  sleigh.add(santa);
  santa.position.set(-0.2, 0.75, 0);
  sleigh.position.copy(sky);
  sleigh.rotation.y = Math.atan2(-(land.z - sky.z), land.x - sky.x);
  sleigh.visible = false;
  scene.add(sleigh);

  // If Rudolph threw the final bomb from another zone, he slips into the control room off-camera.
  const inControlRoom = rudolph.group.position.x >= b.minX;
  const rudolphFrom = inControlRoom ? rudolph.group.position.clone() : new THREE.Vector3(b.minX + 3, 0, b.minZ + 4);
  const hideout = new THREE.Vector3(b.minX + 3, 0, b.minZ + 4);
  const camFrom = { focus: game.focus.clone(), offset: game.cameraOffset.clone() };
  const camWide = { focus: new THREE.Vector3(cx, 0.5, cz), offset: game.cameraOffset.clone().multiplyScalar(1.35) };
  const camClose = { focus: land.clone().add(new THREE.Vector3(2.2, 2.6, 2.4)), offset: game.cameraOffset.clone().multiplyScalar(0.42) };
  const focus = new THREE.Vector3();
  const offset = new THREE.Vector3();

  game.controlsEnabled = false;
  game.firingEnabled = false;
  game.keepDebris = true;
  game.cameraOverride = (dt) => {
    const phase = phaseAt(t);
    if (phase === 'collapse' || phase === 'dusk' || phase === 'sleighArrives') {
      // fly straight to the control room so the chain reaction is on screen wherever Rudolph stood
      const k = smooth(Math.min(t / 1.2, 1));
      focus.lerpVectors(camFrom.focus, camWide.focus, k);
      offset.lerpVectors(camFrom.offset, camWide.offset, k);
    } else {
      const k = smooth(Math.min((t - 11) / 4, 1));
      focus.lerpVectors(camWide.focus, camClose.focus, k);
      offset.lerpVectors(camWide.offset, camClose.offset, k);
    }
    camera.position.copy(focus).add(offset).add(game.shakeOffset);
    camera.lookAt(focus);
  };

  function update(dt) {
    if (finished || dt === 0) return finished;
    t += dt;
    const phase = phaseAt(t);

    // 1. everything left blows up in a chain
    while (pending.length && t >= pending[0].t) {
      const e = pending.shift();
      if (e.id) {
        game.burstMachine(e.id, { reward: false });
      } else {
        effects.explode({ x: e.x, y: 0.5, z: e.z }, 1.1);
        effects.shake(0.45);
      }
    }

    // 2. night falls, Rudolph sneaks to the far corner
    const dusk = smooth(Math.min(Math.max((t - 4) / 2, 0), 1));
    scene.background.copy(bg0).lerp(bg1, dusk);
    lights.hemi.intensity = hemi0 + (0.35 - hemi0) * dusk;
    lights.sun.intensity = sun0 + (0.4 - sun0) * dusk;
    scene.environmentIntensity = reflections0 * (1 - 0.7 * dusk);
    if (t >= 4) {
      const k = smooth(Math.min((t - 4) / 2, 1));
      rudolph.group.position.lerpVectors(rudolphFrom, hideout, k);
      rudolph.face(land.x, land.z);
    }

    // 3. the sleigh glides down
    if (t >= 6) {
      sleigh.visible = true;
      const k = ease(Math.min((t - 6) / 4.5, 1));
      sleigh.position.lerpVectors(sky, land, k);
      sleigh.position.y += Math.sin(k * Math.PI) * 2;
      sleigh.rotation.z = (1 - k) * 0.15;
    }

    // 4. Santa climbs out, drops to his knees and holds his head
    if (t >= 11) {
      const step = smooth(Math.min((t - 11) / 1, 1));
      if (santa.parent !== scene) scene.attach(santa);
      const ground = land.clone().add(new THREE.Vector3(2.4, 0, 2.6));
      santa.position.x += (ground.x - santa.position.x) * Math.min(1, dt * 4);
      santa.position.z += (ground.z - santa.position.z) * Math.min(1, dt * 4);
      const kneel = smooth(Math.min(Math.max((t - 12) / 0.8, 0), 1));
      // sinking into the floor hides the lower legs, which reads as kneeling
      santa.position.y = (1 - step) * 0.75 - 0.5 * kneel;
      santa.rotation.y = Math.atan2(-(camera.position.z - santa.position.z), camera.position.x - santa.position.x);

      body.rotation.z = -0.25 * kneel;
      const hands = smooth(Math.min(Math.max((t - 12.6) / 0.6, 0), 1));
      // raise both arms sideways so the mittens end up clutching the sides of the head
      arms.forEach((arm, i) => { arm.rotation.x = (i ? 1 : -1) * 2.7 * hands; });
      head.rotation.z = -0.3 * kneel;
      const sob = t > 13.2 ? Math.sin(t * 28) * 0.03 : 0;
      body.position.x = sob;
    }

    // Rudolph's nose twinkles twice from the dark
    const twinkle = [13.2, 13.7].some((s) => t >= s && t < s + 0.25);
    rudolph.noseLight.intensity = twinkle ? 18 : (t > 4 ? 3 : rudolph.noseLight.intensity);
    rudolph.nose.scale.setScalar(twinkle ? 1.8 : 1);

    // 5. MERRY CHRISTMAS
    if (phase === 'title' || phase === 'done') {
      if (!titleShown) { titleShown = true; screens.showEnding(); }
    }
    if (phase === 'done') finished = true;
    return finished;
  }

  function dispose() {
    scene.remove(sleigh);
    scene.remove(santa);
    scene.background.copy(bg0);
    lights.hemi.intensity = hemi0;
    lights.sun.intensity = sun0;
    scene.environmentIntensity = reflections0;
    rudolph.nose.scale.setScalar(1);
    game.cameraOverride = null;
    game.controlsEnabled = true;
    game.firingEnabled = true;
    game.keepDebris = false;
  }

  return { update, dispose, phase: () => phaseAt(t), progress: () => phaseProgress(t) };
}
