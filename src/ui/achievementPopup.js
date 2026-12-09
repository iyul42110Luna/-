import { drawIcon } from './icons.js';

const SHOW_MS = 3500;

/** Big "achievement unlocked" banner at the top; several unlocks play one after another. */
export function createAchievementPopup(root) {
  const el = document.createElement('div');
  el.className = 'ach-popup';
  root.appendChild(el);
  const queue = [];
  let busy = false;

  function next() {
    const a = queue.shift();
    if (!a) {
      busy = false;
      el.classList.remove('show');
      return;
    }
    busy = true;
    const text = document.createElement('span');
    text.textContent = `도전 과제 달성! ${a.name} +${a.gears} 톱니`;
    el.replaceChildren(drawIcon('trophy', 30), text);
    el.classList.add('show');
    setTimeout(next, SHOW_MS);
  }

  return {
    show(a) {
      queue.push(a);
      if (!busy) next();
    },
  };
}
