import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Code-built, non-cube models for everything Rudolph can destroy.
// A part lives in a unit footprint box: x and z in [-0.5, 0.5], y in [0, 1]. The game scales the box to
// the object's nx*0.5 x ny*0.5 x nz*0.5 footprint, so what you see is exactly what you can hit.
// Part: { s: shape, m: material key, p: centre [x,y,z], d: full size [x,y,z], r?: rotation [x,y,z] }.
// Cylinders and cones run along y before rotation (d = [diameter, length, diameter]).

const H = Math.PI / 2;

/** @type {Record<string, Array<{s: string, m: string, p: number[], d: number[], r?: number[]}>>} */
export const MODELS = {
  machine: [ // packing machine
    { s: 'rbox', m: 'darkSteel', p: [0, 0.05, 0], d: [1, 0.1, 1] },
    { s: 'rbox', m: 'steel', p: [0, 0.45, 0], d: [0.9, 0.7, 0.88] },
    { s: 'rbox', m: 'accent', p: [0, 0.86, 0], d: [0.96, 0.12, 0.94] },
    { s: 'box', m: 'glowYellow', p: [0.05, 0.5, 0.445], d: [0.5, 0.22, 0.03] },
    { s: 'box', m: 'darkSteel', p: [0.46, 0.5, 0.15], d: [0.08, 0.32, 0.3] },
    { s: 'cyl', m: 'chrome', p: [0, 0.94, 0.1], d: [0.1, 0.9, 0.1], r: [0, 0, H] },
    { s: 'cyl', m: 'chrome', p: [0, 0.94, -0.15], d: [0.1, 0.9, 0.1], r: [0, 0, H] },
    { s: 'cyl', m: 'darkSteel', p: [-0.32, 0.96, -0.36], d: [0.12, 0.08, 0.12] },
  ],
  giftPile: [
    { s: 'rbox', m: 'giftRed', p: [-0.25, 0.21, -0.25], d: [0.46, 0.42, 0.46] },
    { s: 'rbox', m: 'giftGreen', p: [0.25, 0.21, -0.25], d: [0.46, 0.42, 0.46] },
    { s: 'rbox', m: 'giftBlue', p: [-0.25, 0.21, 0.25], d: [0.46, 0.42, 0.46] },
    { s: 'rbox', m: 'giftPurple', p: [0.25, 0.21, 0.25], d: [0.46, 0.42, 0.46] },
    { s: 'box', m: 'gold', p: [0, 0.215, -0.25], d: [0.96, 0.42, 0.07] },
    { s: 'box', m: 'gold', p: [0, 0.215, 0.25], d: [0.96, 0.42, 0.07] },
    { s: 'rbox', m: 'giftRed', p: [0.02, 0.62, 0.02], d: [0.52, 0.4, 0.52] },
    { s: 'box', m: 'gold', p: [0.02, 0.62, 0.02], d: [0.53, 0.41, 0.08] },
    { s: 'box', m: 'gold', p: [0.02, 0.62, 0.02], d: [0.08, 0.41, 0.53] },
    { s: 'sph', m: 'gold', p: [0.02, 0.86, 0.02], d: [0.2, 0.1, 0.2] },
  ],
  teddy: [
    { s: 'sph', m: 'fur', p: [-0.2, 0.09, 0.12], d: [0.3, 0.18, 0.34] },
    { s: 'sph', m: 'fur', p: [0.2, 0.09, 0.12], d: [0.3, 0.18, 0.34] },
    { s: 'sph', m: 'fur', p: [0, 0.38, 0], d: [0.72, 0.52, 0.66] },
    { s: 'sph', m: 'tan', p: [0, 0.38, 0.22], d: [0.4, 0.34, 0.2] },
    { s: 'sph', m: 'fur', p: [-0.4, 0.43, 0.05], d: [0.2, 0.32, 0.22] },
    { s: 'sph', m: 'fur', p: [0.4, 0.43, 0.05], d: [0.2, 0.32, 0.22] },
    { s: 'sph', m: 'fur', p: [0, 0.75, 0.02], d: [0.56, 0.4, 0.52] },
    { s: 'sph', m: 'fur', p: [-0.22, 0.91, 0], d: [0.18, 0.16, 0.12] },
    { s: 'sph', m: 'fur', p: [0.22, 0.91, 0], d: [0.18, 0.16, 0.12] },
    { s: 'sph', m: 'tan', p: [0, 0.71, 0.25], d: [0.22, 0.15, 0.16] },
    { s: 'sph', m: 'black', p: [-0.1, 0.8, 0.25], d: [0.06, 0.06, 0.04] },
    { s: 'sph', m: 'black', p: [0.1, 0.8, 0.25], d: [0.06, 0.06, 0.04] },
    { s: 'box', m: 'giftRed', p: [0, 0.57, 0.3], d: [0.3, 0.08, 0.06] },
  ],
  train: [
    { s: 'box', m: 'darkSteel', p: [0, 0.17, 0], d: [1, 0.1, 0.76] },
    { s: 'cyl', m: 'black', p: [-0.35, 0.12, 0.4], d: [0.24, 0.12, 0.24], r: [H, 0, 0] },
    { s: 'cyl', m: 'black', p: [0.3, 0.12, 0.4], d: [0.24, 0.12, 0.24], r: [H, 0, 0] },
    { s: 'cyl', m: 'black', p: [-0.35, 0.12, -0.4], d: [0.24, 0.12, 0.24], r: [H, 0, 0] },
    { s: 'cyl', m: 'black', p: [0.3, 0.12, -0.4], d: [0.24, 0.12, 0.24], r: [H, 0, 0] },
    { s: 'cyl', m: 'giftRed', p: [0.2, 0.45, 0], d: [0.5, 0.58, 0.5], r: [0, 0, H] },
    { s: 'rbox', m: 'giftRed', p: [-0.27, 0.5, 0], d: [0.38, 0.6, 0.7] },
    { s: 'box', m: 'black', p: [-0.27, 0.83, 0], d: [0.44, 0.06, 0.78] },
    { s: 'cyl', m: 'black', p: [0.36, 0.83, 0], d: [0.13, 0.22, 0.13] },
    { s: 'box', m: 'glowYellow', p: [-0.27, 0.6, 0.355], d: [0.2, 0.15, 0.02] },
    { s: 'cyl', m: 'gold', p: [0.49, 0.45, 0], d: [0.2, 0.02, 0.2], r: [0, 0, H] },
  ],
  robot: [
    { s: 'rbox', m: 'chrome', p: [-0.2, 0.15, 0], d: [0.22, 0.3, 0.4] },
    { s: 'rbox', m: 'chrome', p: [0.2, 0.15, 0], d: [0.22, 0.3, 0.4] },
    { s: 'rbox', m: 'steel', p: [0, 0.5, 0], d: [0.72, 0.42, 0.6] },
    { s: 'box', m: 'giftRed', p: [-0.13, 0.52, 0.305], d: [0.18, 0.14, 0.02] },
    { s: 'box', m: 'giftBlue', p: [0.13, 0.52, 0.305], d: [0.18, 0.14, 0.02] },
    { s: 'cyl', m: 'darkSteel', p: [-0.43, 0.5, 0], d: [0.13, 0.4, 0.13] },
    { s: 'cyl', m: 'darkSteel', p: [0.43, 0.5, 0], d: [0.13, 0.4, 0.13] },
    { s: 'rbox', m: 'chrome', p: [0, 0.84, 0], d: [0.44, 0.26, 0.44] },
    { s: 'box', m: 'glowYellow', p: [0, 0.86, 0.225], d: [0.3, 0.06, 0.02] },
    { s: 'box', m: 'gold', p: [0, 0.55, -0.37], d: [0.05, 0.24, 0.14] },
    { s: 'cyl', m: 'gold', p: [0, 0.55, -0.33], d: [0.06, 0.06, 0.06], r: [H, 0, 0] },
  ],
  castle: [
    { s: 'rbox', m: 'toyOrange', p: [0, 0.15, 0], d: [1, 0.3, 1] },
    { s: 'cyl', m: 'giftRed', p: [-0.28, 0.48, -0.28], d: [0.36, 0.66, 0.36] },
    { s: 'cone', m: 'giftBlue', p: [-0.28, 0.9, -0.28], d: [0.44, 0.2, 0.44] },
    { s: 'cyl', m: 'giftBlue', p: [0.28, 0.42, 0.28], d: [0.36, 0.54, 0.36] },
    { s: 'cone', m: 'giftRed', p: [0.28, 0.79, 0.28], d: [0.44, 0.2, 0.44] },
    { s: 'cyl', m: 'giftGreen', p: [0.28, 0.38, -0.28], d: [0.3, 0.46, 0.3] },
    { s: 'cone', m: 'toyYellow', p: [0.28, 0.7, -0.28], d: [0.36, 0.18, 0.36] },
    { s: 'box', m: 'black', p: [-0.1, 0.13, 0.49], d: [0.26, 0.22, 0.02] },
  ],
  sleigh: [
    { s: 'box', m: 'gold', p: [0, 0.04, -0.36], d: [0.96, 0.06, 0.08] },
    { s: 'box', m: 'gold', p: [0, 0.04, 0.36], d: [0.96, 0.06, 0.08] },
    { s: 'cyl', m: 'gold', p: [0.43, 0.14, -0.36], d: [0.14, 0.08, 0.14], r: [H, 0, 0] },
    { s: 'cyl', m: 'gold', p: [0.43, 0.14, 0.36], d: [0.14, 0.08, 0.14], r: [H, 0, 0] },
    { s: 'rbox', m: 'giftRed', p: [-0.05, 0.34, 0], d: [0.84, 0.4, 0.7] },
    { s: 'rbox', m: 'darkRed', p: [-0.38, 0.66, 0], d: [0.16, 0.36, 0.7] },
    { s: 'box', m: 'gold', p: [-0.05, 0.55, 0.355], d: [0.8, 0.04, 0.02] },
    { s: 'box', m: 'gold', p: [-0.05, 0.55, -0.355], d: [0.8, 0.04, 0.02] },
    { s: 'sph', m: 'sack', p: [-0.08, 0.66, 0], d: [0.42, 0.36, 0.42] },
  ],
  crane: [
    { s: 'rbox', m: 'darkSteel', p: [0, 0.05, 0], d: [1, 0.1, 1] },
    { s: 'box', m: 'hazard', p: [0, 0.48, 0], d: [0.24, 0.8, 0.24] },
    { s: 'box', m: 'hazard', p: [0.05, 0.92, 0], d: [0.9, 0.1, 0.22] },
    { s: 'rbox', m: 'hazard', p: [-0.08, 0.76, 0.22], d: [0.3, 0.22, 0.22] },
    { s: 'box', m: 'glass', p: [-0.08, 0.77, 0.335], d: [0.22, 0.12, 0.01] },
    { s: 'box', m: 'darkSteel', p: [-0.4, 0.92, 0], d: [0.18, 0.16, 0.3] },
    { s: 'cyl', m: 'black', p: [0.42, 0.71, 0], d: [0.02, 0.32, 0.02] },
    { s: 'box', m: 'darkSteel', p: [0.42, 0.53, 0], d: [0.12, 0.06, 0.08] },
  ],
  bellCrate: [
    { s: 'box', m: 'darkWood', p: [0, 0.04, 0], d: [1, 0.08, 1] },
    { s: 'rbox', m: 'wood', p: [0, 0.38, 0], d: [0.94, 0.6, 0.94] },
    { s: 'box', m: 'darkWood', p: [0, 0.38, 0.475], d: [0.94, 0.08, 0.02] },
    { s: 'box', m: 'darkWood', p: [0.475, 0.38, 0], d: [0.02, 0.08, 0.94] },
    { s: 'sph', m: 'gold', p: [-0.2, 0.8, -0.18], d: [0.3, 0.3, 0.3] },
    { s: 'sph', m: 'gold', p: [0.2, 0.78, 0.18], d: [0.26, 0.26, 0.26] },
    { s: 'sph', m: 'gold', p: [0.22, 0.79, -0.22], d: [0.22, 0.22, 0.22] },
  ],
  server: [
    { s: 'rbox', m: 'rack', p: [0, 0.5, 0], d: [0.94, 0.99, 0.94] },
    { s: 'box', m: 'black', p: [0, 0.5, 0.475], d: [0.8, 0.88, 0.02] },
    { s: 'box', m: 'glowGreen', p: [-0.15, 0.76, 0.49], d: [0.4, 0.03, 0.01] },
    { s: 'box', m: 'glowBlue', p: [0.1, 0.58, 0.49], d: [0.5, 0.03, 0.01] },
    { s: 'box', m: 'glowGreen', p: [-0.05, 0.4, 0.49], d: [0.55, 0.03, 0.01] },
    { s: 'box', m: 'glowBlue', p: [0.15, 0.22, 0.49], d: [0.35, 0.03, 0.01] },
    { s: 'cyl', m: 'chrome', p: [0.36, 0.5, 0.49], d: [0.03, 0.7, 0.02] },
  ],
  monitors: [
    { s: 'box', m: 'darkSteel', p: [0, 0.02, 0], d: [0.5, 0.04, 0.7] },
    { s: 'cyl', m: 'chrome', p: [0, 0.15, -0.05], d: [0.1, 0.24, 0.1] },
    { s: 'rbox', m: 'black', p: [0, 0.6, -0.05], d: [1, 0.74, 0.28] },
    { s: 'box', m: 'glowBlue', p: [-0.24, 0.6, 0.1], d: [0.44, 0.62, 0.02] },
    { s: 'box', m: 'glowCyan', p: [0.24, 0.6, 0.1], d: [0.44, 0.62, 0.02] },
  ],
  printer: [
    { s: 'rbox', m: 'white', p: [0, 0.3, -0.05], d: [1, 0.6, 0.86] },
    { s: 'box', m: 'steel', p: [0, 0.62, -0.05], d: [0.9, 0.06, 0.76] },
    { s: 'box', m: 'black', p: [0, 0.4, 0.38], d: [0.6, 0.06, 0.02] },
    { s: 'box', m: 'paper', p: [0, 0.2, 0.42], d: [0.5, 0.02, 0.15], r: [-0.4, 0, 0] },
    { s: 'box', m: 'giftRed', p: [-0.1, 0.21, 0.43], d: [0.2, 0.025, 0.03], r: [-0.4, 0, 0] },
    { s: 'box', m: 'glowGreen', p: [0.3, 0.52, 0.375], d: [0.2, 0.08, 0.02] },
    { s: 'cyl', m: 'darkSteel', p: [-0.32, 0.52, 0.375], d: [0.08, 0.02, 0.08], r: [H, 0, 0] },
  ],
  freezer: [
    { s: 'rbox', m: 'white', p: [0, 0.47, 0], d: [0.96, 0.92, 0.94] },
    { s: 'box', m: 'glass', p: [-0.1, 0.47, 0.475], d: [0.62, 0.72, 0.02] },
    { s: 'box', m: 'frost', p: [-0.1, 0.33, 0.488], d: [0.6, 0.2, 0.01] },
    { s: 'box', m: 'chrome', p: [0.3, 0.5, 0.485], d: [0.04, 0.4, 0.02] },
    { s: 'rbox', m: 'mint', p: [0, 0.96, 0], d: [0.96, 0.08, 0.94] },
    { s: 'box', m: 'glowBlue', p: [0.3, 0.84, 0.48], d: [0.12, 0.05, 0.02] },
  ],
  cargo: [
    { s: 'box', m: 'darkWood', p: [0, 0.05, 0], d: [1, 0.1, 1] },
    { s: 'rbox', m: 'wood', p: [0, 0.53, 0], d: [0.94, 0.84, 0.94] },
    { s: 'box', m: 'giftRed', p: [-0.22, 0.53, 0], d: [0.07, 0.86, 0.96] },
    { s: 'box', m: 'giftRed', p: [0.22, 0.53, 0], d: [0.07, 0.86, 0.96] },
    { s: 'box', m: 'paper', p: [0, 0.62, 0.48], d: [0.28, 0.2, 0.02] },
    { s: 'cyl', m: 'darkWood', p: [0, 0.06, 0], d: [0.12, 1, 0.12], r: [H, 0, 0] },
  ],
  guard: [ // patrol robot that slows Rudolph
    { s: 'cyl', m: 'black', p: [0, 0.08, 0], d: [0.9, 0.16, 0.9] },
    { s: 'rbox', m: 'hazard', p: [0, 0.42, 0], d: [0.76, 0.5, 0.72] },
    { s: 'box', m: 'black', p: [0, 0.42, 0.365], d: [0.6, 0.06, 0.01] },
    { s: 'rbox', m: 'chrome', p: [0, 0.79, 0], d: [0.46, 0.24, 0.46] },
    { s: 'box', m: 'glowRed', p: [0, 0.81, 0.235], d: [0.34, 0.07, 0.01] },
    { s: 'sph', m: 'glowYellow', p: [0, 0.95, 0], d: [0.14, 0.1, 0.14] },
  ],
  core: [ // main core of the control room
    { s: 'cyl', m: 'darkSteel', p: [0, 0.06, 0], d: [1, 0.12, 1] },
    { s: 'cyl', m: 'glowRed', p: [0, 0.48, 0], d: [0.42, 0.72, 0.42] },
    { s: 'box', m: 'chrome', p: [-0.36, 0.48, -0.36], d: [0.1, 0.74, 0.1] },
    { s: 'box', m: 'chrome', p: [0.36, 0.48, -0.36], d: [0.1, 0.74, 0.1] },
    { s: 'box', m: 'chrome', p: [-0.36, 0.48, 0.36], d: [0.1, 0.74, 0.1] },
    { s: 'box', m: 'chrome', p: [0.36, 0.48, 0.36], d: [0.1, 0.74, 0.1] },
    { s: 'cyl', m: 'accent', p: [0, 0.3, 0], d: [0.84, 0.06, 0.84] },
    { s: 'cyl', m: 'accent', p: [0, 0.66, 0], d: [0.84, 0.06, 0.84] },
    { s: 'sph', m: 'steel', p: [0, 0.9, 0], d: [0.7, 0.2, 0.7] },
  ],
};

