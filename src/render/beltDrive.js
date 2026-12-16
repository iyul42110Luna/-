import * as THREE from 'three';
import { BELT_HEIGHT } from '../world/zoneState.js';

// Shared moving treads and striped drive wheels, in two draw calls for the factory.
export function createBeltDrive(scene, sections) {
  const slots = new Map();
  let count = 0;
  sections.forEach((def, index) => {
    slots.set(def.id, { def, index, first: count, visible: false, distance: 0 });
    count += def.nx + 1; // one extra tread for the split at the two ends
  });
  const treads = new THREE.InstancedMesh(new THREE.CylinderGeometry(.104, .104, 1.54, 14).rotateX(Math.PI / 2).scale(1/.208,1,1),
    new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.53 }), count);
  const wheel = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16).rotateX(Math.PI / 2);
  const colors = [];
  const pos = wheel.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const angle = Math.atan2(pos.getY(i), pos.getX(i));
    const color = new THREE.Color(Math.cos(2 * angle) > 0.4 ? 0xffd567 : 0x213745);
    colors.push(color.r, color.g, color.b);
  }
  wheel.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const wheels = new THREE.InstancedMesh(wheel,
    new THREE.MeshStandardMaterial({ vertexColors: true }), sections.length);
  const matrix = new THREE.Matrix4();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const palette = [0xcedeeb, 0x98afb7, 0xb9cccf].map(c => new THREE.Color(c));
  for (const mesh of [treads, wheels]) {
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, zero);
    scene.add(mesh);
  }

  function setDistance(id, distance) {
    const slot = slots.get(id);
    if (!slot) return;
    slot.distance = distance;
    if (!slot.visible) return;
    const { def, first, index } = slot;
    const left = def.x - def.nx * 0.25;
    const right = def.x + def.nx * 0.25;
    // Use a world-space grid so tread spacing and colour continue across joints.
    const start = Math.floor((left - distance) * 2);
    for (let i = 0; i <= def.nx; i++) {
      const x = (start + i) * 0.5 + distance;
      const a = Math.max(left, x + 0.018);
      const b = Math.min(right, x + 0.482);
      treads.setMatrixAt(first + i, b <= a ? zero :
        matrix.makeScale(b - a, 1, 1).setPosition((a + b) / 2, BELT_HEIGHT - 0.104, def.z));
      treads.setColorAt(first + i, palette[THREE.MathUtils.euclideanModulo(start + i, 3)]);
    }
    wheels.setMatrixAt(index, matrix.makeRotationZ(-distance / 0.16)
      .setPosition(left + 0.3, 0.96, def.z + 0.935));
    treads.instanceColor.needsUpdate = true;
    treads.instanceMatrix.needsUpdate = wheels.instanceMatrix.needsUpdate = true;
  }

  return {
    treads, wheels, setDistance,
    forSection(id, visit) {
      const { first, index, def } = slots.get(id);
      for (let i = 0; i <= def.nx; i++) visit(treads, first + i);
      visit(wheels, index);
    },
    distance(id) { return slots.get(id)?.distance ?? 0; },
    show(id) {
      const slot = slots.get(id);
      if (!slot) return;
      slot.visible = true;
      setDistance(id, slot.def.station ? slot.distance : 0);
    },
    hide(id) {
      const slot = slots.get(id);
      if (!slot) return;
      slot.visible = false;
      for (let i = 0; i <= slot.def.nx; i++) treads.setMatrixAt(slot.first + i, zero);
      wheels.setMatrixAt(slot.index, zero);
      treads.instanceMatrix.needsUpdate = wheels.instanceMatrix.needsUpdate = true;
    },
  };
}
