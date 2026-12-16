import { expect, test, vi } from 'vitest';
import { Box3, Matrix4, Scene } from 'three';
import { createBeltDrive } from '../src/render/beltDrive.js';
import { FACTORY } from '../src/world/factory.js';
import { BELT_HEIGHT, beltUnder, moveRudolph, createWorldState, destroyMachine, footprint, machineBlocks, resolveMove } from '../src/world/zoneState.js';
import { attachCombat } from '../src/systems/combat.js';
import { createInitialProgress, deriveStats } from '../src/state/progress.js';
import { buildFactoryScene } from '../src/render/factoryScene.js';

test.each(FACTORY.zones)('$key conveyor supports Rudolph until destroyed and counts toward completion', zone => {
  const progress = createInitialProgress();
  const state = createWorldState(FACTORY, zone.index + 1);
  const line = zone.objects.filter(o => o.kind === 'conveyor');
  const target = line[3];
  const { x, z, id } = target;
  const game = {
    scene: new Scene(), factory: FACTORY, state, progress, stats: deriveStats(progress),
    blocks: { add: () => ({}), remove() {} }, hooks: [], gateParts: new Map(),
    machineParts: new Map([[id, machineBlocks(target)]]),
    setProgress(p) { this.progress = p; }, onProgress() {},
  };
  attachCombat(game, { shake() {}, explode() {}, pickups() {} }, { toast() {} });
  const cross = () => resolveMove(state, { x, z: z + 1.7 }, { x, z: z - 1.36 }).z;
  expect(cross()).toBeLessThan(z - 1);
  expect(beltUnder(state, target)).toBe(id);
  expect(game.blastAt(x, z, 0.9)).toBe(0);
  expect(state.machines.get(id).hp).toBe(1);
  expect(beltUnder(state, target)).toBe(id);
  expect(game.progress.gears).toBe(progress.gears);
  const partialDebris = game.debris.items.length;
  expect(partialDebris).toBeGreaterThan(0);
  expect(game.debris.items.every(p => p.scale < 1)).toBe(true);
  expect(game.blastAt(x, z, 0.9)).toBe(1);
  expect(game.debris.items.length).toBeGreaterThan(partialDebris);
  expect(cross()).toBeLessThan(z - 1);
  expect(beltUnder(state, target)).toBeNull();
  const gears = game.progress.gears;
  expect(gears).toBeGreaterThan(progress.gears);
  expect(game.blastAt(x, z, 0.9)).toBe(0);
  expect(game.progress.gears).toBe(gears);
  for (const o of zone.objects) if (o !== line[0]) destroyMachine(state, o.id);
  expect(state.zoneDestroyed[zone.index]).toBeLessThan(state.zoneTotals[zone.index]);
  game.burstMachine(line[0].id);
  if (zone.index === FACTORY.zones.length - 1) expect(state.coreOpen).toBe(true);
  else expect(state.unlocked).toBe(zone.index + 2);
});

test('Rudolph walks on, rides across a seam, walks against the belt and steps off', () => {
  const state = createWorldState(FACTORY);
  const p = { x: -13.55, y: 0, z: -8.8 };
  moveRudolph(state, p, 0, -1.2, 0, 0.2);
  expect(p.y).toBe(BELT_HEIGHT);
  expect(beltUnder(state, p)).toBe('packing-conveyor-1');
  moveRudolph(state, p, 0, 0, 0.16, 0.1);
  expect(beltUnder(state, p)).toBe('packing-conveyor-2');
  expect(p.x).toBeCloseTo(-13.39);
  moveRudolph(state, p, -0.5, 0, 0.16, 0.1);
  expect(p.x).toBeCloseTo(-13.73);
  moveRudolph(state, p, 0, 1.3, 0, 0.2);
  expect(p.y).toBe(0);
  p.x = 17.98;
  p.z = -10;
  p.y = BELT_HEIGHT;
  moveRudolph(state, p, 0, 0, 0.08, 0.05);
  expect(p.x).toBeCloseTo(18.06);
  expect(p.y).toBeLessThan(BELT_HEIGHT);
  expect(beltUnder(state, p)).toBeNull();
});

