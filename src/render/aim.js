import * as THREE from 'three';
import { worldYaw } from '../world/factory.js';
import { isHittable } from '../world/zoneState.js';
import { bombBounds, bombLandings } from '../weapons/giftBomb.js';
import { ornamentBounds } from '../weapons/ornament.js';
import { clampToBounds } from '../weapons/bounds.js';
import { lookFor } from '../weapons/looks.js';

export function createAimIndicator(scene, bounds) {
  const outlineMaterial = new THREE.LineBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(box), outlineMaterial);
  box.dispose();
  outline.renderOrder = 10;
  outline.visible = false;
  scene.add(outline);

  const ringGeo = new THREE.RingGeometry(0.92, 1, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMaterial = new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, toneMapped: false,
    clippingPlanes: [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), -bounds.minX),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), bounds.maxX),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -bounds.minZ),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), bounds.maxZ),
    ],
  });
  const rings = Array.from({ length: 3 }, () => {
    const ring = new THREE.Mesh(ringGeo, ringMaterial);
    ring.renderOrder = 9;
    ring.visible = false;
    scene.add(ring);
    return ring;
  });

  return (aim, game) => {
    const machine = aim && game.state.machines.get(aim.targetId);
    outline.visible = Boolean(machine);
    const locked = machine && !isHittable(game.state, machine);
    if (machine) {
      const { x, z, nx, ny, nz } = machine.def;
      outline.position.set(x, ny * 0.25, z);
      outline.rotation.y = worldYaw(machine.def);
      outline.scale.set(nx * 0.5 + 0.08, ny * 0.5 + 0.03, nz * 0.5 + 0.08);
      outlineMaterial.color.setHex(locked ? 0xff7676 : 0xffe071);
    }

    const isBomb = game.weaponId === 'bomb';
    const radius = isBomb ? game.stats.bombRadius : game.stats.ornRadius;
    let targets = [];
    if (aim && isBomb) {
      const area = bombBounds(bounds, lookFor(game.progress, 'bomb').scale);
      targets = bombLandings(game.rudolph.group.position, aim, game.stats.bombCount, area);
    }
    if (aim && game.weaponId === 'ornament') {
      const area = ornamentBounds(bounds, lookFor(game.progress, 'ornament').scale);
      targets = [clampToBounds(aim, area)];
    }
    ringMaterial.color.setHex(locked ? 0xff7676 : 0xffe071);
    rings.forEach((ring, i) => {
      const target = targets[i];
      ring.visible = Boolean(target);
      if (!target) return;
      ring.position.set(target.x, 0.04, target.z);
      ring.scale.setScalar(radius);
    });
  };
}
