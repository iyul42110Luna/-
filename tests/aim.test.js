import { expect, test } from 'vitest';
import { Scene } from 'three';
import { createAimIndicator } from '../src/render/aim.js';
import { createInitialProgress, deriveStats } from '../src/state/progress.js';
import { bombBounds, bombLandings } from '../src/weapons/giftBomb.js';
import { lookFor } from '../src/weapons/looks.js';

test('bomb rings match the landing points even when the pointer aims outside the factory', () => {
  const scene = new Scene();
  const bounds = { minX: -20, maxX: 20, minZ: -12, maxZ: 12 };
  const preview = createAimIndicator(scene, bounds);
  const progress = createInitialProgress();
  progress.upgrades.bombCount = 1;
  const origin = { x: 5, z: 0 };
  const aim = { x: 21, z: 14 };
  const stats = deriveStats(progress);
  const area = bombBounds(bounds, lookFor(progress, 'bomb').scale);
  const landings = bombLandings(origin, aim, stats.bombCount, area);
  const game = {
    weaponId: 'bomb', progress, stats, state: { machines: new Map() },
    rudolph: { group: { position: origin } },
  };

  preview(aim, game);
  const rings = scene.children.filter((obj) => obj.isMesh && obj.visible);
  expect(rings.map(({ position: { x, z } }) => ({ x, z }))).toEqual(landings);
  expect(rings.every(({ scale }) => scale.x === stats.bombRadius)).toBe(true);
  preview(null, game);
  expect(scene.children.every(({ visible }) => !visible)).toBe(true);
});