/** Which model an object uses. */
export function modelKey(def) {
  return def.isCore ? 'core' : def.kind ?? 'machine';
}

/** One part's geometry, already placed inside the unit footprint box. */
export function partGeometry({ s, p, d, r }) {
  let g;
  if (s === 'rbox') {
    const radius = Math.min(d[0], d[1], d[2]) * 0.2;
    g = new RoundedBoxGeometry(d[0], d[1], d[2], 2, radius);
  } else {
    if (s === 'box') g = new THREE.BoxGeometry(1, 1, 1);
    else if (s === 'cyl') g = new THREE.CylinderGeometry(0.5, 0.5, 1, 18);
    else if (s === 'cone') g = new THREE.ConeGeometry(0.5, 1, 18);
    else if (s === 'sph') g = new THREE.SphereGeometry(0.5, 16, 12);
    else throw new Error(`unknown shape ${s}`);
    g.scale(d[0], d[1], d[2]);
  }
  if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])));
  g.translate(p[0], p[1], p[2]);
  // keep only the attributes every shape shares so the parts can be merged
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  return g.index ? g.toNonIndexed() : g;
}

const std = (color, o = {}) => ({ color, roughness: 0.55, metalness: 0, ...o });
/** Material looks (PBR). 'accent' takes each object's own accent colour. */
export const MATERIALS = {
  steel: std(0xb8c2c9, { metalness: 0.75, roughness: 0.38 }),
  chrome: std(0xe3e8ec, { metalness: 0.95, roughness: 0.18 }),
  darkSteel: std(0x3a4249, { metalness: 0.7, roughness: 0.5 }),
  rack: std(0x23292e, { metalness: 0.6, roughness: 0.45 }),
  accent: std(0xffffff, { metalness: 0.2, roughness: 0.4 }),
  black: std(0x15181b, { roughness: 0.6 }),
  white: std(0xeef1f3, { roughness: 0.35 }),
  paper: std(0xffffff, { roughness: 0.9 }),
  glass: std(0x1d3b4f, { metalness: 0.2, roughness: 0.08 }),
  frost: std(0xdff3ff, { roughness: 0.95 }),
  mint: std(0x9ed4bc, { roughness: 0.4 }),
  hazard: std(0xf2b01e, { metalness: 0.25, roughness: 0.45 }),
  gold: std(0xe0a526, { metalness: 0.9, roughness: 0.3 }),
  wood: std(0xa37a52, { roughness: 0.8 }),
  darkWood: std(0x6b4a2f, { roughness: 0.85 }),
  fur: std(0x8d5a2b, { roughness: 1 }),
  tan: std(0xd9b88c, { roughness: 0.95 }),
  sack: std(0x7a5a3a, { roughness: 1 }),
  giftRed: std(0xc62828, { roughness: 0.4 }),
  darkRed: std(0x7f1a1a, { roughness: 0.45 }),
  giftGreen: std(0x2e7d32, { roughness: 0.4 }),
  giftBlue: std(0x1f5fbf, { roughness: 0.4 }),
  giftPurple: std(0x7b2a9a, { roughness: 0.4 }),
  toyOrange: std(0xef7a1a, { roughness: 0.35 }),
  toyYellow: std(0xfbc02d, { roughness: 0.35 }),
  glowYellow: { color: 0xffd36a, glow: true },
  glowBlue: { color: 0x3fb8ff, glow: true },
  glowCyan: { color: 0x7ff3ff, glow: true },
  glowGreen: { color: 0x3dff8b, glow: true },
  glowRed: { color: 0xff3b3b, glow: true },
};

