import { UPGRADES } from '../config.js';
import { upgradeCost, canBuy, isUnlocked, canUnlock } from '../state/progress.js';
import { WEAPONS, LOCKABLE, weaponById } from '../weapons/catalog.js';
import { drawIcon } from './icons.js';
import { weaponLevel, weaponMaxLevel, weaponTier } from '../weapons/looks.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/** One shop row: name (+ level line), price with an icon, and a button. */
function makeRow(name, iconKey, onClick) {
  const row = el('div', 'shop-item');
  const info = el('div');
  const nameEl = el('div', 'name', name);
  const lv = el('div', 'lv');
  info.append(nameEl, lv);
  const price = el('div', 'price');
  const priceText = el('span');
  price.append(drawIcon(iconKey, 18), priceText);
  const btn = el('button', 'btn');
  btn.addEventListener('click', onClick);
  row.append(info, price, btn);
  return { row, lv, price, priceText, btn };
}

/**
 * Upgrade shop overlay: weapon unlocks (stars) on top, then upgrades grouped by weapon (gears).
 * Groups for weapons that are still locked stay hidden.
 */
export function createShop(root, { getProgress, onBuy, onUnlock, onClose }) {
  const overlay = el('div', 'overlay');
  overlay.style.display = 'none';
  const panel = el('div', 'panel');

  const h = el('h2');
  h.append(drawIcon('gear', 30), '업그레이드 상점');
  const sub = el('p', 'sub');
  const haveGears = el('span');
  const haveStars = el('span');
  sub.append('가진 톱니', drawIcon('gear', 18), haveGears, '  별', drawIcon('star', 18), haveStars);

  const list = el('div', 'shop-list');

  // --- weapon unlocks
  list.append(el('div', 'shop-group-title', '무기 해금'));
  const unlockRows = {};
  for (const id of LOCKABLE) {
    const w = weaponById(id);
    const r = makeRow(w.name, 'star', () => onUnlock(id));
    r.lv.textContent = `${WEAPONS.indexOf(w) + 1}번 키`;
    r.priceText.textContent = String(w.starCost);
    list.append(r.row);
    unlockRows[id] = r;
  }

  // --- upgrades, one group per weapon, then the shared ones
  const groups = {};
  const rows = {};
  const groupKeys = [...WEAPONS.map((w) => w.id), null];
  for (const key of groupKeys) {
    const group = el('div', 'shop-group');
    const title = el('div', 'shop-group-title');
    title.append(el('span', null, key ? weaponById(key).name : '공통'));
    const badge = key ? el('span', 'tier-badge') : null;
    if (badge) title.append(badge);
    group.append(title);
    for (const [id, def] of Object.entries(UPGRADES)) {
      if (def.weapon !== key) continue;
      const r = makeRow(def.label, 'gear', () => onBuy(id));
      group.append(r.row);
      rows[id] = r;
    }
    list.append(group);
    groups[key ?? 'shared'] = { group, weapon: key, badge };
  }

  const foot = el('div', 'foot');
  const close = el('button', 'btn red', '닫기');
  close.addEventListener('click', () => onClose());
  const hint = el('div', null, 'E 키로 닫기');
  hint.style.marginTop = '8px';
  foot.append(close, hint);

  panel.append(h, sub, list, foot);
  overlay.appendChild(panel);
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) onClose(); });
  root.appendChild(overlay);

  function render() {
    const p = getProgress();
    haveGears.textContent = Math.floor(p.gears).toLocaleString('ko-KR');
    haveStars.textContent = Math.floor(p.stars).toLocaleString('ko-KR');

    for (const id of LOCKABLE) {
      const r = unlockRows[id];
      const done = isUnlocked(p, id);
      r.price.style.visibility = done ? 'hidden' : '';
      r.btn.textContent = done ? '해금됨' : '해금';
      r.btn.disabled = done || !canUnlock(p, id);
    }

    for (const { group, weapon, badge } of Object.values(groups)) {
      group.style.display = weapon && !isUnlocked(p, weapon) ? 'none' : '';
      if (badge) {
        const level = weaponLevel(p, weapon);
        badge.textContent = level >= weaponMaxLevel(weapon) ? `+${level} MAX` : `+${level}`;
        badge.dataset.tier = String(weaponTier(p, weapon));
      }
    }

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
