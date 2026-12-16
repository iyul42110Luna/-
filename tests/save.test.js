import { describe, test, expect } from 'vitest';
import { loadProgress, saveProgress, hasSave, clearSave } from '../src/state/save.js';
import { createInitialProgress } from '../src/state/progress.js';
import { SAVE_KEY } from '../src/config.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
const boom = () => { throw new Error('SecurityError'); };
const throwingStorage = { getItem: boom, setItem: boom, removeItem: boom };

describe('save round trip', () => {
  test('saves and loads the same progress', () => {
    const st = memStorage();
    const base = createInitialProgress();
    const p = { ...base, gears: 77, upgrades: { ...base.upgrades, bombRate: 3 } };
    expect(saveProgress(p, st)).toBe(true);
    expect(loadProgress(st)).toEqual(p);
  });

  test('hasSave and clearSave', () => {
    const st = memStorage();
    saveProgress(createInitialProgress(), st);
    expect(hasSave(st)).toBe(true);
    clearSave(st);
    expect(hasSave(st)).toBe(false);
  });

  test('keeps destroyed structure IDs and ignores malformed entries', () => {
    const st = memStorage();
    const p = { ...createInitialProgress(), destroyedIds: ['packing-6', 'packing-6', 6, null] };
    saveProgress(p, st);
    expect(loadProgress(st).destroyedIds).toEqual(['packing-6']);
  });
});

describe('broken or blocked storage falls back to defaults', () => {
  test('corrupted JSON', () => {
    const st = memStorage();
    st.setItem(SAVE_KEY, '{not json');
    expect(loadProgress(st)).toEqual(createInitialProgress());
    expect(hasSave(st)).toBe(false);
  });

  test('storage that throws on every call', () => {
    expect(loadProgress(throwingStorage)).toEqual(createInitialProgress());
    expect(saveProgress(createInitialProgress(), throwingStorage)).toBe(false);
    expect(hasSave(throwingStorage)).toBe(false);
    expect(() => clearSave(throwingStorage)).not.toThrow();
  });

  test('no storage at all', () => {
    expect(loadProgress(undefined)).toEqual(createInitialProgress());
  });

  test('other save versions are ignored', () => {
    const st = memStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ version: 2, gears: 10 }));
    expect(loadProgress(st).gears).toBe(0);
  });
});

describe('odd values are sanitized', () => {
  test('negative, non-numeric, out-of-range and unknown fields', () => {
    const st = memStorage();
    st.setItem(SAVE_KEY, JSON.stringify({
      version: 1, gears: -5, stars: 'x',
      upgrades: { bombRange: 99, laser: 3, bombRate: 2.7 }, endingSeen: 'yes',
    }));
    const q = loadProgress(st);
    expect(q.gears).toBe(0);
    expect(q.stars).toBe(0);
    expect(q.upgrades).toEqual({ ...createInitialProgress().upgrades, bombRange: 5, bombRate: 2 });
    expect(q.endingSeen).toBe(false);
  });
});