function makeMaterial(key) {
  const m = MATERIALS[key];
  if (m.glow) return new THREE.MeshBasicMaterial({ color: m.color, toneMapped: false });
  return new THREE.MeshStandardMaterial({ color: m.color, roughness: m.roughness, metalness: m.metalness });
}

/**
 * Draws every object as instanced, merged models: one InstancedMesh per (model, material).
 * show(def) places an object, move(id, x, z) follows a patrolling guard, hide(id) removes it when it bursts.
 */
export function createMachineModels(scene, defs) {
  const byModel = new Map();
  for (const def of defs) {
    const key = modelKey(def);
    if (!byModel.has(key)) byModel.set(key, []);
    byModel.get(key).push(def);
  }
  const materials = new Map();
  const matFor = (key) => {
    if (!materials.has(key)) materials.set(key, makeMaterial(key));
    return materials.get(key);
  };
  const meshes = []; // every InstancedMesh, for disposal/inspection
  const slots = new Map(); // id -> { meshes: InstancedMesh[], index, def }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const m4 = new THREE.Matrix4();
  const white = new THREE.Color(0xffffff);
  const tint = new THREE.Color();

  for (const [key, list] of byModel) {
    const groups = new Map();
    for (const part of MODELS[key]) {
      if (!groups.has(part.m)) groups.set(part.m, []);
      groups.get(part.m).push(partGeometry(part));
    }
    const modelMeshes = [];
    for (const [matKey, geos] of groups) {
      const mesh = new THREE.InstancedMesh(mergeGeometries(geos), matFor(matKey), list.length);
      for (const g of geos) g.dispose();
      mesh.castShadow = !MATERIALS[matKey].glow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.userData.material = matKey;
      list.forEach((def, i) => {
        mesh.setMatrixAt(i, zero);
        mesh.setColorAt(i, matKey === 'accent' ? tint.setHex(def.accent ?? 0xc62828) : white);
      });
      scene.add(mesh);
      meshes.push(mesh);
      modelMeshes.push(mesh);
    }
    list.forEach((def, index) => slots.set(def.id, { meshes: modelMeshes, index, def }));
  }

  function place(slot, x, z) {
    const { def } = slot;
    m4.makeScale(def.nx * 0.5, def.ny * 0.5, def.nz * 0.5).setPosition(x, 0, z);
    for (const mesh of slot.meshes) {
      mesh.setMatrixAt(slot.index, m4);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    meshes,
    show(def) {
      const slot = slots.get(def.id);
      if (slot) place(slot, def.x, def.z);
    },
    move(id, x, z) {
      const slot = slots.get(id);
      if (slot) place(slot, x, z);
    },
    hide(id) {
      const slot = slots.get(id);
      if (!slot) return;
      for (const mesh of slot.meshes) {
        mesh.setMatrixAt(slot.index, zero);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