test('breaking a section drops its cargo, stops its line and resets on replay', () => {
  const ctx = {
    fillRect() {}, strokeRect() {}, fillText() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const scene = new Scene();
  let world;
  try {
    world = buildFactoryScene(scene, FACTORY);
  } finally {
    vi.unstubAllGlobals();
  }
  const state = createWorldState(FACTORY);
  world.resetBelts(state.machines);
  const section = FACTORY.zones[0].objects.find(o => o.kind === 'conveyor');
  const { minX, maxX } = footprint(section);
  const cargo = scene.children.filter(o => o.isGroup && o.position.z === section.z);
  const overGap = cargo.find(o => o.position.x > minX && o.position.x < maxX);
  const stopped = cargo.find(o => o.position.x > maxX && o.position.x < 0);
  const other = cargo.find(o => o.position.x > FACTORY.zones[1].bounds.minX);
  const drive = createBeltDrive(scene, [section]);
  drive.show(section.id);
  const read = (mesh, index) => {
    const m = new Matrix4();
    mesh.getMatrixAt(index, m);
    return m;
  };
  const treadX = () => read(drive.treads, 2).elements[12];
  const wheel = () => read(drive.wheels, 0);
  // The first split tread enters at the left edge, shifting the full treads by one slot.
  const initialX = read(drive.treads, 1).elements[12], initialWheel = wheel(), giftX = overGap.position.x;
  world.update(0.1, 0, null, state.machines, drive);
  expect(treadX() - initialX).toBeCloseTo(overGap.position.x - giftX);
  expect(wheel().equals(initialWheel)).toBe(false);
  const pausedX = treadX();
  world.update(0, 0, null, state.machines, drive);
  expect(treadX()).toBe(pausedX);
  const before = stopped.position.x, next = other.position.x, beltHeight = overGap.position.y;
  expect(overGap.visible).toBe(true);
  destroyMachine(state, section.id);
  world.update(0, 1, null, state.machines);
  expect(overGap.position.y).toBe(beltHeight);
  world.update(0.1, 1, null, state.machines, drive);
  expect(treadX()).toBe(pausedX);
  drive.hide(section.id);
  expect(wheel().elements[0]).toBe(0);
  expect(read(drive.treads, 2).elements[0]).toBe(0);
  expect(overGap.visible).toBe(true);
  expect(overGap.position.y).toBeLessThan(beltHeight);
  expect(new Box3().setFromObject(overGap).min.y).toBeGreaterThan(0);
  expect(stopped.visible).toBe(true);
  expect(stopped.position.x).toBe(before);
  expect(stopped.position.y).toBe(beltHeight);
  expect(other.position.x).toBeGreaterThan(next);
  for (let i = 0; i < 180; i++) world.update(1 / 60, 1.1 + i / 60, null, state.machines);
  expect(overGap.visible).toBe(true);
  expect(new Box3().setFromObject(overGap).min.y).toBeCloseTo(0, 6);
  world.resetBelts(createWorldState(FACTORY, 2).machines);
  expect(overGap.visible).toBe(false);
  expect(stopped.visible).toBe(false);
  const fresh = createWorldState(FACTORY);
  world.resetBelts(fresh.machines);
  drive.show(section.id);
  const restartX = stopped.position.x;
  world.update(0.1, 2, null, fresh.machines, drive);
  expect(overGap.visible).toBe(true);
  expect(overGap.position.y).toBe(beltHeight);
  expect(overGap.rotation.y).toBe(0);
  expect(stopped.position.x - restartX).toBeCloseTo(0.16);
  expect(treadX() - initialX).toBeCloseTo(0.16);
});
