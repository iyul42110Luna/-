import { describe, test, expect } from 'vitest';
import { ACHIEVEMENTS, loadAchievements, saveAchievements, createTracker } from '../src/systems/achievements.js';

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
const fresh = () => createTracker(loadAchievements(memStorage()));
const ids = (unlocks) => unlocks.map((u) => u.id);

describe('achievement list', () => {
  test('ten achievements in the designed order with gear rewards', () => {
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual(['first', 'bomb3', 'laser5', 'cane8', 'orn6', 'fast', 'tour', 'hundred', 'final', 'merry']);
    expect(ACHIEVEMENTS.reduce((s, a) => s + a.gears, 0)).toBe(2100);
    expect(ACHIEVEMENTS.find((a) => a.id === 'laser5')).toMatchObject({ name: '일직선', gears: 120 });
  });
});

describe('tracker', () => {
  test('first burst and the hundredth burst', () => {
    const t = fresh();
    expect(ids(t.onBurst())).toEqual(['first']);
    for (let i = 2; i < 100; i++) expect(t.onBurst()).toEqual([]);
    expect(ids(t.onBurst())).toEqual(['hundred']);
    expect(t.state.total).toBe(100);
  });

  test('per-shot thresholds', () => {
    const t = fresh();
    expect(t.onShot({ weapon: 'bomb', kills: 2 })).toEqual([]);
    expect(t.onShot({ weapon: 'bomb', kills: 3 })[0]).toEqual({ id: 'bomb3', name: '한 방에 셋', gears: 60 });
    expect(t.onShot({ weapon: 'laser', kills: 4 })).toEqual([]);
    expect(ids(t.onShot({ weapon: 'laser', kills: 5 }))).toEqual(['laser5']);
    expect(ids(t.onShot({ weapon: 'cane', kills: 8 }))).toEqual(['cane8']);
    expect(ids(t.onShot({ weapon: 'ornament', kills: 6 }))).toEqual(['orn6']);
    expect(t.onShot({ weapon: 'laser', kills: 9 })).toEqual([]); // no second reward
  });

  test('fast clear only counts in a new game, within 180 seconds', () => {
    const t = fresh();
    t.startNewGame(10);
    expect(t.onGate({ zone: 0, time: 191, unlocked: 2 })).toEqual([]);
    const t2 = fresh();
    t2.startNewGame(10);
    expect(ids(t2.onGate({ zone: 0, time: 190, unlocked: 2 }))).toEqual(['fast']);
    const t3 = fresh();
    t3.startNewGame(10);
    t3.continueGame();
    expect(t3.onGate({ zone: 0, time: 20, unlocked: 2 })).toEqual([]);
    const t4 = fresh(); // never started a new game (continued save)
    expect(t4.onGate({ zone: 0, time: 1, unlocked: 2 })).toEqual([]);
  });

  test('tour, final evolution and the core', () => {
    const t = fresh();
    expect(t.onGate({ zone: 1, time: 0, unlocked: 3 })).toEqual([]);
    expect(t.onGate({ zone: 3, time: 0, unlocked: 5 })).toEqual([]);
    expect(ids(t.onGate({ zone: 4, time: 0, unlocked: 6 }))).toEqual(['tour']);
    expect(t.onWeapon('cane')).toEqual([]);
    expect(ids(t.onWeapon('ornament'))).toEqual(['final']);
    expect(ids(t.onCore())).toEqual(['merry']);
    expect(t.onCore()).toEqual([]);
  });

  test('already-done achievements from the save are not rewarded again', () => {
    const t = createTracker({ version: 1, done: ['first'], total: 4 });
    expect(t.onBurst()).toEqual([]);
    expect(t.state.total).toBe(5);
  });
});

describe('achievement save', () => {
  test('round trip', () => {
    const st = memStorage();
    const t = createTracker(loadAchievements(st));
    t.onBurst();
    expect(saveAchievements(t.state, st)).toBe(true);
    expect(loadAchievements(st)).toEqual({ version: 1, done: ['first'], total: 1 });
    expect(st.getItem('rudolph-revolt-achievements-v1')).not.toBeNull();
  });

  test('unknown ids and duplicates are dropped, bad totals reset', () => {
    const st = memStorage();
    st.setItem('rudolph-revolt-achievements-v1', JSON.stringify({ version: 1, done: ['x', 'first', 'first', 3], total: -2 }));
    expect(loadAchievements(st)).toEqual({ version: 1, done: ['first'], total: 0 });
  });

  test('blocked or corrupt storage gives an empty record', () => {
    expect(loadAchievements(throwingStorage)).toEqual({ version: 1, done: [], total: 0 });
    expect(saveAchievements({ version: 1, done: [], total: 0 }, throwingStorage)).toBe(false);
    const st = memStorage();
    st.setItem('rudolph-revolt-achievements-v1', '{nope');
    expect(loadAchievements(st)).toEqual({ version: 1, done: [], total: 0 });
  });
});
