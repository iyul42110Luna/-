import { describe, test, expect } from 'vitest';
import { KINDS, kindBlocks } from '../src/world/kinds.js';

const ALL = ['machine', 'conveyor', 'giftPile', 'teddy', 'train', 'robot', 'robotArm', 'castle', 'sleigh', 'crane', 'bellCrate', 'server', 'monitors', 'printer', 'freezer', 'cargo', 'guard'];

describe('kindBlocks', () => {
  test('every kind is defined', () => {
    expect(Object.keys(KINDS).sort()).toEqual([...ALL].sort());
  });

  for (const kind of ALL) {
    test(`${kind}: blocks stay inside its box, no duplicate cells, valid colors, deterministic`, () => {
      const { nx, ny, nz } = KINDS[kind];
      const a = kindBlocks(kind, nx, ny, nz, 0xc62828, 7);
      expect(a.length).toBeGreaterThan(0);
      const cells = new Set();
      for (const b of a) {
        for (const [v, n] of [[b.i, nx], [b.j, ny], [b.k, nz]]) {
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThan(n);
        }
        expect(Number.isInteger(b.color)).toBe(true);
        expect(b.color).toBeGreaterThanOrEqual(0);
        expect(b.color).toBeLessThanOrEqual(0xffffff);
        cells.add(`${b.i},${b.j},${b.k}`);
      }
      expect(cells.size).toBe(a.length);
      expect(kindBlocks(kind, nx, ny, nz, 0xc62828, 7)).toEqual(a);
    });
  }

  test('machine fills its whole box', () => {
    expect(kindBlocks('machine', 4, 5, 3, 0xc62828, 1)).toHaveLength(60);
  });

  test('teddy wears a red bow', () => {
    const { nx, ny, nz } = KINDS.teddy;
    expect(kindBlocks('teddy', nx, ny, nz, 0, 1).some((b) => b.color === 0xc62828)).toBe(true);
  });

  test('server lights and monitor screens glow', () => {
    for (const kind of ['server', 'monitors']) {
      const { nx, ny, nz } = KINDS[kind];
      expect(kindBlocks(kind, nx, ny, nz, 0, 1).some((b) => b.glow)).toBe(true);
    }
  });
});
