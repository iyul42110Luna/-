import { describe, test, expect } from 'vitest';
import { FACTORY } from '../src/world/factory.js';

const rect = (d) => ({ minX: d.x - d.nx * 0.25, maxX: d.x + d.nx * 0.25, minZ: d.z - d.nz * 0.25, maxZ: d.z + d.nz * 0.25 });
const pointRectDist = (p, r) => Math.hypot(Math.max(r.minX - p.x, 0, p.x - r.maxX), Math.max(r.minZ - p.z, 0, p.z - r.maxZ));
const rectGap = (a, b) => Math.max(a.minX - b.maxX, b.minX - a.maxX, a.minZ - b.maxZ, b.minZ - a.maxZ);
const overlaps = (a, b) => rectGap(a, b) < 0;

const KINDS_BY_ZONE = {
  packing: ['machine'],
  toys: ['teddy', 'train', 'robot', 'robotArm', 'castle'],
  hangar: ['sleigh', 'crane', 'bellCrate'],
  freezer: ['freezer', 'giftPile', 'guard'],
  dispatch: ['cargo', 'crane', 'bellCrate', 'guard'],
  control: ['server', 'monitors', 'printer', 'guard'],
};
const all = [...FACTORY.zones.flatMap((z) => z.objects), FACTORY.core];

describe('FACTORY zones', () => {
  test('six zones in order with names and bounds', () => {
    expect(FACTORY.zones.map((z) => [z.key, z.name])).toEqual([
      ['packing', '포장 라인'], ['toys', '장난감 조립실'], ['hangar', '썰매 격납고'],
      ['freezer', '냉동 창고'], ['dispatch', '선물 출하장'], ['control', '중앙 제어실'],
    ]);
    FACTORY.zones.forEach((z, i) => {
      expect(z.index).toBe(i);
      expect(z.bounds).toEqual({ minX: -20 + 40 * i, maxX: 20 + 40 * i, minZ: -12, maxZ: 12 });
    });
    expect(FACTORY.bounds).toEqual({ minX: -20, maxX: 220, minZ: -12, maxZ: 12 });
  });

  test('object counts including the conveyor sections', () => {
    const [p, ...otherZones] = FACTORY.zones.map((z) => z.objects.length);
    expect(p).toBe(27);
    expect(otherZones.shift()).toBe(34);
    for (const n of otherZones) { expect(n).toBeGreaterThanOrEqual(26); expect(n).toBeLessThanOrEqual(32); }
  });

  test('each zone uses its own kinds, all of them', () => {
    for (const z of FACTORY.zones) {
      const kinds = new Set(z.objects.map((o) => o.kind));
      expect([...kinds].sort()).toEqual(['conveyor', ...KINDS_BY_ZONE[z.key]].sort());
      expect(z.objects.every((o) => o.zone === z.index)).toBe(true);
    }
  });

  test('the core sits in the control room', () => {
    expect(FACTORY.core).toMatchObject({ id: 'core', kind: 'machine', x: 200, z: 1, nx: 6, ny: 8, nz: 6, zone: 5, isCore: true });
  });
});

describe('FACTORY placement', () => {
  test('angled props clear the aisles, neighbouring equipment and zone boundaries', () => {
    const bounds = all.map(d => {
      const c = Math.cos(d.yaw ?? 0), s = Math.abs(Math.sin(d.yaw ?? 0));
      const w = (d.nx*c + d.nz*s) / 4, h = (d.nz*c + d.nx*s) / 4;
      return { minX:d.x-w, maxX:d.x+w, minZ:d.z-h, maxZ:d.z+h };
    });
    all.forEach((d, i) => {
      if (['robotArm', 'conveyor'].includes(d.kind)) expect(d.yaw).toBeUndefined();
      if (!d.yaw) return;
      const r = bounds[i], zone = FACTORY.zones[d.zone].bounds;
      expect(Math.min(r.minX-zone.minX, zone.maxX-r.maxX, r.minZ-zone.minZ, zone.maxZ-r.maxZ), d.id).toBeGreaterThan(0);
      bounds.forEach((other, j) => {
        if (i !== j) expect(rectGap(r, other), d.id + ' / ' + all[j].id).toBeGreaterThan(0);
      });
    });
  });

  test('objects stay inside their zone', () => {
    for (const o of all) {
      const b = FACTORY.zones[o.zone].bounds;
      const r = rect(o);
      expect(r.minX).toBeGreaterThanOrEqual(b.minX); expect(r.maxX).toBeLessThanOrEqual(b.maxX);
      expect(r.minZ).toBeGreaterThanOrEqual(b.minZ); expect(r.maxZ).toBeLessThanOrEqual(b.maxZ);
    }
  });

  test('objects are at least 1.0 apart except adjoining conveyor sections', () => {
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const gap = rectGap(rect(a), rect(b));
      const beltSeam = a.kind === 'conveyor' && b.kind === 'conveyor' && a.z === b.z && Math.abs(gap) < 1e-9;
      if (beltSeam) continue;
      expect(gap, `${a.id} / ${b.id}`).toBeGreaterThanOrEqual(1.0);
    }
  });

  test('objects keep off the belt row, spawn, entries and gate passages', () => {
    const passages = FACTORY.gates.map((g) => ({ minX: g.minX - 3, maxX: g.maxX + 3, minZ: g.minZ, maxZ: g.maxZ }));
    for (const o of all) {
      const r = rect(o);
      if (o.kind !== 'conveyor') expect(r.minZ).toBeGreaterThan(-9);
      expect(pointRectDist(FACTORY.spawn, r)).toBeGreaterThan(3.0);
      for (const z of FACTORY.zones) expect(pointRectDist(z.entry, r)).toBeGreaterThan(3.0);
      for (const p of passages) expect(overlaps(r, p)).toBe(false);
    }
  });

  test('ids are unique', () => {
    expect(new Set(all.map((o) => o.id)).size).toBe(all.length);
  });
});

describe('FACTORY walls and gates', () => {
  test('five dividers, each fully covered by wall pieces plus one gate', () => {
    expect(FACTORY.gates).toHaveLength(5);
    for (const [i, x] of [20, 60, 100, 140, 180].entries()) {
      const g = FACTORY.gates[i];
      expect(g).toEqual({ minX: x - 0.3, maxX: x + 0.3, minZ: -1.5, maxZ: 4.5 });
      const pieces = [...FACTORY.walls.filter((w) => w.minX === x - 0.3), g].sort((a, b) => a.minZ - b.minZ);
      expect(pieces[0].minZ).toBe(-12);
      expect(pieces.at(-1).maxZ).toBe(12);
      for (let k = 1; k < pieces.length; k++) expect(pieces[k].minZ).toBe(pieces[k - 1].maxZ);
    }
  });

  test('eight adjoining conveyor sections run along the back of each zone', () => {
    for (const zone of FACTORY.zones) {
      const sections = zone.objects.filter((o) => o.kind === 'conveyor' && o.z === -10);
      expect(sections).toHaveLength(8);
      sections.forEach((o, i) => {
        const minX = zone.bounds.minX + 2 + i * 4.5;
        expect(rect(o)).toEqual({ minX, maxX: minX + 4.5, minZ: -11, maxZ: -9 });
      });
    }
  });

  test('entries', () => {
    expect(FACTORY.spawn).toEqual({ x: -17, z: 8 });
    expect(FACTORY.zones[0].entry).toEqual(FACTORY.spawn);
    for (const i of [1, 2, 3, 4, 5]) expect(FACTORY.zones[i].entry).toEqual({ x: -20 + 40 * i + 2.5, z: 1.5 });
  });
});
