import { describe, test, expect } from 'vitest';
import { phaseAt, phaseProgress, ENDING_TEXT, ENDING_TIMELINE, collapseSchedule, splitCollapse } from '../src/ending/timeline.js';

describe('ending timeline', () => {
  test('phases in order', () => {
    expect(ENDING_TIMELINE.map(([name]) => name)).toEqual(['collapse', 'dusk', 'sleighArrives', 'despair', 'title', 'done']);
  });

  test('phaseAt picks the segment containing t', () => {
    expect(phaseAt(0)).toBe('collapse');
    expect(phaseAt(-1)).toBe('collapse');
    expect(phaseAt(3.99)).toBe('collapse');
    expect(phaseAt(4)).toBe('dusk');
    expect(phaseAt(12)).toBe('despair');
    expect(phaseAt(16)).toBe('title');
    expect(phaseAt(21)).toBe('done');
    expect(phaseAt(99)).toBe('done');
  });

  test('phaseProgress is 0..1 within the segment', () => {
    expect(phaseProgress(5)).toBeCloseTo(0.5);
    expect(phaseProgress(0)).toBe(0);
    expect(phaseProgress(99)).toBe(1);
  });

  test('collapse still has a chain of explosions when nothing is left standing', () => {
    const b = { minX: -20, maxX: 20, minZ: -12, maxZ: 12 };
    const ev = collapseSchedule([], b, () => 0.5);
    expect(ev.length).toBeGreaterThanOrEqual(10);
    for (const e of ev) {
      expect(e.t).toBeGreaterThanOrEqual(0.1);
      expect(e.t).toBeLessThan(4);
      expect(e.x).toBeGreaterThanOrEqual(b.minX); expect(e.x).toBeLessThanOrEqual(b.maxX);
      expect(e.z).toBeGreaterThanOrEqual(b.minZ); expect(e.z).toBeLessThanOrEqual(b.maxZ);
    }
  });

  test('collapse bursts every standing machine exactly once, in time order', () => {
    const b = { minX: -20, maxX: 20, minZ: -12, maxZ: 12 };
    const ev = collapseSchedule(['a', 'b', 'c'], b, () => 0.5);
    expect(ev.filter((e) => e.id).map((e) => e.id).sort()).toEqual(['a', 'b', 'c']);
    expect(ev.map((e) => e.t)).toEqual([...ev.map((e) => e.t)].sort((x, y) => x - y));
    expect(ev.every((e) => e.t < 4)).toBe(true);
  });

  test('a big leftover crowd still finishes within the collapse phase', () => {
    const b = { minX: -20, maxX: 20, minZ: -12, maxZ: 12 };
    const ids = Array.from({ length: 25 }, (_, i) => `m${i}`);
    const ev = collapseSchedule(ids, b, () => 0.5);
    expect(ev.filter((e) => e.id)).toHaveLength(25);
    expect(Math.max(...ev.map((e) => e.t))).toBeLessThan(4);
  });

  test('splitCollapse: the control room bursts on screen, other zones go quietly', () => {
    const standing = [
      { id: 'p1', zone: 0 }, { id: 'c1', zone: 3 }, { id: 't1', zone: 1 }, { id: 'c2', zone: 3 }, { id: 'h1', zone: 2 },
    ];
    expect(splitCollapse(standing, 3)).toEqual({ visible: ['c1', 'c2'], quiet: ['p1', 't1', 'h1'] });
    expect(splitCollapse([], 3)).toEqual({ visible: [], quiet: [] });
  });

  test('ending text', () => {
    expect(ENDING_TEXT).toBe('MERRY CHRISTMAS');
  });
});
