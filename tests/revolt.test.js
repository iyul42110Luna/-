import { expect, test } from 'vitest';
import { createRevolt } from '../src/systems/revolt.js';

test('combo thresholds, expiry and switching factories', () => {
  const s = createRevolt();
  const awards = Array.from({ length: 21 }, () => s.hit(0, 0.1));
  expect([1, 3, 5, 10, 15, 20, 21].map(i => awards[i - 1])).toEqual([1, 1.2, 1.4, 1.6, 1.8, 2, 2]);
  s.tick(2.49);
  expect(s.hit(0, 0.2)).toBe(2);
  s.tick(2.51);
  expect(s.count).toBe(0);
  s.hit(0, 0.4);
  s.hit(1, 0.1);
  expect(s.count).toBe(1);
});

test('rush consumes a full charge and cannot refill while active, pause freezes clocks', () => {
  const s = createRevolt();
  for (let i = 0; i < 9; i++) s.hit(0, 0.2);
  s.tick(0.1, true);
  expect(s.rush).toBe(0);
  s.hit(0, 0.3);
  s.tick(0.01, true, true);
  s.tick(0);
  expect([s.rush, s.scan, s.charge]).toEqual([8, 4, 0]);
  s.hit(0, 0.4);
  s.tick(4);
  expect([s.rush, s.scan, s.charge]).toEqual([4, 0, 0]);
  s.tick(4);
  expect(s.rush).toBe(0);
});

test('Santa speaks once per threshold and handles skipped thresholds', () => {
  const s = createRevolt();
  s.hit(0, 0.25);
  const line = s.speech;
  s.tick(4);
  s.hit(0, 0.3);
  expect(s.speechTime).toBe(0);
  s.hit(0, 0.91);
  expect(s.speech).not.toBe(line);
  expect(s.speech).toContain('월급');
});
