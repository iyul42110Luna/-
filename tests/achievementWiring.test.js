import { describe, test, expect, vi } from 'vitest';
import { attachAchievements } from '../src/systems/achievementWiring.js';
import { createInitialProgress, addReward } from '../src/state/progress.js';
import { ACHIEVEMENTS_KEY } from '../src/systems/achievements.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

function rig({ progress = createInitialProgress(), weaponId = 'bomb', unlocked = 1, storage = memStorage() } = {}) {
  const game = {
    progress,
    weaponId,
    time: 0,
    state: { unlocked },
    setProgress(p) { game.progress = p; },
    onProgress: vi.fn(),
  };
  let mode = 'playing';
  const popup = { show: vi.fn() };
  const onGranted = vi.fn();
  const ach = attachAchievements(game, { popup, getMode: () => mode, onGranted, storage });
  return { game, ach, popup, onGranted, storage, setMode: (m) => { mode = m; } };
}

const saved = (storage) => JSON.parse(storage.getItem(ACHIEVEMENTS_KEY));

describe('achievement wiring', () => {
  test('a burst in play grants first, adds gears, shows the popup and saves', () => {
    const { game, popup, onGranted, storage } = rig();
    game.onBurst();
    expect(game.progress.gears).toBe(20);
    expect(popup.show).toHaveBeenCalledWith({ id: 'first', name: '첫 파괴', gears: 20 });
    expect(onGranted).toHaveBeenCalled();
    expect(saved(storage).done).toEqual(['first']);
  });

  test('bursts outside play (the ending) do not count', () => {
    const { game, ach, setMode } = rig();
    setMode('ending');
    game.onBurst();
    expect(ach.state.total).toBe(0);
  });

  test('save() keeps the running total even when nothing was unlocked', () => {
    const { game, ach, storage } = rig();
    for (let i = 0; i < 5; i++) game.onBurst();
    ach.save();
    expect(saved(storage).total).toBe(5);
  });

  test('continuing a save already at the ornament and zone 6 awards final and tour', () => {
    const progress = { ...createInitialProgress(), zoneReached: 6 };
    const { ach, popup } = rig({ progress, weaponId: 'ornament', unlocked: 6 });
    ach.continueGame();
    expect(popup.show.mock.calls.map((c) => c[0].id).sort()).toEqual(['final', 'tour']);
  });

  test('evolving to the ornament mid-game grants final once', () => {
    const { game, ach, popup } = rig();
    ach.checkWeapon();
    expect(popup.show).not.toHaveBeenCalled();
    game.weaponId = 'ornament';
    ach.checkWeapon();
    ach.checkWeapon();
    expect(popup.show).toHaveBeenCalledTimes(1);
  });

  test('fast clear needs a new game', () => {
    const a = rig();
    a.ach.newGame(0);
    a.game.time = 100;
    a.game.onGate(0);
    expect(a.popup.show.mock.calls.map((c) => c[0].id)).toContain('fast');
    const b = rig();
    b.ach.continueGame();
    b.game.time = 100;
    b.game.onGate(0);
    expect(b.popup.show.mock.calls.map((c) => c[0].id)).not.toContain('fast');
  });

  test('the core grants merry', () => {
    const { ach, popup } = rig();
    ach.onCore();
    expect(popup.show.mock.calls[0][0].id).toBe('merry');
  });
});
