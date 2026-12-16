import * as THREE from 'three';
import { footprint } from '../world/zoneState.js';
import { worldYaw } from '../world/factory.js';

const KEY_DIRS = {
  KeyW: [-1, -1],
  KeyS: [1, 1],
  KeyA: [-1, 1],
  KeyD: [1, -1],
};

/** Screen-relative movement for the fixed quarter-view camera. */
export function moveVectorFromKeys(keys) {
  let x = 0;
  let z = 0;
  for (const k of keys) {
    const d = KEY_DIRS[k];
    if (d) { x += d[0]; z += d[1]; }
  }
  const len = Math.hypot(x, z);
  if (len < 1e-9) return { x: 0, z: 0 };
  return { x: x / len, z: z / len };
}

const aimBox = new THREE.Box3();
const aimHit = new THREE.Vector3();
const localRay = new THREE.Ray();
const inverse = new THREE.Matrix4();

/** Aim at the nearest raised structure under the pointer before trying the ground. */
export function aimAtStructure(ray, machines) {
  let closest = Infinity;
  let target = null;
  for (const [targetId, { def, alive }] of machines) {
    if (!alive) continue;
    const { minX, maxX, minZ, maxZ } = footprint(def);
    aimBox.min.set(minX, 0, minZ);
    aimBox.max.set(maxX, def.ny * 0.5, maxZ);
    // Turn the ray around the prop's pivot, leaving the shared pointer ray untouched.
    let probe = ray;
    if (def.yaw) {
      inverse.makeRotationY(-worldYaw(def));
      probe = localRay.copy(ray);
      probe.origin.x -= def.x;
      probe.origin.z -= def.z;
      probe.applyMatrix4(inverse);
      probe.origin.x += def.x;
      probe.origin.z += def.z;
    }
    if (!probe.intersectBox(aimBox, aimHit)) continue;
    const distance = probe.origin.distanceToSquared(aimHit);
    if (distance >= closest) continue;
    closest = distance;
    if (probe !== ray) ray.at(Math.sqrt(distance), aimHit);
    target = { x: aimHit.x, z: aimHit.z, targetId };
  }
  return target;
}

export function createInput(canvas, camera, pickStructure = () => null) {
  const keys = new Set();
  const pressed = new Set();
  const ndc = new THREE.Vector2();
  let hasPointer = false;
  let firing = false;
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (!e.repeat) pressed.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  function updatePointer(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hasPointer = true;
  }
  addEventListener('blur', () => { keys.clear(); pressed.clear(); firing = false; hasPointer = false; });
  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerleave', () => { hasPointer = false; });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    updatePointer(e);
    firing = true;
  });
  canvas.addEventListener('pointercancel', () => { firing = false; hasPointer = false; });
  addEventListener('pointerup', () => { firing = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys,
    aimPoint() {
      if (!hasPointer) return null;
      ray.setFromCamera(ndc, camera);
      const target = pickStructure(ray.ray);
      if (target) return target;
      return ray.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null;
    },
    isFiring: () => firing,
    stopFiring() { firing = false; },
    takePressed(code) {
      const had = pressed.has(code);
      pressed.delete(code);
      return had;
    },
    clearPressed() { pressed.clear(); },
  };
}
