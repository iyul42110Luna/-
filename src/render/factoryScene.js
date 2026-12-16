import * as THREE from 'three';

const matCache = new Map();
export function mat(color, emissive = 0) {
  const key = `${color}:${emissive}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color, roughness: 0.7, emissive: emissive ? color : 0x000000, emissiveIntensity: emissive,
    }));
  }
  return matCache.get(key);
}

// Geometries are shared by size so short-lived objects (gift bombs, cutscene props) never leak GPU buffers.
const geoCache = new Map();
function boxGeo(w, h, d) {
  const key = `${w}|${h}|${d}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}

export function box(parent, w, h, d, color, x, y, z, emissive = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat(color, emissive));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function makeGift(parent, size, color) {
  const g = new THREE.Group();
  box(g, size, size, size, color, 0, 0, 0);
  box(g, size * 1.02, size * 1.02, size * 0.18, 0xffd54f, 0, 0, 0);
  box(g, size * 0.18, size * 1.02, size * 1.02, 0xffd54f, 0, 0, 0);
  parent.add(g);
  return g;
}

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#b71c1c';
  g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 12;
  g.strokeRect(12, 12, 1000, 168);
  g.fillStyle = '#fff';
  g.font = 'bold 84px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const FLOOR_TINTS = [0x8e9aab, 0x9a9488, 0x8c99a0, 0x9dbdce, 0x99947b, 0x8a8fa6];
const BELT_ITEMS = {
  gift: (parent, n) => makeGift(parent, 0.7, [0xd32f2f, 0x2e7d32, 0x1565c0, 0x8e24aa][n % 4]),
  toy: (parent, n) => {
    const g = new THREE.Group();
    const c = [0xef6c00, 0xfbc02d, 0x1565c0, 0xc62828][n % 4];
    box(g, 0.6, 0.6, 0.6, c, 0, 0, 0);
    box(g, 0.3, 0.3, 0.3, [0xfbc02d, 0x2e7d32, 0xc62828, 0x1565c0][n % 4], 0, 0.45, 0);
    parent.add(g);
    return g;
  },
  bell: (parent) => {
    const g = new THREE.Group();
    box(g, 0.5, 0.45, 0.5, 0xffc107, 0, 0, 0);
    box(g, 0.3, 0.2, 0.3, 0xffc107, 0, 0.32, 0);
    box(g, 0.14, 0.14, 0.14, 0x6d4c41, 0, -0.28, 0);
    parent.add(g);
    return g;
  },
  paper: (parent) => {
    const g = new THREE.Group();
    box(g, 0.7, 0.12, 0.9, 0xffffff, 0, -0.2, 0);
    box(g, 0.7, 0.12, 0.9, 0xeceff1, 0.05, -0.08, 0.04);
    parent.add(g);
    return g;
  },
};

/**
 * The whole factory: floors, back/left walls, low dividers, one sign and one belt per zone, a long
 * garland, and a sun whose shadow box follows the camera focus. Shutter gates are block-built
 * (see gateBlocks) so they can burst like everything else.
 */
