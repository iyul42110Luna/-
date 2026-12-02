import { UPGRADES } from '../config.js';
import { upgradeCost, canBuy } from '../state/progress.js';
import { drawIcon } from './icons.js';

/** Upgrade shop overlay. `onBuy(id)` performs the purchase; `onClose()` asks to close. */
export function createShop(root, { getProgress, onBuy, onClose }) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.style.display = 'none';
  const panel = document.createElement('div');
  panel.className = 'panel';

  const h = document.createElement('h2');
  h.append(drawIcon('gear', 30), '업그레이드 상점');
  const sub = document.createElement('p');
  sub.className = 'sub';
  const have = document.createElement('span');
  sub.append('가진 톱니', drawIcon('gear', 18), have);

  const list = document.createElement('div');
  list.className = 'shop-list';
  const rows = {};
  for (const [id, def] of Object.entries(UPGRADES)) {
    const row = document.createElement('div');
    row.className = 'shop-item';
    const info = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = def.label;
    const lv = document.createElement('div');
    lv.className = 'lv';
    info.append(name, lv);
    const price = document.createElement('div');
    price.className = 'price';
    const priceText = document.createElement('span');
    price.append(drawIcon('gear', 18), priceText);
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.addEventListener('click', () => onBuy(id));
    row.append(info, price, btn);
    list.appendChild(row);
    rows[id] = { lv, price, priceText, btn };
  }

  const foot = document.createElement('div');
  foot.className = 'foot';
  const close = document.createElement('button');
  close.className = 'btn red';
  close.textContent = '닫기';
  close.addEventListener('click', () => onClose());
  const hint = document.createElement('div');
  hint.textContent = 'E 키로 닫기';
  hint.style.marginTop = '8px';
  foot.append(close, hint);

  panel.append(h, sub, list, foot);
  overlay.appendChild(panel);
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) onClose(); });
  root.appendChild(overlay);

  function render() {
    const p = getProgress();
    have.textContent = Math.floor(p.gears).toLocaleString('ko-KR');
    for (const [id, def] of Object.entries(UPGRADES)) {
      const r = rows[id];
      const level = p.upgrades[id];
      const max = level >= def.maxLevel;
      r.lv.textContent = `Lv ${level}/${def.maxLevel}`;
      r.price.style.visibility = max ? 'hidden' : '';
      r.priceText.textContent = max ? '' : upgradeCost(id, level).toLocaleString('ko-KR');
      r.btn.textContent = max ? 'MAX' : '구매';
      r.btn.disabled = max || !canBuy(p, id);
    }
  }

  return {
    open() { render(); overlay.style.display = ''; },
    close() { overlay.style.display = 'none'; },
    render,
  };
}
