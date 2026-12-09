// @vitest-environment happy-dom
import { describe, test, expect, vi } from 'vitest';

vi.mock('../src/ui/icons.js', () => ({
  drawIcon: () => document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
}));

const { createShop } = await import('../src/ui/shop.js');
const { createInitialProgress } = await import('../src/state/progress.js');
const { UPGRADES } = await import('../src/config.js');

function shopWith(progress) {
  document.body.innerHTML = '<div id="ui"></div>';
  let p = progress;
  const shop = createShop(document.getElementById('ui'), {
    getProgress: () => p, onBuy: vi.fn(), onUnlock: vi.fn(), onClose: vi.fn(),
  });
  shop.open();
  return { setProgress: (q) => { p = q; shop.render(); } };
}

const badge = (weaponName) => {
  const title = [...document.querySelectorAll('.shop-group-title')].find((t) => t.firstChild?.textContent === weaponName);
  return title?.querySelector('.tier-badge');
};

describe('shop: enhancement badge per weapon', () => {
  test('shows +N next to each weapon group', () => {
    const base = createInitialProgress();
    const { setProgress } = shopWith(base);
    expect(badge('선물 폭탄').textContent).toBe('+0');
    setProgress({ ...base, upgrades: { ...base.upgrades, bombRange: 2, bombRate: 2 } });
    expect(badge('선물 폭탄').textContent).toBe('+4');
    expect(badge('선물 폭탄').dataset.tier).toBe('1');
  });

  test('a fully enhanced weapon shows MAX', () => {
    const base = createInitialProgress();
    const upgrades = { ...base.upgrades };
    for (const [id, d] of Object.entries(UPGRADES)) if (d.weapon === 'bomb') upgrades[id] = d.maxLevel;
    shopWith({ ...base, upgrades });
    expect(badge('선물 폭탄').textContent).toBe('+12 MAX');
    expect(badge('선물 폭탄').dataset.tier).toBe('3');
  });

  test('the shared group has no badge', () => {
    shopWith(createInitialProgress());
    expect(badge('공통')).toBeFalsy();
  });
});
