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

/** Floor, walls, sign, garland lights and the conveyor with moving gifts. */
export function buildFactoryScene(scene, zone) {
  const { minX, maxX, minZ, maxZ } = zone.bounds;
  const W = maxX - minX;
  const D = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  scene.background = new THREE.Color(0x1b2440);
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x3a4256, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(cx + 10, 22, cz + 14);
  sun.target.position.set(cx, 0, cz);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
  scene.add(sun, sun.target);

  const floor = box(scene, W, 0.4, D, 0x8e9aab, cx, -0.2, cz);
  floor.castShadow = false;
  const grid = new THREE.GridHelper(W, W, 0x6f7b8c, 0x6f7b8c);
  grid.scale.z = D / W;
  grid.position.set(cx, 0.01, cz);
  scene.add(grid);

  const wallH = 9;
  box(scene, W + 0.8, wallH, 0.4, 0x6b3f36, cx, wallH / 2, minZ - 0.2);
  box(scene, 0.4, wallH, D, 0x5e3830, minX - 0.2, wallH / 2, cz);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 2.25),
    new THREE.MeshBasicMaterial({ map: signTexture('SANTA GIFT FACTORY') }),
  );
  sign.position.set(cx, 6.6, minZ + 0.02);
  scene.add(sign);

  const bulbs = [];
  const bulbColors = [0xff3b3b, 0x3bff6b, 0xffd23b, 0x3bb7ff];
  const bulbGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const addBulb = (x, y, z, n) => {
    const col = bulbColors[n % 4];
    const m = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1 }));
    m.position.set(x, y, z);
    scene.add(m);
    bulbs.push(m);
  };
  let n = 0;
  for (let x = minX + 0.5; x <= maxX; x += 1.05) addBulb(x, 8.2 + Math.sin(n * 0.9) * 0.15, minZ + 0.1, n++);
  for (let z = minZ + 0.5; z <= maxZ; z += 1.05) addBulb(minX + 0.1, 8.2 + Math.sin(n * 0.9) * 0.15, z, n++);

  const beltZ = zone.conveyorZ;
  const beltLen = W - 4;
  box(scene, beltLen, 0.45, 1.7, 0x2b2b2b, cx, 1.0, beltZ);
  for (let x = cx - beltLen / 2 + 1; x < cx + beltLen / 2; x += 4.5) box(scene, 0.3, 0.8, 1.2, 0x555555, x, 0.4, beltZ);
  const giftColors = [0xd32f2f, 0x2e7d32, 0x1565c0, 0x8e24aa];
  const gifts = [];
  for (let i = 0; i < 14; i++) {
    const g = makeGift(scene, 0.7, giftColors[i % 4]);
    g.position.set(cx - beltLen / 2 + 0.5 + i * (beltLen / 14), 1.58, beltZ);
    gifts.push(g);
  }

  return {
    hemi,
    sun,
    update(dt, t) {
      for (const g of gifts) {
        g.position.x += dt * 1.6;
        if (g.position.x > cx + beltLen / 2 - 0.4) g.position.x -= beltLen - 0.8;
      }
      bulbs.forEach((b, i) => {
        b.material.emissiveIntensity = 0.4 + 1.2 * (0.5 + 0.5 * Math.sin(t * 4 + i * 1.7));
      });
    },
  };
}
