import * as THREE from 'three';
import { deer, gameForm } from './holidayForms.js';

export function createRudolph(scene) {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  model.rotation.y = Math.PI / 2;
  model.scale.setScalar(0.89);
  gameForm(() => deer(model));
  const { body, head, nose, legs } = model.userData.rig;
  model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  head.rotation.y = 0;
  const noseLight = new THREE.PointLight(0xff2020, 2, 2.4, 2);
  noseLight.position.set(0, -0.04, 0.86);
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
    update(dt, t, dir, rush = false) {
      const moving = dir.x !== 0 || dir.z !== 0;
      if (moving) {
        const target = Math.atan2(-dir.z, dir.x);
        const diff = Math.atan2(Math.sin(target - facing), Math.cos(target - facing));
        facing += diff * Math.min(1, dt * 12);
        group.rotation.y = facing;
        walk += dt * 14;
      }
      legs.forEach((leg, i) => { leg.rotation.x = moving ? Math.sin(walk) * (i === 0 || i === 3 ? 0.54 : -0.54) : 0; });
      body.position.y = moving ? Math.abs(Math.sin(walk)) * 0.12 : Math.abs(Math.sin(t * 3)) * 0.05;
      nodT = Math.max(0, nodT - dt);
      head.rotation.x = Math.sin((nodT / 0.3) * Math.PI) * 0.5;
      noseLight.intensity = rush ? 8 + Math.sin(t * 12) : 1.1 + 0.36 * Math.sin(t * 6);
      noseLight.distance = rush ? 4.5 : 2.4;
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
