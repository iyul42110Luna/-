import * as THREE from 'three';
import { worldYaw } from '../world/factory.js';

// A short history of actual positions keeps the rainbow attached through turns and belt rides.
export function createRushTrail(scene) {
  const colors = [0xff3945, 0xffa622, 0xffec50, 0x39ef99, 0x48c7ff, 0xbc80ff];
  const length = 18;
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }), length * colors.length);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const points = Array.from({ length }, () => new THREE.Vector3());
  const matrix = new THREE.Matrix4();
  colors.forEach((color, i) => {
    const tint = new THREE.Color(color);
    for (let j = 0; j < length; j++) mesh.setColorAt(j * colors.length + i, tint);
  });
  let elapsed = 0;
  return (pos, dt, active) => {
    if (!active) { mesh.visible = false; return; }
    if (!mesh.visible) {
      for (const point of points) point.copy(pos);
      mesh.visible = true;
      elapsed = 0;
    }
    elapsed += dt;
    while (elapsed >= 0.022) {
      points.unshift(points.pop().copy(pos));
      elapsed -= 0.022;
    }
    let index = 0;
    points.forEach((p, j) => {
      const scale = 1 - j / length;
      for (let i = 0; i < colors.length; i++) {
        matrix.makeScale(0.23 * scale, 0.077 * scale, 0.23 * scale);
        matrix.setPosition(p.x, p.y + 0.65 + (5 - i) * 0.115 * scale, p.z);
        mesh.setMatrixAt(index++, matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// Draw all highlighted boxes in one pass, above scenery and debris.
export function createTargetLines(scene, capacity) {
  const unit = new THREE.EdgesGeometry(new THREE.BoxGeometry());
  const vertices = unit.attributes.position;
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * vertices.count * 3), 3);
  geometry.setAttribute('position', positions);
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0xffdc37, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  lines.frustumCulled = false;
  lines.renderOrder = 1000;
  lines.visible = false;
  scene.add(lines);
  return targets => {
    lines.visible = targets.length > 0;
    if (!lines.visible) return;
    let n = 0;
    for (const d of targets) {
      const angle = worldYaw(d);
      const c = Math.cos(angle), s = Math.sin(angle);
      for (let i = 0; i < vertices.count; i++) {
        const x = vertices.getX(i) * (d.nx * 0.5 + 0.1), z = vertices.getZ(i) * (d.nz * 0.5 + 0.1);
        positions.setXYZ(n++, d.x + c*x + s*z,
          (vertices.getY(i) + 0.5) * (d.ny * 0.5 + 0.1), d.z + c*z - s*x);
      }
    }
    positions.needsUpdate = true;
    geometry.setDrawRange(0, n);
  };
}
