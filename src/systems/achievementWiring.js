import { addReward } from '../state/progress.js';
import { loadAchievements, saveAchievements, createTracker } from './achievements.js';

/**
 * Connects the achievement tracker to the game: sets game.onBurst / onShot / onGate, pays gear rewards,
 * shows the popup and saves. Only play counts (`getMode() === 'playing'`), so the ending's off-screen
 * wreckage doesn't. `onGranted` runs after any reward (e.g. to refresh an open shop).
 */
export function attachAchievements(game, { popup, getMode, onGranted = () => {}, storage }) {
  const tracker = createTracker(storage === undefined ? loadAchievements() : loadAchievements(storage));
  const save = () => (storage === undefined ? saveAchievements(tracker.state) : saveAchievements(tracker.state, storage));
  const playing = () => getMode() === 'playing';
  let lastWeapon = game.weaponId;

  function grant(unlocks) {
    if (!unlocks.length) return;
    for (const u of unlocks) {
      game.setProgress(addReward(game.progress, { gears: u.gears, stars: 0 }));
      popup.show(u);
    }
    save();
    game.onProgress(game.progress, 'achievement');
    onGranted();
  }

  /** What a save that's already far along has earned (gates and weapons reached before this session). */
  function catchUp() {
    grant([
      ...tracker.onWeapon(game.weaponId),
      ...((game.progress.zoneReached ?? 1) >= 4 ? tracker.onGate({ zone: -1, time: 0, unlocked: 4 }) : []),
    ]);
  }

  game.onBurst = () => { if (playing()) grant(tracker.onBurst()); };
  game.onShot = (shot) => { if (playing()) grant(tracker.onShot(shot)); };
  game.onGate = (i) => {
    if (playing()) grant(tracker.onGate({ zone: i, time: game.time, unlocked: game.state.unlocked }));
  };

  return {
    state: tracker.state,
    save,
    newGame(time) {
      tracker.startNewGame(time);
      lastWeapon = game.weaponId;
    },
    continueGame() {
      tracker.continueGame();
      lastWeapon = game.weaponId;
      catchUp();
    },
    /** Call every frame: the weapon evolving into the ornament earns "최종 진화". */
    checkWeapon() {
      if (game.weaponId === lastWeapon) return;
      lastWeapon = game.weaponId;
      const m = getMode();
      if (m === 'playing' || m === 'shop') grant(tracker.onWeapon(game.weaponId));
    },
    onCore() { grant(tracker.onCore()); },
  };
}
