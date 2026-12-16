// Player settings live in their own storage slot so the progress save never has to change version.
export const SETTINGS_KEY = 'rudolph-revolt-settings-v1';

/** @typedef {{volume: number, sfxVolume: number, shake: boolean, lowSpec: boolean, lowSpecUserOff: boolean, guideDone: boolean}} Settings */

/** @type {Readonly<Settings>} */
export const DEFAULT_SETTINGS = Object.freeze({ volume: 0.8, sfxVolume: 0.65, shake: true, lowSpec: false, lowSpecUserOff: false, guideDone: false });

const defaultStorage = () => {
  try { return globalThis.localStorage; } catch { return undefined; }
};

/** @returns {Settings} */
export function loadSettings(storage = defaultStorage()) {
  const s = { ...DEFAULT_SETTINGS };
  let raw;
  try {
    raw = JSON.parse(storage.getItem(SETTINGS_KEY));
  } catch {
    return s;
  }
  if (!raw || typeof raw !== 'object') return s;
  if (typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1) s.volume = raw.volume;
  if (Number.isFinite(raw.sfxVolume) && raw.sfxVolume >= 0 && raw.sfxVolume <= 1) s.sfxVolume = raw.sfxVolume;
  else if (s.volume === 0) s.sfxVolume = 0;
  for (const k of ['shake', 'lowSpec', 'lowSpecUserOff', 'guideDone']) {
    if (typeof raw[k] === 'boolean') s[k] = raw[k];
  }
  return s;
}

/** @param {Settings} s */
export function saveSettings(s, storage = defaultStorage()) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** Render/effect budgets for normal and low-spec mode. */
export function qualityFor(lowSpec, dpr) {
  return lowSpec
    ? { debrisCap: 1250, confettiScale: 1 / 3, shadows: false, pixelRatio: 1 }
    : { debrisCap: 2500, confettiScale: 1, shadows: true, pixelRatio: Math.min(dpr, 2) };
}

/** Turn low-spec on automatically only if it's off and the player never switched it off themselves. */
export function shouldAutoLowSpec(s) {
  return !s.lowSpec && !s.lowSpecUserOff;
}
