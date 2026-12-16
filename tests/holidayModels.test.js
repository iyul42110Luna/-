import { test, expect } from 'vitest';
import { Box3, Matrix4, Scene, Vector3 } from 'three';
import { createRudolph } from '../src/render/rudolph.js';
import { createMachineModels } from '../src/render/machineModels.js';
import { wrapping } from '../src/render/holidayBatches.js';
import { FACTORY } from '../src/world/factory.js';

test('mirrored equipment keeps its world anchor and reflects animated parts about it', () => {
  for (const kind of ['train', 'palletStacker']) {
    const def = FACTORY.zones.flatMap(z => z.objects).find(d => (d.model ?? d.kind) === kind && d.mirrorX);
    const twin = { ...def, id: 'twin', mirrorX: false };
    const scene = new Scene();
    const models = createMachineModels(scene, [twin, def]);
    models.show(twin);
    models.show(def);
    models.updateArms(0.42);
    scene.updateMatrixWorld();
    const transform = mesh => {
      const matrix = new Matrix4();
      mesh.getMatrixAt(0, matrix);
      expect(matrix.determinant()).toBeGreaterThan(0);
      return matrix.premultiply(mesh.matrixWorld);
    };
    const normal = models.meshes.filter(m => m.scale.x > 0);
    const mirrored = models.meshes.filter(m => m.scale.x < 0);
    expect(mirrored.length).toBeGreaterThan(0);
    expect(mirrored).toHaveLength(normal.length);
    for (const mesh of mirrored) {
      const original = normal.find(m => m.geometry.attributes.position === mesh.geometry.attributes.position);
      const point = new Vector3(.33, .7, .12);
      const a = point.clone().applyMatrix4(transform(original));
      const b = point.applyMatrix4(transform(mesh));
      expect((a.x + b.x) / 2).toBeCloseTo(def.x, 4);
      expect(b.y).toBeCloseTo(a.y);
      expect(b.z).toBeCloseTo(a.z);
      expect(mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld).containsPoint(b)).toBe(true);
    }
    models.hide(def.id);
    models.updateArms(.2);
    for (const mesh of mirrored) expect(mesh.instanceMatrix.array[0]).toBe(0);
    for (const mesh of normal) transform(mesh);
  }
});

test('Rudolph has a continuous sculpted torso, four moving legs and a forward launch point', () => {
  const deer = createRudolph(new Scene());
  const {body,legs} = deer.group.children[0].userData.rig;
  expect(legs.length).toBe(4);
  const skin=body.children[0].geometry;
  expect(skin.attributes.position.count).toBeGreaterThan(1000);
  expect(skin.attributes.position.array.every(Number.isFinite)).toBe(true);
  deer.update(.04,1,{x:1,z:0});
  expect(legs[0].rotation.x).toBe(-legs[1].rotation.x);
  expect(deer.launchPoint().x).toBeGreaterThan(.8);
});

test('reviewed designs render together, have finite poses and stay hidden after destruction', () => {
  const defs=[...FACTORY.zones.flatMap(z=>z.objects),FACTORY.core];
  const models=createMachineModels(new Scene(),defs);
  defs.forEach(d=>models.show(d));
  models.updateArms(.3);
  const designs=models.meshes.filter(m=>m.userData.design);
  const names=new Set(designs.map(m=>m.userData.design));
  for(const name of ['conveyor','robotArm','wrapPress','teddy','bunny','panda','sleigh','coolingUnit','guard','core',
    'train','robot','castle','crane','ribbonStation','freezer','controlDesk','server'])expect(names.has(name),name).toBe(true);
  expect(new Set(wrapping).size).toBeGreaterThanOrEqual(8);
  const matrix=new Matrix4();
  for(const m of designs){
    expect(m.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    m.geometry.computeBoundingBox();
    expect(m.geometry.boundingBox.getSize(new Vector3()).toArray().every(Number.isFinite)).toBe(true);
  }
  const rail=designs.find(m=>m.userData.design==='conveyor' && m.geometry.boundingBox.max.x>.499);
  const a=new Box3(),b=new Box3();
  rail.getMatrixAt(0,matrix);a.copy(rail.geometry.boundingBox).applyMatrix4(matrix);
  rail.getMatrixAt(1,matrix);b.copy(rail.geometry.boundingBox).applyMatrix4(matrix);
  expect(a.max.x).toBeCloseTo(b.min.x,4);
  const belt = defs.find(d => d.kind === 'conveyor');
  models.hit({ def: belt, hp: 1, maxHp: 2 });
  models.updateArms(.12);
  for (const mesh of [rail, models.drive.treads, models.drive.wheels]) {
    const damage = mesh.geometry.attributes.damageState;
    expect(damage.getX(0)).toBe(1);
    expect(damage.getX(mesh === models.drive.treads ? belt.nx + 1 : 1)).toBe(0);
  }
  const guard = defs.find(d => d.kind === 'guard');
  models.show(guard, 1, 3);
  models.move(guard.id, guard.x + 2, guard.z);
  const body = designs.find(m => m.userData.design === 'guard');
  expect(Math.abs(body.geometry.attributes.damageAnchor.getX(0))).toBeCloseTo(guard.x + 2);
  defs.forEach(d=>models.hide(d.id));
  models.updateArms(.2);
  for(const m of designs)expect(m.instanceMatrix.array.every((v,i)=>i%16===15||v===0),m.userData.design).toBe(true);
});
