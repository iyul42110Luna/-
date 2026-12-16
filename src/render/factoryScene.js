import { parcel, wrapping, miniature } from './holidayBatches.js';
import * as THREE from 'three';
import { workshopMarkings } from './workshopMarkings.js';
import { BELT_HEIGHT, footprint } from '../world/zoneState.js';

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
  return parcel(parent,size,mat(color));
}

function signTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const signFont = '700 84px "Pretendard Variable"';
  function draw() {
    g.fillStyle = '#b71c1c';
    g.fillRect(0, 0, 1024, 192);
    g.strokeStyle = '#ffd54f';
    g.lineWidth = 12;
    g.strokeRect(12, 12, 1000, 168);
    g.fillStyle = '#fff';
    g.font = `${signFont}, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 512, 100, 944);
    tex.needsUpdate = true;
  }
  draw();
  if (document.fonts && !document.fonts.check(signFont, text)) {
    // Canvas textures need a redraw when the bundled font replaces the fallback.
    document.fonts.load(signFont, text).then(draw, () => {});
  }
  return tex;
}

// One repeated wall bay, with frosted panes and enamel panels below the sill.
function workshopWall(span) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 576;
  const ctx = canvas.getContext('2d');
  function panel(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  panel(0, 0, 512, 576, '#ffeac8');
  panel(0, 0, 512, 76, '#a92238');
  panel(0, 76, 512, 8, '#ffcd68');
  panel(0, 396, 512, 180, '#196359');
  for (let x = 0; x < 512; x += 32) panel(x, 396, 3, 180, '#104a43');
  panel(0, 388, 512, 10, '#ffc963');
  panel(0, 0, 24, 576, '#18483f');
  panel(4, 0, 7, 576, '#3a8276');
  panel(60, 115, 416, 246, '#ad7239');
  panel(65, 120, 406, 236, '#174446');
  const glass = ctx.createLinearGradient(0, 125, 0, 350);
  glass.addColorStop(0, '#72b6cf');
  glass.addColorStop(1, '#f5ffff');
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    panel(74 + 79 * i, 129 + 113 * j, 72, 105, glass);
  }
  panel(48, 361, 440, 10, '#fffafa');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = Math.round(span / 8);
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.34 });
}

const FLOOR_TINTS = [0xb6bcb9, 0xbdb6ad, 0xacb7b7, 0xb0c4d0, 0xc1b8a8, 0xaab7c5];

function concreteTexture() {
  const size = 256;
  let seed = 31;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x * 2 * Math.PI / size;
    const v = y * 2 * Math.PI / size;
    const mottling = Math.sin(3 * u + Math.cos(5 * v)) * Math.cos(2 * v - Math.sin(4 * u));
    const grain = Math.sin(12 * u + 9 * v) * Math.cos(16 * v - 7 * u);
    const value = Math.round(210 + 14 * mottling + 6 * grain + 35 * (random() - 0.5));
    const i = (y * size + x) * 4;
    pixels[i] = value + 2;
    pixels[i + 1] = value;
    pixels[i + 2] = value - 3;
    pixels[i + 3] = 255;
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function floorStripe(scene, width, x, z) {
  const stripe = box(scene, width, 0.012, 0.13, 0xe9ae30, x, 0.007, z);
  stripe.castShadow = false;
}

const BELT_ITEMS = {
  gift: (parent, n) => makeGift(parent, 0.7, wrapping[n % wrapping.length]),
  toy: (parent, n) => miniature(parent, ['teddy', 'bunny', 'panda'][n % 3]),
  bell: parent => miniature(parent, 'bell'),
  paper: (parent) => {
    const g = new THREE.Group();
    box(g, 0.7, 0.12, 0.9, 0xffffff, 0, -0.2, 0);
    box(g, 0.7, 0.12, 0.9, 0xeceff1, 0.05, -0.08, 0.04);
    parent.add(g);
    return g;
  },
};

const CARGO_GRAVITY = 22;
const CARGO_BOUNCE = 0.25;

export function dropCargo(item, dt) {
  const { mesh, floorY } = item;
  if (dt === 0 || (mesh.position.y === floorY && item.vy === 0)) return;
  mesh.position.y += (item.vy - CARGO_GRAVITY * dt / 2) * dt;
  mesh.rotation.y += dt * 2;
  item.vy -= CARGO_GRAVITY * dt;
  if (mesh.position.y > floorY) return;
  mesh.position.y = floorY;
  const rebound = -item.vy * CARGO_BOUNCE;
  item.vy = rebound > 0.7 ? rebound : 0;
}

/**
 * The whole factory: floors, back/left walls, low dividers, signs, conveyor cargo, a long
 * garland, and a sun whose shadow box follows the camera focus. Shutters have meshes for
 * their intact slats and separate debris source cells for the burst when a passage opens.
 */
export function buildFactoryScene(scene, factory) {
  const fb = factory.bounds;
  const D = fb.maxZ - fb.minZ;
  const cz = (fb.minZ + fb.maxZ) / 2;

  scene.background = new THREE.Color(0xb8d8e7);
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x3a4256, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3df, 1.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 90 });
  scene.add(sun, sun.target);

  const wallH = 9;
  const W = fb.maxX - fb.minX;
  const back = box(scene, W + 0.8, wallH, 0.4, 0x205648, (fb.minX + fb.maxX) / 2, wallH / 2, fb.minZ - 0.2);
  const left = box(scene, 0.4, wallH, D, 0x205648, fb.minX - 0.2, wallH / 2, cz);
  // Keep the narrow ends solid so a full window never wraps onto a corner.
  back.material = Array(6).fill(back.material);
  back.material[4] = workshopWall(W);
  left.material = Array(6).fill(left.material);
  left.material[0] = workshopWall(D);
  const steel = 0x41534f;
  const backBays = Math.max(1, Math.round(W / 8));
  const leftBays = Math.max(1, Math.round(D / 8));
  for (let i = 0; i <= backBays; i++) {
    const x = fb.minX + i * W / backBays;
    box(scene, 0.34, wallH, 0.44, steel, x, wallH / 2, fb.minZ - 0.09);
  }
  for (let i = 0; i < leftBays; i++) {
    const z = fb.maxZ - i * D / leftBays;
    box(scene, 0.44, wallH, 0.34, steel, fb.minX - 0.09, wallH / 2, z);
  }
  box(scene, W, 0.22, 0.42, steel, (fb.minX + fb.maxX) / 2, wallH - 0.28, fb.minZ - 0.06);

  for (const w of factory.walls) {
    box(scene, w.maxX - w.minX, 1.6, w.maxZ - w.minZ, 0x8d4b3a, (w.minX + w.maxX) / 2, 0.8, (w.minZ + w.maxZ) / 2);
  }

  const belts = [];
  const cargoBounds = new THREE.Box3();
  const concrete = concreteTexture();
  const floorMaps = new Map();
  for (const zone of factory.zones) {
    const { minX, maxX } = zone.bounds;
    const zw = maxX - minX;
    const zcx = (minX + maxX) / 2;
    const floor = box(scene, zw, 0.4, D, FLOOR_TINTS[zone.index % FLOOR_TINTS.length], zcx, -0.2, cz);
    floor.castShadow = false;
    if (!floorMaps.has(zw)) {
      const map = floorMaps.size === 0 ? concrete : concrete.clone();
      map.repeat.set(zw / 5, D / 5);
      floorMaps.set(zw, map);
    }
    const top = new THREE.MeshStandardMaterial({ color: floor.material.color, map: floorMaps.get(zw), roughness: 0.94 });
    floor.material = Array(6).fill(floor.material);
    floor.material[2] = top;
    floorStripe(scene, zw - 0.8, zcx, fb.maxZ - 1.0);
    workshopMarkings(scene, zone);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.25), new THREE.MeshBasicMaterial({ map: signTexture(zone.sign), toneMapped: false }));
    sign.position.set(zcx, 6.6, fb.minZ + 0.02);
    scene.add(sign);

    const lines = new Map();
    for (const def of zone.objects) {
      if (def.kind !== 'conveyor' || def.station) continue;
      if (!lines.has(def.line)) lines.set(def.line, []);
      lines.get(def.line).push(def);
    }
    for (const sections of lines.values()) addLine(zone, sections);
  }

  function addLine(zone, sections) {
    sections.sort((a, b) => a.x - b.x);
    const { minX: startX, maxX: firstEndX } = footprint(sections[0]);
    const { maxX: endX } = footprint(sections.at(-1));
    floorStripe(scene, endX - startX + 0.5, (endX + startX) / 2, footprint(sections[0]).maxZ + 0.35);
    const items = Array.from({ length: Math.round((endX - startX) / 2.6) }, (_, n) => {
      const mesh = BELT_ITEMS[zone.beltItem](scene, n);
      const floorY = -cargoBounds.setFromObject(mesh).min.y;
      return { mesh, floorY, vy: 0 };
    });
    belts.push({ startX, endX, sectionWidth: firstEndX - startX, sections, items, distance: 0 });
  }

  function sectionUnder(belt, x, machines) {
    const index = Math.floor((x - belt.startX) / belt.sectionWidth);
    return machines.get(belt.sections[index].id);
  }

  const bulbs = [];
  const bulbColors = [0xff544f, 0xffe3a2, 0x53db9e, 0xffcf70];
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

  const shutters = factory.gates.map(g => {
    const group = new THREE.Group();
    const depth = g.maxZ - g.minZ;
    for (let j = 0; j < 6; j++) {
      box(group, g.maxX - g.minX, 0.24, depth, j % 2 ? 0xffedcf : 0xc62828, 0, j * 0.25 + 0.125, 0);
    }
    group.position.set((g.minX + g.maxX) / 2, 0, (g.minZ + g.maxZ) / 2);
    scene.add(group);
    return group;
  });
  const SUN_OFFSET = new THREE.Vector3(10, 22, 14);

  return {
    hemi,
    sun,
    /** Garland bulb meshes (the factory alarm switches some of them off). */
    bulbs,
    setGateClosed(i, closed) { shutters[i].visible = closed; },
    /** Sheet metal debris source cells for gate i, in world space. */
    gateBlocks(i) {
      const g = factory.gates[i];
      const x = (g.minX + g.maxX) / 2;
      const out = [];
      for (let z = g.minZ + 0.25, k = 0; z < g.maxZ; z += 0.5, k++) {
        for (let j = 0; j < 3; j++) out.push({ x, y: 0.25 + j * 0.5, z, color: (k + j) % 2 ? 0xffedcf : 0xc62828, shape: 'sheet' });
      }
      return out;
    },
    resetBelts(machines) {
      for (const belt of belts) {
        const { startX, endX, sections, items } = belt;
        items.forEach((item, n) => {
          const x = startX + (n + 0.5) * (endX - startX) / items.length;
          item.vy = 0;
          item.mesh.rotation.y = 0;
          item.mesh.position.set(x, BELT_HEIGHT + item.floorY, sections[0].z);
          item.mesh.visible = sectionUnder(belt, x, machines).alive;
        });
        belt.distance = 0;
      }
    },
    update(dt, t, focus, machines, drive) {
      for (const belt of belts) {
        // One motor per line. A missing section stops the other rollers immediately.
        const running = belt.sections.every(({ id }) => machines.get(id).alive);
        const travel = dt * 1.6;
        if (running && dt > 0) {
          belt.distance += travel;
          for (const section of belt.sections) drive?.setDistance(section.id, belt.distance);
        }
        for (const item of belt.items) {
          const { mesh } = item;
          if (!mesh.visible) continue;
          if (running) {
            const x = mesh.position.x + travel;
            mesh.position.x = x < belt.endX - 0.25 ? x : belt.startX + 0.25;
          } else if (!sectionUnder(belt, mesh.position.x, machines).alive) {
            dropCargo(item, dt);
          }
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
