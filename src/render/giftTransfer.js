import * as THREE from 'three';
import { makeGift, dropCargo, mat } from './factoryScene.js';

import { wrapping as wrappers } from './holidayBatches.js';

const smooth = (p, a, b) => {
  const u = THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// A single parcel travels through the station. The wrist and load share one pose.
export function createTransfer(scene, slot, drive) {
  const { def, index, meshes } = slot;
  const mesh = makeGift(scene, 0.64, wrappers[index % wrappers.length]);
  mesh.name = def.id + '-parcel';
  mesh.visible = false;
  const cargo = { mesh, floorY: 0.3264, vy: 0 };
  const transform = new THREE.Matrix4();
  const pitch = new THREE.Matrix4();
  const offset = new THREE.Matrix4();
  let phase, cycles, wrapper, support, falling, hidden = true;
  const inlet = def.inSeam ?? def.x - 4.15;
  const outlet = def.outSeam ?? def.x + 4.15;

  function pose() {
    const p = phase;
    const arrival = smooth(p, 0, 0.16);
    const departure = smooth(p, 0.69, 1);
    // A joined pair shares a motor, including when the gift is on the far half.
    const joined = cycles * 2 + arrival + departure;
    drive?.setDistance(def.input, (def.inSeam == null ? cycles + arrival : joined) * (def.x - 3 - inlet));
    drive?.setDistance(def.output, (def.outSeam == null ? cycles + departure : joined) * (outlet - def.x - 3));
    const turn = smooth(p, 0.28, 0.55) - smooth(p, 0.75, 0.99);
    const lift = 1 - smooth(p, 0.09, 0.17) + smooth(p, 0.22, 0.3)
      - smooth(p, 0.53, 0.61) + smooth(p, 0.68, 0.76);
    const closed = smooth(p, 0.17, 0.22) - smooth(p, 0.61, 0.67);
    const yaw = Math.PI * (1 - turn);
    const rise = 0.19 + 1.12 * lift;
    const length = Math.hypot(3, 0.19);
    const reach = Math.sqrt(length ** 2 - rise ** 2);
    const x = def.x + Math.cos(yaw) * reach;
    const z = def.z + Math.sin(yaw) * reach;
    const y = 2.22 + rise;
    pitch.makeRotationZ(Math.atan2(rise, reach));
    for (const part of meshes) {
      const joint = part.userData.joint;
      if (!joint) continue;
      transform.makeRotationY(-yaw);
      if (joint === 'boom') {
        // The model's local beam spans x = -0.26 .. 0.27 at elbow height.
        transform.setPosition(def.x, 2.22, def.z).multiply(pitch);
        transform.multiply(offset.makeScale(length / 0.53, 3, 2));
        transform.multiply(offset.makeTranslation(0.26, -0.74, 0));
      } else {
        const side = joint === 'left' ? -1 : joint === 'right' ? 1 : 0;
        transform.setPosition(x, y, z).multiply(offset.makeScale(3, 3, 2));
        transform.multiply(offset.makeTranslation(-0.27 + side * (0.064 - closed * 0.051), -0.74, 0));
      }
      part.setMatrixAt(index, transform);
      part.instanceMatrix.needsUpdate = true;
    }
    mesh.visible = true;
    support = p < 0.22 ? def.input : p >= 0.61 ? def.output : null;
    if (support) {
      const input = support === def.input;
      const from = input ? inlet : def.x + 3;
      const to = input ? def.x - 3 : outlet;
      const progress = input ? arrival : departure;
      mesh.position.set(THREE.MathUtils.lerp(from, to, progress), 1.51, def.z);
      mesh.rotation.y = 0;
    } else {
      mesh.position.set(x, y - 0.9, z);
      mesh.rotation.y = -yaw;
    }
    // At the cycle boundary the next station draws the parcel at this same seam.
    const enter = def.inSeam == null ? smooth(p, 0, 0.045) : 1;
    const exit = def.outSeam == null ? smooth(p, 0.94, 1) : 0;
    mesh.scale.setScalar(enter - exit);
  }

  return {
    reset() {
      hidden = falling = false;
      cargo.vy = 0;
      phase = 0.1;
      cycles = 0;
      wrapper = index % wrappers.length;
      mesh.children[0].material = mat(wrappers[wrapper]);
      pose();
    },
    hide() { hidden = true; },
    clear() { mesh.visible = false; },
    update(dt, machines, stopped) {
      const alive = id => !machines || machines.get(id)?.alive;
      if (stopped || hidden || !alive(def.input) || !alive(def.output)) {
        if (!mesh.visible) return;
        // Stop the station. A supported parcel stays on its belt until that belt breaks.
        if (support ? !alive(support) : hidden || !alive(def.input) || !alive(def.output)) falling = true;
        if (falling) {
          cargo.floorY = 0.3264 * mesh.scale.x;
          dropCargo(cargo, dt);
        }
        return;
      }
      if (dt > 0) {
        phase += dt / 5;
        if (phase >= 1) {
          cycles += Math.floor(phase);
          wrapper = THREE.MathUtils.euclideanModulo(wrapper - Math.floor(phase), wrappers.length);
          mesh.children[0].material = mat(wrappers[wrapper]);
          phase %= 1;
        }
        pose();
      }
    },
  };
}
