import * as THREE from 'three';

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

export function createInput(canvas, camera) {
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
  addEventListener('blur', () => { keys.clear(); firing = false; });
  addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hasPointer = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hasPointer = true;
    firing = true;
  });
  addEventListener('pointerup', () => { firing = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys,
    aimPoint() {
      if (!hasPointer) return null;
      ray.setFromCamera(ndc, camera);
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
