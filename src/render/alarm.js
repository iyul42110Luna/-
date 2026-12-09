import * as THREE from 'three';
import { alarmState, litCount } from '../systems/alarm.js';

const BEACON_Y = 3.6;
const SPIN = 5; // rad/s

/**
 * Factory alarm: two red beacons on each zone's back wall start spinning once the zone is half wrecked,
 * and that zone's garland bulbs go dark in step with its destruction.
 * No new lights are ever added (that would recompile every shader mid-game): beacons are emissive blocks
 * with a transparent beam mesh, all built up front and only shown/hidden.
 */
export function createAlarm(scene, factory, bulbs) {
  const housingGeo = new THREE.BoxGeometry(0.7, 0.5, 0.4);
  const housingOff = new THREE.MeshStandardMaterial({ color: 0x5a1414 });
  const housingOn = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 1.6 });
  const beamGeo = new THREE.ConeGeometry(1.2, 5, 12, 1, true);
  beamGeo.translate(0, -2.5, 0);
  beamGeo.rotateX(-Math.PI / 2); // tip at the beacon, pointing along +z
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xff3030, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
  });
  const offMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a });

  const z = factory.bounds.minZ + 0.4;
  const zones = factory.zones.map((zone) => {
    const housings = [];
    const beams = [];
    for (const x of [zone.bounds.minX + 8, zone.bounds.maxX - 8]) {
      const h = new THREE.Mesh(housingGeo, housingOff);
      h.position.set(x, BEACON_Y, z);
      scene.add(h);
      housings.push(h);
      const pivot = new THREE.Group();
      pivot.position.set(x, BEACON_Y, z + 0.2);
      pivot.add(new THREE.Mesh(beamGeo, beamMat));
      pivot.visible = false;
      scene.add(pivot);
      beams.push(pivot);
    }
    return { housings, beams };
  });

  // bulbs grouped by zone (x position; anything left of zone 0 — the side wall — counts as zone 0)
  const zoneOf = (x) => {
    for (const zn of factory.zones) if (x < zn.bounds.maxX) return zn.index;
    return factory.zones.length - 1;
  };
  const byZone = factory.zones.map(() => []);
  for (const b of bulbs) byZone[zoneOf(b.position.x)].push({ mesh: b, on: b.material });

  let lastZone = -1;
  let lastLit = -1;
  let spin = 0;

  function relight(i) {
    for (const b of byZone[i] ?? []) b.mesh.material = b.on;
  }

  return {
    zones,
    /** @param {number} dt @param {number} zoneIndex the zone Rudolph is in @param {number} ratio its destruction ratio */
    update(dt, zoneIndex, ratio) {
      const st = alarmState(ratio);
      if (zoneIndex !== lastZone) {
        if (lastZone >= 0) relight(lastZone);
        lastZone = zoneIndex;
        lastLit = -1;
      }
      const list = byZone[zoneIndex] ?? [];
      const lit = litCount(list.length, st.litFraction);
      if (lit !== lastLit) {
        list.forEach((b, i) => { b.mesh.material = i < lit ? b.on : offMat; });
        lastLit = lit;
      }
      spin += dt * SPIN;
      zones.forEach((zn, i) => {
        const on = st.on && i === zoneIndex;
        for (const h of zn.housings) h.material = on ? housingOn : housingOff;
        zn.beams.forEach((p, k) => {
          p.visible = on;
          if (on) p.rotation.y = spin + k * Math.PI;
        });
      });
    },
  };
}
