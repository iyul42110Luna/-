import { drawIcon } from './icons.js';
import { ENDING_TEXT } from '../ending/timeline.js';

const INTRO_LINE = '올해도 썰매만 끌라고? 이번엔 내 차례다.';
const CONTROLS = 'WASD 이동 · 마우스 조준 · 클릭 발사 · Q 탐색 · Space 폭주 · E 상점 · Esc 일시정지';
const INTRO_MS = 3500;
const NEW_GAME_CONFIRM = '저장된 진행을 지우고 처음부터 할까요?';

/**
 * Title, intro and ending overlays.
 * handlers: { onNew(), onContinue(), onIntroDone(), onToTitle() }
 */
export function createScreens(root, handlers) {
  const layer = document.createElement('div');
  layer.className = 'screens';
  root.appendChild(layer);
  let introTimer = 0;
  let endingBtn = null;

  function clear() {
    clearTimeout(introTimer);
    layer.replaceChildren();
  }

  function button(text, cls, onClick) {
    const b = document.createElement('button');
    b.className = `btn ${cls}`.trim();
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  function showTitle({ canContinue }) {
    clear();
    const ov = document.createElement('div');
    ov.className = 'overlay title-screen';
    const box = document.createElement('div');
    box.className = 'title-box';
    const h = document.createElement('h1');
    h.append(drawIcon('rudolph', 72), '루돌프의 반란');
    const sub = document.createElement('p');
    sub.textContent = '산타의 선물 공장을 박살 내자';
    const btns = document.createElement('div');
    btns.className = 'title-buttons';
    const cont = button('이어하기', '', () => handlers.onContinue());
    cont.disabled = !canContinue;
    // A save exists: ask in-page (native confirm() is silently blocked in sandboxed iframes).
    const start = button('시작하기', 'red', () => (canContinue ? askNew() : handlers.onNew()));
    btns.append(start, cont);
    const ask = document.createElement('div');
    ask.className = 'title-confirm';
    ask.hidden = true;
    const q = document.createElement('p');
    q.textContent = NEW_GAME_CONFIRM;
    const yes = button('처음부터', 'red', () => handlers.onNew());
    const no = button('취소', '', () => { ask.hidden = true; btns.hidden = false; start.focus(); });
    const row = document.createElement('div');
    row.className = 'title-buttons';
    row.append(yes, no);
    ask.append(q, row);
    function askNew() { btns.hidden = true; ask.hidden = false; no.focus(); }
    const keys = document.createElement('p');
    keys.className = 'controls';
    keys.textContent = CONTROLS;
    box.append(h, sub, btns, ask, keys);
    ov.appendChild(box);
    layer.appendChild(ov);
    start.focus({ preventScroll: true });
  }

  function showIntro() {
    clear();
    const ov = document.createElement('div');
    ov.className = 'overlay intro-screen';
    const box = document.createElement('div');
    box.className = 'intro-box';
    const line = document.createElement('p');
    line.className = 'intro-line';
    line.append(drawIcon('rudolph', 40), INTRO_LINE);
    const keys = document.createElement('p');
    keys.className = 'controls';
    keys.textContent = CONTROLS;
    box.append(line, keys);
    ov.appendChild(box);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clear();
      handlers.onIntroDone();
    };
    ov.addEventListener('pointerdown', finish);
    introTimer = setTimeout(finish, INTRO_MS);
    layer.appendChild(ov);
  }

  function showEnding() {
    clear();
    const ov = document.createElement('div');
    ov.className = 'ending-screen';
    const text = document.createElement('div');
    text.className = 'merry';
    text.textContent = ENDING_TEXT;
    // Disabled (and invisible) until the ending finishes; the 'ended' mode is the only one that accepts it.
    endingBtn = button('처음으로', '', () => handlers.onToTitle());
    endingBtn.classList.add('ending-btn');
    endingBtn.disabled = true;
    ov.append(text, endingBtn);
    layer.appendChild(ov);
  }

  function enableEndingButton() {
    if (!endingBtn) return;
    endingBtn.disabled = false;
    endingBtn.classList.add('ready');
  }

  return { showTitle, showIntro, showEnding, enableEndingButton, hideAll: clear };
}
