import { expect, test } from 'vitest';
import { Box3, Matrix4, Scene, Vector3 } from 'three';
import { FACTORY } from '../src/world/factory.js';
import { createWorldState, destroyMachine, footprint } from '../src/world/zoneState.js';
import { createMachineModels } from '../src/render/machineModels.js';

function station() {
  const scene = new Scene();
  const arms = FACTORY.zones[1].objects.filter(o => o.kind === 'robotArm');
  const models = createMachineModels(scene, arms);
  arms.forEach(models.show);
  const arm = arms[0];
  const state = createWorldState(FACTORY, 2);
  const parcel = scene.getObjectByName(arm.id + '-parcel');
  const advance = seconds => models.updateArms(seconds, state.machines);
  return { arm, arms, scene, parcel, models, state, advance };
}

test('adjoining stations hand off full-size gifts without a gap or color change', () => {
  const { arms, scene, state, advance } = station();
  const parcels = arms.map(a => scene.getObjectByName(a.id + '-parcel'));
  advance(4.499);
  const before = parcels.map(p => ({ x: p.position.x, material: p.children[0].material }));
  advance(0.002);
  for (let i = 1; i < arms.length; i++) {
    const edge = footprint(state.machines.get(arms[i - 1].output).def).maxX;
    expect(footprint(state.machines.get(arms[i].input).def).minX).toBe(edge);
    expect(before[i - 1].x).toBeCloseTo(edge, 4);
    expect(parcels[i].position.x).toBeCloseTo(edge, 4);
    expect(parcels[i].scale.x).toBe(1);
    expect(parcels[i].children[0].material).toBe(before[i - 1].material);
  }
  destroyMachine(state, arms[0].output);
  const stopped = parcels[1].position.clone();
  advance(1);
  expect(parcels[1].position.equals(stopped)).toBe(true);
});

test('one parcel arrives on the input, follows the wrist, and leaves on the output', () => {
  const { arm, parcel, models, state, advance } = station();
  const onBelt = id => {
    const r = footprint(state.machines.get(id).def);
    expect(parcel.position.x).toBeGreaterThan(r.minX);
    expect(parcel.position.x).toBeLessThan(r.maxX);
    expect(parcel.position.z).toBe(arm.z);
    expect(parcel.position.y).toBeCloseTo(1.51);
  };
  onBelt(arm.input);
  advance(0.5);
  onBelt(arm.input);
  const wrist = models.meshes.find(m => m.userData.joint === 'wrist');
  for (let i = 0; i < 19; i++) {
    advance(0.1);
    const matrix = new Matrix4();
    wrist.getMatrixAt(0, matrix);
    const point = new Vector3(0.27, 0.74, 0).applyMatrix4(matrix);
    point.y -= 0.9;
    expect(point.distanceTo(parcel.position)).toBeLessThan(0.001);
    if (i === 9) {
      expect(parcel.position.y).toBeGreaterThan(2.5);
      expect(parcel.position.z).toBeGreaterThan(arm.z + 2);
    }
  }
  advance(0.4);
  onBelt(arm.output);
  const x = parcel.position.x;
  advance(0.5);
  expect(parcel.position.x).toBeGreaterThan(x);
  advance(1.7);
  onBelt(arm.input);
});

test.each(['id', 'input', 'output'])('breaking the %s during transfer drops the parcel and reset restores it', key => {
  const { arm, parcel, models, state, advance } = station();
  advance(1.5);
  const position = parcel.position.clone();
  expect(destroyMachine(state, arm[key])).toBe(true);
  models.hide(arm[key]);
  advance(0);
  expect(parcel.position.equals(position)).toBe(true);
  for (let n = 0; n < 150; n++) advance(1 / 60);
  expect(new Box3().setFromObject(parcel).min.y).toBeCloseTo(0, 5);
  models.clearParcels();
  expect(parcel.visible).toBe(false);
  models.show(arm);
  expect(parcel.visible).toBe(true);
  expect(parcel.position.y).toBeCloseTo(1.51);
});
