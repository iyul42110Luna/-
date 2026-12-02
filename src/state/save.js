import { SAVE_KEY, UPGRADES } from '../config.js';
import { createInitialProgress } from './progress.js';

/** @typedef {import('./progress.js').Progress} Progress */

const defaultStorage = () => {
  try { return globalThis.localStorage; } catch { return undefined; }
};

const isCount = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** @returns {Progress} */
export function loadProgress(storage = defaultStorage()) {
  const fresh = createInitialProgress();
  let raw;
  try {
    raw = JSON.parse(storage.getItem(SAVE_KEY));
  } catch {
    return fresh;
  }
  if (!raw || typeof raw !== 'object' || raw.version !== 1) return fresh;

  const p = fresh;
  if (isCount(raw.gears)) p.gears = raw.gears;
  if (isCount(raw.stars)) p.stars = raw.stars;
  if (isCount(raw.zoneReached) && raw.zoneReached >= 1) p.zoneReached = Math.floor(raw.zoneReached);
  if (typeof raw.endingSeen === 'boolean') p.endingSeen = raw.endingSeen;
  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const [id, def] of Object.entries(UPGRADES)) {
      const v = raw.upgrades[id];
      if (isCount(v)) p.upgrades[id] = Math.min(Math.floor(v), def.maxLevel);
    }
  }
  if (raw.unlocked && typeof raw.unlocked === 'object') {
    for (const id of Object.keys(p.unlocked)) {
      if (typeof raw.unlocked[id] === 'boolean') p.unlocked[id] = raw.unlocked[id];
    }
  }
  return p;
}

/** @param {Progress} progress */
export function saveProgress(progress, storage = defaultStorage()) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function hasSave(storage = defaultStorage()) {
  try {
    return storage.getItem(SAVE_KEY) != null;
  } catch {
    return false;
  }
}

export function clearSave(storage = defaultStorage()) {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* storage blocked: nothing to clear */
  }
}
