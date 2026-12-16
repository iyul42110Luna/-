// @vitest-environment happy-dom
import { describe, test, expect, vi, afterEach } from 'vitest';

vi.mock('../src/ui/icons.js', () => ({
  drawIcon: () => document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
}));

const { createPauseMenu } = await import('../src/ui/pauseMenu.js');
const { createGuideBubble } = await import('../src/ui/guideBubble.js');
const { createAchievementPopup } = await import('../src/ui/achievementPopup.js');
const { DEFAULT_SETTINGS } = await import('../src/state/settings.js');

const root = () => { document.body.innerHTML = '<div id="ui"></div>'; return document.getElementById('ui'); };
const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent);
const byText = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent === t);

function menu(settings = { ...DEFAULT_SETTINGS }, done = []) {
  const h = { onResume: vi.fn(), onVolume: vi.fn(), onSfxVolume: vi.fn(), onToggleShake: vi.fn(), onToggleLowSpec: vi.fn(), onToTitle: vi.fn() };
  let s = settings;
  const m = createPauseMenu(root(), { getSettings: () => s, getAchievements: () => ({ version: 1, done, total: 0 }), ...h });
  m.open();
  return { m, h, set: (x) => { s = x; m.render(); } };
}

describe('pause menu', () => {
  test('shows the saved music volume and allows muting', () => {
    const { h } = menu();
    expect(buttons()).toEqual(['계속하기', '도전 과제', '화면 흔들림: 켜짐', '저사양 모드: 꺼짐', '처음으로']);
    const slider = document.querySelector('input[type=range]');
    expect(slider.value).toBe('80');
    slider.value = '0';
    slider.dispatchEvent(new Event('input'));
    expect(h.onVolume).toHaveBeenCalledWith(0);
    expect(slider.parentElement.textContent).toContain('꺼짐');
    const sfx = document.querySelectorAll('input[type=range]')[1];
    expect(sfx.value).toBe('65');
    sfx.value = '35';
    sfx.dispatchEvent(new Event('input'));
    expect(h.onSfxVolume).toHaveBeenCalledWith(0.35);
    expect(h.onVolume).toHaveBeenCalledTimes(1);
  });

  test('buttons call their handlers and labels follow the settings', () => {
    const { h, set } = menu();
    byText('화면 흔들림: 켜짐').click();
    expect(h.onToggleShake).toHaveBeenCalled();
    byText('계속하기').click();
    expect(h.onResume).toHaveBeenCalled();
    byText('처음으로').click();
    expect(h.onToTitle).toHaveBeenCalled();
    set({ ...DEFAULT_SETTINGS, shake: false, lowSpec: true });
    expect(buttons()).toContain('화면 흔들림: 꺼짐');
    expect(buttons()).toContain('저사양 모드: 켜짐');
  });

  test('achievement list shows all ten and marks the done ones', () => {
    menu(undefined, ['first', 'merry']);
    byText('도전 과제').click();
    const rows = [...document.querySelectorAll('.ach-row')];
    expect(rows).toHaveLength(10);
    expect(rows.filter((r) => r.classList.contains('done'))).toHaveLength(2);
    expect(rows[2].textContent).toContain('일직선');
    expect(rows[2].textContent).toContain('+120 톱니');
    byText('돌아가기').click();
    expect(buttons()[0]).toBe('계속하기');
  });

  test('close hides it', () => {
    const { m } = menu();
    m.close();
    expect(document.querySelector('.overlay').style.display).toBe('none');
  });
});

describe('guide bubble and achievement popup', () => {
  afterEach(() => vi.useRealTimers());

  test('guide bubble shows and hides text', () => {
    const b = createGuideBubble(root());
    b.show('WASD로 이동해요');
    const el = document.querySelector('.guide-bubble');
    expect(el.textContent).toBe('WASD로 이동해요');
    expect(el.classList.contains('show')).toBe(true);
    b.hide();
    expect(el.classList.contains('show')).toBe(false);
  });

  test('popups queue one after another', () => {
    vi.useFakeTimers();
    const p = createAchievementPopup(root());
    p.show({ name: '첫 파괴', gears: 20 });
    p.show({ name: '한 방에 셋', gears: 60 });
    const el = document.querySelector('.ach-popup');
    expect(el.textContent).toContain('도전 과제 달성! 첫 파괴 +20 톱니');
    vi.advanceTimersByTime(3600);
    expect(el.textContent).toContain('한 방에 셋 +60 톱니');
    vi.advanceTimersByTime(3600);
    expect(el.classList.contains('show')).toBe(false);
  });
});
