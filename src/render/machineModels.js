import { holidayBatches, contactShadows, facingGroups, facingMesh } from './holidayBatches.js';
import { createTransfer } from './giftTransfer.js';
import { createBeltDrive } from './beltDrive.js';
import { createImpactDamage } from './impactDamage.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHAPTER_MODELS } from './chapterModels.js';

// Code-built, non-cube models for everything Rudolph can destroy.
// A part lives in a unit footprint box: x and z in [-0.5, 0.5], y in [0, 1]. The game scales the box to
// the object's nx*0.5 x ny*0.5 x nz*0.5 footprint, so what you see is exactly what you can hit.
// Part: { s: shape, m: material key, p: centre [x,y,z], d: full size [x,y,z], r?: rotation [x,y,z] }.
// Cylinders and cones run along y before rotation (d = [diameter, length, diameter]).

const H = Math.PI / 2;

/** @type {Record<string, Array<{s: string, m: string, p: number[], d: number[], r?: number[]}>>} */
export const MODELS = {
  ...CHAPTER_MODELS,
  robotArm: [
    { s: 'rbox', m: 'darkSteel', p: [0, 0.055, 0], d: [0.62, 0.11, 0.88] },
    { s: 'cyl', m: 'hazard', p: [0, 0.15, 0], d: [0.44, 0.1, 0.66] },
    { s: 'cyl', m: 'darkSteel', p: [0, 0.21, 0], d: [0.37, 0.055, 0.55] },
    { s: 'rbox', m: 'toyOrange', p: [0, 0.51, 0], d: [0.19, 0.52, 0.29] },
    { s: 'rbox', m: 'chrome', p: [0, 0.51, 0.15], d: [0.047, 0.38, 0.03] },
    ...[[0, 0.28], [0, 0.74]].flatMap(([x, y]) => [
      { s: 'cyl', m: 'darkSteel', p: [x, y, 0], d: [0.245, 0.41, 0.245], r: [H, 0, 0] },
      { s: 'cyl', m: 'hazard', p: [x, y, 0], d: [0.17, 0.44, 0.17], r: [H, 0, 0] },
      { s: 'cyl', m: 'chrome', p: [x, y, 0], d: [0.085, 0.46, 0.085], r: [H, 0, 0] },
    ]),
    { joint: 'boom', s: 'rbox', m: 'toyOrange', p: [0.005, 0.74, 0], d: [0.53, 0.14, 0.22] },
    { joint: 'boom', s: 'cyl', m: 'chrome', p: [0.02, 0.83, 0], d: [0.04, 0.38, 0.06], r: [0, 0, H] },
    { joint: 'wrist', s: 'cyl', m: 'darkSteel', p: [0.27, 0.74, 0], d: [0.17, 0.26, 0.17], r: [H, 0, 0] },
    { joint: 'wrist', s: 'cyl', m: 'glowCyan', p: [0.27, 0.74, 0.135], d: [0.08, 0.025, 0.08], r: [H, 0, 0] },
    { joint: 'wrist', s: 'rbox', m: 'hazard', p: [0.27, 0.64, 0], d: [0.29, 0.085, 0.21] },
    ...[-1, 1].flatMap(side => {
      const joint = side < 0 ? 'left' : 'right';
      return [
        { joint, s: 'box', m: 'darkSteel', p: [0.27 + side * 0.12, 0.53, 0], d: [0.045, 0.16, 0.14] },
        { joint, s: 'box', m: 'chrome', p: [0.27 + side * 0.095, 0.45, 0], d: [0.095, 0.044, 0.14] },
      ];
    }),
  ],
  machine: [ // rotary gift sealer
    { s: 'cyl', m: 'darkSteel', p: [0,.056,0], d: [.98,.112,.98] },
    { s: 'cyl', m: 'hazard', p: [0,.121,0], d: [.91,.038,.91] },
    { s: 'cyl', m: 'accent', p: [0,.32,0], d: [.84,.37,.84] },
    { s: 'cyl', m: 'steel', p: [0,.53,0], d: [.96,.068,.96] },
    { s: 'cyl', m: 'darkSteel', p: [0,.588,0], d: [.72,.05,.72] },
    { s: 'cyl', m: 'hazard', p: [0,.31,.416], d: [.234,.06,.234], r: [H,0,0] },
    { s: 'cyl', m: 'glowYellow', p: [0,.31,.451], d: [.155,.033,.155], r: [H,0,0] },
    ...[-1,1].flatMap(s => [
      { s: 'cyl', m: 'chrome', p: [s*.365,.71,0], d: [.075,.328,.075] },
      { s: 'cyl', m: 'accent', p: [0,.71,s*.121], d: [.191,.65,.191], r: [0,0,H] },
      { s: 'cyl', m: 'hazard', p: [s*.365,.915,0], d: [.12,.112,.12] },
    ]),
    { s: 'rbox', m: 'darkSteel', p: [0,.856,0], d: [.869,.085,.302] },
  ],
  conveyor: [
    { s: 'box', m: 'conveyorFrame', p: [0, 0.62, 0], d: [1, 0.18, 0.78] },
    ...[-1, 1].flatMap((side) => [
      { s: 'box', m: 'accent', p: [0, 0.68, side * 0.43], d: [1, 0.24, 0.07] },
      { s: 'box', m: 'hazard', p: [0, 0.8, side * 0.43], d: [1, 0.035, 0.075] },
      { s: 'rbox', m: 'conveyorLeg', p: [0, 0.31, side * 0.32], d: [0.065, 0.58, 0.13] },
      { s: 'box', m: 'conveyorFrame', p: [0, 0.05, side * 0.32], d: [0.11, 0.1, 0.21] },
    ]),
    { s: 'box', m: 'roller', p: [0, 0.72, 0], d: [1, 0.04, 0.79] },
    { s: 'rbox', m: 'conveyorFrame', p: [0, 0.51, 0.39], d: [0.18, 0.25, 0.2] },
    { s: 'cyl', m: 'glowYellow', p: [0.052, 0.5, 0.494], d: [0.023, 0.01, 0.066], r: [H, 0, 0] },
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
  return def.isCore ? 'core' : def.model ?? def.kind ?? 'machine';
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
  conveyorFrame: std(0x205648, { metalness: 0.12 }),
  conveyorLeg: std(0xffedcf, { metalness: 0.12 }),
  roller: std(0xc4d9d7, { metalness: 0.38, roughness: 0.36 }),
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
  const shadows = contactShadows(scene,defs);
  const animations = [];
  let plushIndex = 0;
  for (const def of defs) {
    const key = def.kind === 'teddy' ? ['teddy','bunny','panda'][plushIndex++ % 3] : modelKey(def);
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
  const rotation = new THREE.Matrix4();
  const white = new THREE.Color(0xffffff);
  const tint = new THREE.Color();

  const corner = new THREE.Vector3();

  for (const [key, list] of byModel) {
    if (key === 'conveyor') {
      // Cull distant chapters without changing the order of the shared belt drive.
      for (const zone of new Set(list.map(d => d.zone))) {
        holidayBatches(key,list.filter(d => d.zone === zone),scene,slots,meshes,animations);
      }
      continue;
    }
    if (holidayBatches(key,list,scene,slots,meshes,animations)) continue;
    const variants = facingGroups(list).map(defs => {
      const modelMeshes = [];
      defs.forEach((def, index) => slots.set(def.id, { meshes: modelMeshes, index, def }));
      return { defs, modelMeshes };
    });
    const groups = new Map();
    for (const part of MODELS[key]) {
      const batch = part.m + '/' + (part.joint ?? '');
      if (!groups.has(batch)) groups.set(batch, { matKey: part.m, joint: part.joint, geos: [] });
      groups.get(batch).geos.push(partGeometry(part));
    }
    // A stationary batch has fixed bounds even when individual instances appear or disappear.
    // Guards can leave their original footprints, so their batch is always eligible to draw.
    let sphere = null;
    if (key !== 'guard') {
      const bounds = new THREE.Box3();
      for (const { x, z, nx, ny, nz } of list) {
        bounds.expandByPoint(corner.set(x - nx * 0.25, 0, z - nz * 0.25));
        bounds.expandByPoint(corner.set(x + nx * 0.25, ny * 0.5, z + nz * 0.25));
      }
      sphere = bounds.getBoundingSphere(new THREE.Sphere());
    }
    for (const { matKey, joint, geos } of groups.values()) {
      const geometry = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      for (const { defs, modelMeshes } of variants) {
        const mesh = facingMesh(geometry, matFor(matKey), defs, sphere);
        mesh.castShadow = !MATERIALS[matKey].glow;
        mesh.receiveShadow = true;
        mesh.frustumCulled = sphere !== null;
        mesh.userData.material = matKey;
        mesh.userData.joint = joint;
        defs.forEach((def, i) => {
          mesh.setMatrixAt(i, zero);
          mesh.setColorAt(i, matKey === 'accent' ? tint.setHex(def.accent ?? 0xc62828) : white);
        });
        scene.add(mesh);
        meshes.push(mesh);
        modelMeshes.push(mesh);
      }
    }
  }

  function place(slot, x, z) {
    const { def } = slot;
    slot.x = x;
    slot.z = z;
    shadows.place(def,x,z);
    // The batch reflection must not move the object's world-space anchor.
    m4.makeScale(def.nx * 0.5, def.ny * 0.5, def.nz * 0.5);
    if (def.yaw) m4.premultiply(rotation.makeRotationY(def.yaw));
    m4.setPosition(def.mirrorX ? -x : x, 0, z);
    slot.base?.copy(m4);
    slot.visible = true;
    for (const mesh of slot.meshes) {
      mesh.setMatrixAt(slot.index, m4);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const conveyors = byModel.get('conveyor');
  const drive = conveyors && createBeltDrive(scene, conveyors);
  if (drive) meshes.push(drive.treads, drive.wheels);
  const damage = createImpactDamage(meshes);
  for (const def of conveyors ?? []) {
    slots.get(def.id).driveParts = visit => drive.forSection(def.id, visit);
  }
  const transfers = new Map();
  for (const slot of slots.values()) {
    if (slot.def.kind === 'robotArm') transfers.set(slot.def.id, createTransfer(scene, slot, drive));
  }
  let time = 0;
  function updateArms(dt, machines) {
    if (dt > 0) {
      damage.update(dt);
      time += dt;
      for (const animate of animations) animate(time);
    }
    const stopped = machines && [...transfers.keys()].some(id => {
      const arm = slots.get(id).def;
      return !machines.get(id)?.alive || !machines.get(arm.input)?.alive || !machines.get(arm.output)?.alive;
    });
    for (const transfer of transfers.values()) transfer.update(dt, machines, stopped);
  }

  return {
    meshes, updateArms, drive,
    clearParcels() { for (const transfer of transfers.values()) transfer.clear(); },
    hit({ def, hp, maxHp }) {
      damage.set(slots.get(def.id), hp, maxHp, true);
    },
    show(def, hp, maxHp) {
      const slot = slots.get(def.id);
      if (slot) {
        place(slot, def.x, def.z);
        damage.set(slot, hp, maxHp);
      }
      drive?.show(def.id);
      transfers.get(def.id)?.reset();
    },
    move(id, x, z) {
      const slot = slots.get(id);
      if (slot) {
        place(slot, x, z);
        damage.move(slot);
      }
    },
    hide(id) {
      const slot = slots.get(id);
      if (!slot) return;
      damage.set(slot);
      slot.visible = false;
      shadows.hide(id);
      transfers.get(id)?.hide();
      drive?.hide(id);
      for (const mesh of slot.meshes) {
        mesh.setMatrixAt(slot.index, zero);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
