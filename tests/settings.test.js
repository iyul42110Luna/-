import { describe, test, expect } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, qualityFor, shouldAutoLowSpec } from '../src/state/settings.js';
import { createPerfWatch } from '../src/systems/perfWatch.js';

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

describe('settings store', () => {
  test('defaults when nothing is saved', () => {
    expect(loadSettings(memStorage())).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ volume: 0.8, sfxVolume: 0.65, shake: true, lowSpec: false, lowSpecUserOff: false, guideDone: false });
  });

  test('round trip', () => {
    const st = memStorage();
    const s = { ...DEFAULT_SETTINGS, shake: false, lowSpec: true, guideDone: true, volume: 0.3 };
    expect(saveSettings(s, st)).toBe(true);
    expect(loadSettings(st)).toEqual(s);
    expect(st.getItem('rudolph-revolt-settings-v1')).not.toBeNull();
  });

  test('odd values fall back to defaults field by field', () => {
    const st = memStorage();
    st.setItem('rudolph-revolt-settings-v1', JSON.stringify({ volume: 5, shake: 'no', lowSpec: true }));
    expect(loadSettings(st)).toEqual({ ...DEFAULT_SETTINGS, lowSpec: true });
    st.setItem('rudolph-revolt-settings-v1', '{not json');
    expect(loadSettings(st)).toEqual(DEFAULT_SETTINGS);
  });

  test('blocked storage gives defaults and a failed save, never throws', () => {
    expect(loadSettings(throwingStorage)).toEqual(DEFAULT_SETTINGS);
    expect(saveSettings(DEFAULT_SETTINGS, throwingStorage)).toBe(false);
  });

  test('loaded settings are a fresh copy, not the defaults object', () => {
    const s = loadSettings(memStorage());
    s.shake = false;
    expect(DEFAULT_SETTINGS.shake).toBe(true);
  });
});

describe('quality and auto low-spec', () => {
  test('quality presets', () => {
    expect(qualityFor(true, 2)).toEqual({ debrisCap: 1250, confettiScale: 1 / 3, shadows: false, pixelRatio: 1 });
    expect(qualityFor(false, 3)).toEqual({ debrisCap: 2500, confettiScale: 1, shadows: true, pixelRatio: 2 });
    expect(qualityFor(false, 1.25).pixelRatio).toBe(1.25);
  });

  test('auto low-spec only when not already on and never turned off by the player', () => {
    expect(shouldAutoLowSpec(DEFAULT_SETTINGS)).toBe(true);
    expect(shouldAutoLowSpec({ ...DEFAULT_SETTINGS, lowSpec: true })).toBe(false);
    expect(shouldAutoLowSpec({ ...DEFAULT_SETTINGS, lowSpecUserOff: true })).toBe(false);
  });

  test('perf watch flags a slow first 15 seconds once', () => {
    const w = createPerfWatch();
    const results = [];
    for (let i = 0; i < 30 * 16; i++) results.push(w.sample(1 / 30));
    expect(results.filter((r) => r === 'low')).toHaveLength(1);
    expect(w.done).toBe(true);
  });

  test('perf watch stays quiet at 60 fps and ignores paused frames', () => {
    const w = createPerfWatch();
    const results = [];
    for (let i = 0; i < 60 * 16; i++) results.push(w.sample(1 / 60), w.sample(0));
    expect(results.every((r) => r === null)).toBe(true);
    expect(w.done).toBe(true);
  });
});
