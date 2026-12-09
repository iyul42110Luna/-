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
  const handlers = { onBuy: vi.fn(), onEvolve: vi.fn(), onClose: vi.fn() };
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

describe('shop: one evolving weapon', () => {
  test('no unlock section any more', () => {
    shopWith({ ...createInitialProgress(), stars: 99 });
    expect(document.body.textContent).not.toContain('무기 해금');
    expect([...document.querySelectorAll('button')].some((b) => b.textContent === '해금')).toBe(false);
  });

  test('only the current weapon\'s upgrades (plus shared ones) are shown', () => {
    const base = createInitialProgress();
    const { setProgress } = shopWith(base);
    expect(shown(row('선물 폭탄 연사'))).toBe(true);
    expect(shown(row('레이저 연사'))).toBe(false);
    expect(shown(row('루돌프 이동 속도'))).toBe(true);
    setProgress({ ...base, unlocked: { ...base.unlocked, laser: true } });
    expect(shown(row('선물 폭탄 연사'))).toBe(false); // evolved away
    expect(shown(row('레이저 연사'))).toBe(true);
    expect(shown(row('부메랑 연사'))).toBe(false);
  });

  test('shows the next evolution and its star price', () => {
    const base = createInitialProgress();
    const { setProgress } = shopWith(base);
    const line = () => document.querySelector('.evolve-line .evolve-text').textContent;
    expect(line()).toBe('다음 진화: 빨간 코 레이저');
    setProgress({ ...base, unlocked: { laser: true, cane: true, ornament: true } });
    expect(line()).toBe('최종 무기: 장식볼 수류탄');
    expect(document.querySelector('.evolve-line button').style.display).toBe('none');
  });

  test('the evolve button needs a star and calls onEvolve', () => {
    const base = createInitialProgress();
    const { setProgress, handlers } = shopWith(base);
    const btn = () => document.querySelector('.evolve-line button');
    expect(btn().disabled).toBe(true);
    setProgress({ ...base, stars: 1 });
    expect(btn().disabled).toBe(false);
    btn().click();
    expect(handlers.onEvolve).toHaveBeenCalledTimes(1);
  });
});

describe('hud: evolution track', () => {
  test('marks weapons passed, the current one, and those still ahead', () => {
    document.body.innerHTML = '<div id="ui"></div>';
    const hud = createHud(document.getElementById('ui'));
    hud.update({
      gears: 0, stars: 0, zoneName: '포장 라인', ratio: 0, weaponName: '지팡이 사탕 부메랑', weaponId: 'cane',
    });
    const slots = [...document.querySelectorAll('.slot')];
    expect(slots).toHaveLength(4);
    expect(document.querySelectorAll('.slot .key')).toHaveLength(0); // no number keys
    expect(slots.map((s) => s.classList.contains('done'))).toEqual([true, true, false, false]);
    expect(slots.map((s) => s.classList.contains('active'))).toEqual([false, false, true, false]);
    expect(slots.map((s) => s.classList.contains('locked'))).toEqual([false, false, false, true]);
  });
});
