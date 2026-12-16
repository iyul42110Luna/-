import * as THREE from 'three';
import { box } from '../src/render/factoryScene.js';

/** Blocky Rudolph from the preview. Model faces +x. */
export function createRudolph(scene) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const brown = 0x8d5524;
  const dark = 0x5d3a1a;
  const tan = 0xd7b98e;

  box(body, 1.7, 0.9, 0.85, brown, 0, 1.35, 0);
  const legs = [[-0.6, -0.25], [-0.6, 0.25], [0.6, -0.25], [0.6, 0.25]]
    .map(([x, z]) => box(body, 0.24, 0.95, 0.24, dark, x, 0.47, z));
  box(body, 0.45, 0.6, 0.5, brown, 0.85, 1.95, 0);
  const head = new THREE.Group();
  head.position.set(1.05, 2.35, 0);
  body.add(head);
  box(head, 0.7, 0.62, 0.62, brown, 0, 0, 0);
  box(head, 0.45, 0.36, 0.44, tan, 0.48, -0.1, 0);
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xff1a1a, emissiveIntensity: 1.6 }),
  );
  nose.position.set(0.74, -0.05, 0);
  head.add(nose);
  box(head, 0.08, 0.12, 0.08, 0x111111, 0.3, 0.12, 0.29);
  box(head, 0.08, 0.12, 0.08, 0x111111, 0.3, 0.12, -0.29);
  for (const z of [-0.22, 0.22]) {
    box(head, 0.1, 0.6, 0.1, tan, -0.1, 0.55, z);
    box(head, 0.4, 0.1, 0.1, tan, 0.05, 0.75, z);
    box(head, 0.1, 0.3, 0.1, tan, -0.25, 0.75, z);
  }
  box(body, 0.2, 0.2, 0.2, tan, -0.95, 1.6, 0);
  const noseLight = new THREE.PointLight(0xff2020, 3, 3, 2);
  noseLight.position.set(0.8, 0, 0);
  head.add(noseLight);
  scene.add(group);

  let nodT = 0;
  let walk = 0;
  let facing = 0;
  const tmp = new THREE.Vector3();

  return {
    group,
    head,
    nose,
    noseLight,
    /** @param {{x:number,z:number}} dir movement direction (zero vector when idle) */
    update(dt, t, dir) {
      const moving = dir.x !== 0 || dir.z !== 0;
      if (moving) {
        const target = Math.atan2(-dir.z, dir.x);
        const diff = Math.atan2(Math.sin(target - facing), Math.cos(target - facing));
        facing += diff * Math.min(1, dt * 12);
        group.rotation.y = facing;
        walk += dt * 14;
      }
      legs.forEach((leg, i) => { leg.rotation.z = moving ? Math.sin(walk + (i % 2) * Math.PI) * 0.5 : 0; });
      body.position.y = moving ? Math.abs(Math.sin(walk)) * 0.12 : Math.abs(Math.sin(t * 3)) * 0.05;
      nodT = Math.max(0, nodT - dt);
      head.rotation.z = -Math.sin((nodT / 0.3) * Math.PI) * 0.5;
      noseLight.intensity = 2.5 + Math.sin(t * 6);
    },
    /** Turn instantly toward a point (used when throwing). */
    face(x, z) {
      facing = Math.atan2(-(z - group.position.z), x - group.position.x);
      group.rotation.y = facing;
    },
    nod() { nodT = 0.3; },
    /** World position just above the nose, where bombs are launched from. */
    launchPoint() {
      nose.getWorldPosition(tmp);
      return { x: tmp.x, y: tmp.y + 0.3, z: tmp.z };
    },
  };
}