export function buildFactoryScene(scene, factory) {
  const fb = factory.bounds;
  const D = fb.maxZ - fb.minZ;
  const cz = (fb.minZ + fb.maxZ) / 2;

  scene.background = new THREE.Color(0x1b2440);
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x3a4256, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 90 });
  scene.add(sun, sun.target);

  const wallH = 9;
  const W = fb.maxX - fb.minX;
  box(scene, W + 0.8, wallH, 0.4, 0x6b3f36, (fb.minX + fb.maxX) / 2, wallH / 2, fb.minZ - 0.2);
  box(scene, 0.4, wallH, D, 0x5e3830, fb.minX - 0.2, wallH / 2, cz);

  for (const w of factory.walls) {
    box(scene, w.maxX - w.minX, 1.6, w.maxZ - w.minZ, 0x8d4b3a, (w.minX + w.maxX) / 2, 0.8, (w.minZ + w.maxZ) / 2);
  }

  const belts = [];
  for (const zone of factory.zones) {
    const { minX, maxX } = zone.bounds;
    const zw = maxX - minX;
    const zcx = (minX + maxX) / 2;
    const floor = box(scene, zw, 0.4, D, FLOOR_TINTS[zone.index % FLOOR_TINTS.length], zcx, -0.2, cz);
    floor.castShadow = false;
    const grid = new THREE.GridHelper(zw, zw, 0x6f7b8c, 0x6f7b8c);
    grid.scale.z = D / zw;
    grid.position.set(zcx, 0.01, cz);
    scene.add(grid);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.25), new THREE.MeshBasicMaterial({ map: signTexture(zone.sign) }));
    sign.position.set(zcx, 6.6, fb.minZ + 0.02);
    scene.add(sign);

    const d = factory.decor[zone.index];
    const beltLen = d.maxX - d.minX;
    const bcx = (d.minX + d.maxX) / 2;
    const beltZ = (d.minZ + d.maxZ) / 2;
    box(scene, beltLen, 0.45, 1.7, 0x2b2b2b, bcx, 1.0, beltZ);
    for (let x = d.minX + 1; x < d.maxX; x += 4.5) box(scene, 0.3, 0.8, 1.2, 0x555555, x, 0.4, beltZ);
    const items = [];
    for (let n = 0; n < 14; n++) {
      const item = BELT_ITEMS[zone.beltItem](scene, n);
      item.position.set(d.minX + 0.5 + n * (beltLen / 14), 1.58, beltZ);
      items.push(item);
    }
    belts.push({ d, beltLen, items });
  }

  const bulbs = [];
  const bulbColors = [0xff3b3b, 0x3bff6b, 0xffd23b, 0x3bb7ff];
  const bulbGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const bulbMats = bulbColors.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1 }));
  let n = 0;
  const addBulb = (x, y, z) => {
    const m = new THREE.Mesh(bulbGeo, bulbMats[n % 4]);
    m.position.set(x, y, z);
    scene.add(m);
    bulbs.push(m);
    n++;
  };
  for (let x = fb.minX + 0.5; x <= fb.maxX; x += 1.05) addBulb(x, 8.2 + Math.sin(n * 0.9) * 0.15, fb.minZ + 0.1);
  for (let z = fb.minZ + 0.5; z <= fb.maxZ; z += 1.05) addBulb(fb.minX + 0.1, 8.2 + Math.sin(n * 0.9) * 0.15, z);

  const SUN_OFFSET = new THREE.Vector3(10, 22, 14);

  return {
    hemi,
    sun,
    /** Garland bulb meshes (the factory alarm switches some of them off). */
    bulbs,
    /** Candy-cane shutter blocks for gate i, in world space. */
    gateBlocks(i) {
      const g = factory.gates[i];
      const x = (g.minX + g.maxX) / 2;
      const out = [];
      for (let z = g.minZ + 0.25, k = 0; z < g.maxZ; z += 0.5, k++) {
        for (let j = 0; j < 3; j++) out.push({ x, y: 0.25 + j * 0.5, z, color: (k + j) % 2 ? 0xffffff : 0xd32f2f });
      }
      return out;
    },
    update(dt, t, focus) {
      for (const { d, beltLen, items } of belts) {
        for (const it of items) {
          it.position.x += dt * 1.6;
          if (it.position.x > d.maxX - 0.4) it.position.x -= beltLen - 0.8;
        }
      }
      // garland: only 4 shared materials, so the twinkle is per colour group (cheap with ~190 bulbs)
      bulbMats.forEach((m, i) => { m.emissiveIntensity = 0.4 + 1.2 * (0.5 + 0.5 * Math.sin(t * 4 + i * 1.7)); });
      if (focus) {
        sun.position.copy(focus).add(SUN_OFFSET);
        sun.target.position.copy(focus);
      }
    },
  };
}
