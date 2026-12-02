// @vitest-environment happy-dom
import { describe, test, expect, vi, beforeEach } from 'vitest';

// Icon drawing samples SVG geometry with isPointInFill, which the test DOM doesn't implement.
vi.mock('../src/ui/icons.js', () => ({
  drawIcon: () => document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
}));

const { createScreens } = await import('../src/ui/screens.js');

function setup() {
  document.body.innerHTML = '<div id="ui"></div>';
  const handlers = { onNew: vi.fn(), onContinue: vi.fn(), onIntroDone: vi.fn(), onToTitle: vi.fn() };
  const screens = createScreens(document.getElementById('ui'), handlers);
  return { screens, handlers };
}
const buttonByText = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent === text);

describe('ending button', () => {
  beforeEach(() => vi.useRealTimers());

  test('stays disabled while the ending is still playing', () => {
    const { screens, handlers } = setup();
    screens.showEnding();
    const btn = buttonByText('처음으로');
    expect(btn.disabled).toBe(true);
    btn.click();
    expect(handlers.onToTitle).not.toHaveBeenCalled();
  });

  test('works once the ending has finished', () => {
    const { screens, handlers } = setup();
    screens.showEnding();
    screens.enableEndingButton();
    buttonByText('처음으로').click();
    expect(handlers.onToTitle).toHaveBeenCalledTimes(1);
  });
});

describe('new game confirmation (no native confirm(), which sandboxed iframes block)', () => {
  test('without a save, 시작하기 starts right away', () => {
    const { screens, handlers } = setup();
    screens.showTitle({ canContinue: false });
    buttonByText('시작하기').click();
    expect(handlers.onNew).toHaveBeenCalledTimes(1);
  });

  test('with a save, 시작하기 asks in-page first; 취소 keeps the save', () => {
    const confirmSpy = vi.spyOn(globalThis, 'confirm');
    const { screens, handlers } = setup();
    screens.showTitle({ canContinue: true });
    buttonByText('시작하기').click();
    expect(handlers.onNew).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('저장된 진행을 지우고 처음부터 할까요?');
    buttonByText('취소').click();
    expect(handlers.onNew).not.toHaveBeenCalled();
    expect(buttonByText('시작하기')).toBeTruthy();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  test('with a save, confirming starts a new game', () => {
    const { screens, handlers } = setup();
    screens.showTitle({ canContinue: true });
    buttonByText('시작하기').click();
    buttonByText('처음부터').click();
    expect(handlers.onNew).toHaveBeenCalledTimes(1);
  });
});
