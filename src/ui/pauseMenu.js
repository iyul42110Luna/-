import { drawIcon } from './icons.js';
import { ACHIEVEMENTS } from '../systems/achievements.js';

const onOff = (v) => (v ? '켜짐' : '꺼짐');

function btn(text, cls, onClick) {
  const b = document.createElement('button');
  b.className = `btn ${cls}`.trim();
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

/**
 * Esc pause menu: resume, achievement list, screen shake, low-spec mode, back to title.
 * The volume setting is stored but has no control until the game has sound.
 */
export function createPauseMenu(root, { getSettings, getAchievements, onResume, onToggleShake, onToggleLowSpec, onToTitle }) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.style.display = 'none';
  const panel = document.createElement('div');
  panel.className = 'panel pause-panel';
  overlay.appendChild(panel);
  root.appendChild(overlay);
  let view = 'menu';

  function heading(icon, text) {
    const h = document.createElement('h2');
    h.append(drawIcon(icon, 30), text);
    return h;
  }

  function renderMenu() {
    const s = getSettings();
    const list = document.createElement('div');
    list.className = 'pause-buttons';
    list.append(
      btn('계속하기', '', () => onResume()),
      btn('도전 과제', '', () => { view = 'achievements'; render(); }),
      btn(`화면 흔들림: ${onOff(s.shake)}`, 'ghost', () => onToggleShake()),
      btn(`저사양 모드: ${onOff(s.lowSpec)}`, 'ghost', () => onToggleLowSpec()),
      btn('처음으로', 'red', () => onToTitle()),
    );
    const hint = document.createElement('div');
    hint.className = 'foot';
    hint.textContent = 'Esc 키로 계속하기';
    panel.replaceChildren(heading('pause', '일시정지'), list, hint);
  }

  function renderAchievements() {
    const done = new Set(getAchievements().done);
    const sub = document.createElement('p');
    sub.className = 'sub';
    sub.textContent = `${done.size} / ${ACHIEVEMENTS.length} 달성`;
    const list = document.createElement('div');
    list.className = 'shop-list';
    for (const a of ACHIEVEMENTS) {
      const row = document.createElement('div');
      row.className = `shop-item ach-row${done.has(a.id) ? ' done' : ''}`;
      const info = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = a.name;
      const desc = document.createElement('div');
      desc.className = 'lv';
      desc.textContent = a.desc;
      info.append(name, desc);
      const reward = document.createElement('div');
      reward.className = 'price';
      const t = document.createElement('span');
      t.textContent = `+${a.gears} 톱니`;
      reward.append(drawIcon('gear', 18), t);
      const mark = document.createElement('div');
      mark.className = 'ach-mark';
      mark.textContent = done.has(a.id) ? '달성' : '';
      row.append(info, reward, mark);
      list.appendChild(row);
    }
    const foot = document.createElement('div');
    foot.className = 'foot';
    foot.appendChild(btn('돌아가기', '', () => { view = 'menu'; render(); }));
    panel.replaceChildren(heading('trophy', '도전 과제'), sub, list, foot);
  }

  function render() {
    if (view === 'achievements') renderAchievements();
    else renderMenu();
  }

  return {
    open() { view = 'menu'; render(); overlay.style.display = ''; },
    close() { overlay.style.display = 'none'; },
    render,
  };
}
