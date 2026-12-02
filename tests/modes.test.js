import { describe, test, expect } from 'vitest';
import { nextMode } from '../src/systems/modes.js';

describe('nextMode', () => {
  test('normal flow', () => {
    expect(nextMode('title', 'start')).toBe('intro');
    expect(nextMode('intro', 'introDone')).toBe('playing');
    expect(nextMode('playing', 'toggleShop')).toBe('shop');
    expect(nextMode('shop', 'toggleShop')).toBe('playing');
    expect(nextMode('playing', 'coreDestroyed')).toBe('ending');
    expect(nextMode('ending', 'endingDone')).toBe('ended');
    expect(nextMode('ended', 'toTitle')).toBe('title');
  });

  test('the shop key is ignored outside play', () => {
    expect(nextMode('title', 'toggleShop')).toBe('title');
    expect(nextMode('intro', 'toggleShop')).toBe('intro');
    expect(nextMode('ending', 'toggleShop')).toBe('ending');
    expect(nextMode('ended', 'toggleShop')).toBe('ended');
  });

  test('the core cannot end the game from the shop', () => {
    expect(nextMode('shop', 'coreDestroyed')).toBe('shop');
  });

  test('unknown events leave the mode alone', () => {
    expect(nextMode('playing', 'start')).toBe('playing');
    expect(nextMode('playing', 'nonsense')).toBe('playing');
  });
});
