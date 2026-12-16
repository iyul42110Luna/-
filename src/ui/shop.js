import { UPGRADES } from '../config.js';
import { upgradeCost, canBuy } from '../state/progress.js';
import { WEAPONS, weaponById } from '../weapons/catalog.js';
import { currentWeapon, nextWeapon, canEvolve, EVOLVE_STARS } from '../weapons/evolution.js';
import { drawIcon } from './icons.js';
import { weaponLevel, weaponMaxLevel, weaponTier } from '../weapons/looks.js';
import { prepareMenu } from './menuFocus.js';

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
 * Upgrade shop overlay: how far the next evolution is, then the current weapon's upgrades and the
 * shared ones (gears). Other weapons' groups stay hidden.
 */
export function createShop(root, { getProgress, onBuy, onEvolve, onClose }) {
  const overlay = el('div', 'overlay');
  overlay.style.display = 'none';
  const panel = el('div', 'panel');

  const h = el('h2');
  h.id = 'shop-heading';
  prepareMenu(panel, h.id);
  h.append(drawIcon('gear', 30), '업그레이드 상점');
  const sub = el('p', 'sub');
  const haveGears = el('span');
  const haveStars = el('span');
  sub.append('가진 톱니', drawIcon('gear', 18), haveGears, '  별', drawIcon('star', 18), haveStars);

  const evolveLine = el('div', 'evolve-line');
  const evolveText = el('span', 'evolve-text');
  const evolveBtn = el('button', 'btn red');
  evolveBtn.append('진화 ', drawIcon('star', 16), ` ${EVOLVE_STARS}`);
  evolveBtn.addEventListener('click', () => onEvolve());
  evolveLine.append(evolveText, evolveBtn);
  const list = el('div', 'shop-list');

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
  const hint = el('div', null, 'E 또는 Esc 키로 닫기');
  hint.style.marginTop = '8px';
  foot.append(close, hint);

  panel.append(h, sub, evolveLine, list, foot);
  overlay.appendChild(panel);
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) onClose(); });
  root.appendChild(overlay);

  function render() {
    const focused = panel.contains(document.activeElement) ? document.activeElement : null;
    const p = getProgress();
    haveGears.textContent = Math.floor(p.gears).toLocaleString('ko-KR');
    haveStars.textContent = Math.floor(p.stars).toLocaleString('ko-KR');

    const current = currentWeapon(p);
    const next = nextWeapon(p);
    evolveText.textContent = next ? `다음 진화: ${weaponById(next).name}` : `최종 무기: ${weaponById(current).name}`;
    evolveBtn.style.display = next ? '' : 'none';
    evolveBtn.disabled = !canEvolve(p);

    for (const { group, weapon, badge } of Object.values(groups)) {
      group.style.display = weapon && weapon !== current ? 'none' : '';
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
    if (focused?.matches('button') && (focused.disabled || !focused.getClientRects().length)) {
      panel.focus({ preventScroll: true });
    }
  }

  return {
    open() {
      render();
      overlay.style.display = '';
      panel.scrollTop = 0;
      panel.focus({ preventScroll: true });
    },
    close() { overlay.style.display = 'none'; },
    render,
  };
}
