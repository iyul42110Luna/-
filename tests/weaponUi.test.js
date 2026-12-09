// @vitest-environment happy-dom
import { describe, test, expect, vi } from 'vitest';

// Icon drawing samples SVG geometry with isPointInFill, which the test DOM doesn't implement.
vi.mock('../src/ui/icons.js', () => ({
  drawIcon: () => document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
}));

const { createShop } = await import('../src/ui/shop.js');
const { createHud } = await import('../src/ui/hud.js');
const { createInitialProgress } = await import('../src/state/progress.js');

function shopWith(progress) {
  document.body.innerHTML = '<div id="ui"></div>';
  const handlers = { onBuy: vi.fn(), onUnlock: vi.fn(), onClose: vi.fn() };
  let p = progress;
  const shop = createShop(document.getElementById('ui'), { getProgress: () => p, ...handlers });
  shop.open();
  return { shop, handlers, setProgress: (q) => { p = q; shop.render(); } };
}

/** The .shop-item whose name is exactly `name`. */
const row = (name) => [...document.querySelectorAll('.shop-item')].find((r) => r.querySelector('.name')?.textContent === name);
const shown = (el) => {
  for (let e = el; e; e = e.parentElement) if (e.style?.display === 'none') return false;
  return true;
};

describe('shop: weapon unlocks', () => {
  test('lists unlocks with star prices and disables them when short', () => {
    shopWith({ ...createInitialProgress(), stars: 6 });
    const laser = row('빨간 코 레이저');
    const cane = row('지팡이 사탕 부메랑');
    expect(laser.querySelector('.price').textContent).toBe('5');
    expect(laser.querySelector('button').textContent).toBe('해금');
    expect(laser.querySelector('button').disabled).toBe(false);
    expect(cane.querySelector('.price').textContent).toBe('10');
    expect(cane.querySelector('button').disabled).toBe(true);
  });

  test('clicking unlock calls onUnlock with the weapon id', () => {
    const { handlers } = shopWith({ ...createInitialProgress(), stars: 6 });
    row('빨간 코 레이저').querySelector('button').click();
    expect(handlers.onUnlock).toHaveBeenCalledWith('laser');
  });

  test('an unlocked weapon shows as done', () => {
    const base = createInitialProgress();
    shopWith({ ...base, unlocked: { ...base.unlocked, laser: true } });
    const btn = row('빨간 코 레이저').querySelector('button');
    expect(btn.textContent).toBe('해금됨');
    expect(btn.disabled).toBe(true);
  });

  test('upgrade groups for locked weapons are hidden until unlocked', () => {
    const base = createInitialProgress();
    const { setProgress } = shopWith(base);
    expect(shown(row('레이저 연사'))).toBe(false);
    expect(shown(row('선물 폭탄 연사'))).toBe(true);
    expect(shown(row('루돌프 이동 속도'))).toBe(true);
    setProgress({ ...base, unlocked: { ...base.unlocked, laser: true } });
    expect(shown(row('레이저 연사'))).toBe(true);
    expect(shown(row('부메랑 연사'))).toBe(false);
  });
});

describe('hud: weapon slots', () => {
  test('marks the active and locked weapon slots', () => {
    document.body.innerHTML = '<div id="ui"></div>';
    const hud = createHud(document.getElementById('ui'));
    hud.update({
      gears: 0, stars: 0, zoneName: '포장 라인', ratio: 0, weaponName: '빨간 코 레이저',
      weaponId: 'laser', unlocked: { laser: true, cane: false, ornament: false },
    });
    const slots = [...document.querySelectorAll('.slot')];
    expect(slots.map((s) => s.querySelector('.key').textContent)).toEqual(['1', '2', '3', '4']);
    expect(slots.map((s) => s.classList.contains('active'))).toEqual([false, true, false, false]);
    expect(slots.map((s) => s.classList.contains('locked'))).toEqual([false, false, true, true]);
  });
});
