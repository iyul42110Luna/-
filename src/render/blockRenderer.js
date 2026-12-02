import * as THREE from 'three';

const BLOCK = 0.48;

/**
 * All blocks (machines and flying debris) share two InstancedMeshes: plain and glowing.
 * A handle is {g: 0|1, i: index}.
 */
export function createBlockRenderer(scene, capacity = 8000) {
  const geo = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
  const mats = [
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
    // Glowing cells (windows, LEDs, screens) are unlit so each keeps its own colour at full brightness.
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  ];
  const meshes = mats.map((m, g) => {
    const mesh = new THREE.InstancedMesh(geo, m, g === 0 ? capacity : Math.ceil(capacity / 8));
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  });
  const free = [[], []];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const dirty = [false, false];
  const colorDirty = [false, false];

  function add({ x, y, z, color: c, glow = false }) {
    const g = glow ? 1 : 0;
    const mesh = meshes[g];
    let i = free[g].pop();
    if (i === undefined) {
      if (mesh.count >= mesh.instanceMatrix.count) return null;
      i = mesh.count++;
    }
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.setHex(c));
    dirty[g] = true;
    colorDirty[g] = true;
    return { g, i };
  }

  function set(h, { x, y, z, rx = 0, ry = 0, rz = 0, scale = 1 }) {
    if (!h) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(Math.max(scale, 0));
    dummy.updateMatrix();
    meshes[h.g].setMatrixAt(h.i, dummy.matrix);
    dirty[h.g] = true;
  }

  function remove(h) {
    if (!h) return;
    meshes[h.g].setMatrixAt(h.i, hidden);
    free[h.g].push(h.i);
    dirty[h.g] = true;
  }

  /** Upload only the slots in use (not the whole capacity), and colours only when blocks were added. */
  function flush() {
    meshes.forEach((m, g) => {
      if (!dirty[g]) return;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, m.count * 16);
      m.instanceMatrix.needsUpdate = true;
      if (colorDirty[g] && m.instanceColor) {
        m.instanceColor.clearUpdateRanges();
        m.instanceColor.addUpdateRange(0, m.count * 3);
        m.instanceColor.needsUpdate = true;
      }
      dirty[g] = false;
      colorDirty[g] = false;
    });
  }

  return { add, set, remove, flush };
}
