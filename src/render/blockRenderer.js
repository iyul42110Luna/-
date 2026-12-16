import * as THREE from 'three';

/**
 * Flying debris shares one instanced batch per shape and material.
 * A handle is {g: batchIndex, i: instanceIndex}.
 */
export function createBlockRenderer(scene, capacity = 8000) {
  const shard = new THREE.DodecahedronGeometry(0.24).scale(1, 0.65, 0.82);
  const outline = new THREE.Shape();
  outline.moveTo(-0.23, -0.18);
  outline.lineTo(0.14, -0.21);
  outline.lineTo(0.25, 0.07);
  outline.lineTo(0.11, 0.21);
  outline.lineTo(-0.17, 0.15);
  outline.closePath();
  const sheet = new THREE.ExtrudeGeometry(outline, { depth: 0.055, bevelEnabled: false });
  sheet.center().rotateX(-Math.PI / 2);
  const bolt = new THREE.CylinderGeometry(0.10, 0.065, 0.32, 6).rotateZ(Math.PI / 2);
  const ribbon = new THREE.PlaneGeometry(0.13, 0.52, 1, 6).rotateX(-Math.PI / 2);
  const ribbonPositions = ribbon.attributes.position;
  for (let i = 0; i < ribbonPositions.count; i++) ribbonPositions.setY(i, 0.055 * Math.sin(ribbonPositions.getZ(i) * 12));
  ribbon.computeVertexNormals();
  const ice = new THREE.OctahedronGeometry(0.24).scale(1.4, 0.6, 0.68);
  const plank = sheet.clone().scale(1.45, 1.5, 0.39);
  const metal = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.35 });
  const glow = new THREE.MeshBasicMaterial({ toneMapped: false });
  const wood = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  const batches = [
    ['shard', shard, metal, capacity],
    ['glow', shard, glow, Math.ceil(capacity / 3)],
    ['sheet', sheet, metal, capacity],
    ['bolt', bolt, metal, capacity],
    ['ribbon', ribbon, new THREE.MeshStandardMaterial({ roughness: 0.74, side: THREE.DoubleSide }), capacity],
    ['wood', shard, wood, capacity],
    ['ice', ice, new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.12 }), capacity],
    ['plank', plank, wood, capacity],
  ];
  const shapeBatch = new Map(batches.map(([shape], i) => [shape, i]));
  const meshes = batches.map(([, geometry, material, limit]) => {
    geometry.computeBoundingBox();
    const mesh = new THREE.InstancedMesh(geometry, material, limit);
    mesh.count = 0;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  });
  const free = meshes.map(() => []);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const dirty = meshes.map(() => false);
  const colorDirty = meshes.map(() => false);

  function add({ x, y, z, color: c, glow = false, shape = 'shard', scale = 1 }) {
    const g = shapeBatch.get(glow ? 'glow' : shape) ?? 0;
    const mesh = meshes[g];
    let i = free[g].pop();
    if (i === undefined) {
      if (mesh.count >= mesh.instanceMatrix.count) return null;
      i = mesh.count++;
    }
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.setHex(c));
    dirty[g] = true;
    colorDirty[g] = true;
    return { g, i };
  }

  function set(h, { x, y, z, rx = 0, ry = 0, rz = 0, scale = 1, rest = 0 }) {
    if (!h) return;
    const mesh = meshes[h.g];
    const size = Math.max(scale, 0);
    const settle = Math.min(rest * 2, 1);
    const floorY = -mesh.geometry.boundingBox.min.y * size;
    dummy.position.set(x, THREE.MathUtils.lerp(y, floorY, settle), z);
    dummy.rotation.set(rx * (1 - settle), ry, rz * (1 - settle), 'YXZ');
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    mesh.setMatrixAt(h.i, dummy.matrix);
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
