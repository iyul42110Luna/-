import { describe, test, expect } from 'vitest';
import { GUIDE_STEPS, createGuide } from '../src/systems/guide.js';
import { ALARM_RATIO, alarmState, litCount } from '../src/systems/alarm.js';

describe('first-run guide', () => {
  test('a finished guide shows nothing', () => {
    const g = createGuide(true);
    expect(g.current()).toBeNull();
    expect(g.finished).toBe(true);
  });

  test('steps advance when the player does each thing, the last one times out', () => {
    const g = createGuide(false);
    expect(GUIDE_STEPS.map((s) => s.id)).toEqual(['move', 'fire', 'shop', 'evolve']);
    expect(g.current().text).toBe('WASD로 이동해요');
    expect(g.notify('moved')).toBe(true);
    expect(g.current().text).toBe('클릭하면 던져요 (누르고 있으면 계속)');
    g.notify('fired');
    expect(g.current().text).toBe('E로 상점을 열어요');
    g.notify('shopOpened');
    expect(g.current().text).toBe('구역을 클리어해 별을 얻고, 상점에서 무기를 진화시켜요');
    expect(g.tick(5.9)).toBe(false);
    expect(g.tick(0.2)).toBe(true);
    expect(g.finished).toBe(true);
    expect(g.current()).toBeNull();
  });

  test('events for other steps are ignored', () => {
    const g = createGuide(false);
    expect(g.notify('fired')).toBe(false);
    expect(g.tick(10)).toBe(false);
    expect(g.current().id).toBe('move');
  });
});

describe('alarm', () => {
  test('turns on at half destroyed', () => {
    expect(ALARM_RATIO).toBe(0.5);
    expect(alarmState(0.49).on).toBe(false);
    expect(alarmState(0.5).on).toBe(true);
  });

  test('bulbs go out as the zone is wrecked', () => {
    expect(alarmState(0.75).litFraction).toBeCloseTo(0.25);
    expect(alarmState(1.2).litFraction).toBe(0);
    expect(alarmState(0).litFraction).toBe(1);
    expect(litCount(10, 0.25)).toBe(3);
    expect(litCount(10, 0)).toBe(0);
  });
});
