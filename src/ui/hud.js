import { drawIcon } from './icons.js';
import { WEAPONS } from '../weapons/catalog.js';

function chip(iconKey, cls = '') {
  const el = document.createElement('div');
  el.className = `chip ${cls}`.trim();
  if (iconKey) el.appendChild(drawIcon(iconKey, 26));
  const text = document.createElement('span');
  el.appendChild(text);
  return { el, text };
}

export function createHud(root) {
  const hud = document.createElement('div');
  hud.className = 'hud';

  const top = document.createElement('div');
  top.className = 'hud-row hud-top';
  const left = document.createElement('div');
  left.className = 'hud-group';
  const right = document.createElement('div');
  right.className = 'hud-group';
  const gears = chip('gear');
  const stars = chip('star');
  const zone = chip('machine');
  const ratio = chip('crack');
  left.append(gears.el, stars.el);
  right.append(zone.el, ratio.el);
  top.append(left, right);

  // --- bottom: weapon slots 1-4, then the current weapon's name and the shop hint
  const bottom = document.createElement('div');
  bottom.className = 'hud-row hud-bottom';
  const slotsEl = document.createElement('div');
  slotsEl.className = 'chip slots';
  const slots = {};
  WEAPONS.forEach((w, i) => {
    const s = document.createElement('div');
    s.className = 'slot';
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(i + 1);
    s.append(key, drawIcon(w.icon, 26));
    slotsEl.appendChild(s);
    slots[w.id] = s;
  });
  const weapon = document.createElement('div');
  weapon.className = 'chip weapon';
  const weaponName = document.createElement('span');
  const hint = document.createElement('span');
  hint.className = 'hint';
  hint.textContent = 'E 상점';
  weapon.append(weaponName, hint);
  bottom.append(slotsEl, weapon);

  const toastEl = document.createElement('div');
  toastEl.className = 'toast';

  hud.append(top, bottom, toastEl);
  root.appendChild(hud);

  let last = '';
  let toastTimer = 0;

  return {
    el: hud,
    show(v) { hud.style.display = v ? '' : 'none'; },
    update({ gears: g, stars: s, zoneName, ratio: r, weaponName: w, weaponId = 'bomb', unlocked = {} }) {
      const pct = Math.floor(r * 100);
      const locks = WEAPONS.map((x) => (x.starCost === 0 || unlocked[x.id] ? 1 : 0)).join('');
      const sig = `${g}|${s}|${zoneName}|${pct}|${w}|${weaponId}|${locks}`;
      if (sig === last) return;
      last = sig;
      gears.text.textContent = Math.floor(g).toLocaleString('ko-KR');
      stars.text.textContent = Math.floor(s).toLocaleString('ko-KR');
      zone.text.textContent = zoneName;
      ratio.text.textContent = `${pct}%`;
      weaponName.textContent = w;
      for (const x of WEAPONS) {
        slots[x.id].classList.toggle('active', x.id === weaponId);
        slots[x.id].classList.toggle('locked', !(x.starCost === 0 || unlocked[x.id]));
      }
    },
    toast(text, ms = 2600) {
      toastEl.textContent = text;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
    },
  };
}
