import { describe, test, expect } from 'vitest';
import { phaseAt, phaseProgress, ENDING_TEXT, ENDING_TIMELINE } from '../src/ending/timeline.js';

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

  test('ending text', () => {
    expect(ENDING_TEXT).toBe('MERRY CHRISTMAS');
  });
});
