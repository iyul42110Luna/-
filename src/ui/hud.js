import { drawIcon } from './icons.js';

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

  const bottom = document.createElement('div');
  bottom.className = 'hud-row hud-bottom';
  const weapon = document.createElement('div');
  weapon.className = 'chip weapon';
  const key = document.createElement('span');
  key.className = 'key';
  key.textContent = '1';
  const weaponName = document.createElement('span');
  const hint = document.createElement('span');
  hint.className = 'hint';
  hint.textContent = 'E 상점';
  weapon.append(key, drawIcon('bomb', 26), weaponName, hint);
  bottom.append(weapon);

  const toastEl = document.createElement('div');
  toastEl.className = 'toast';

  hud.append(top, bottom, toastEl);
  root.appendChild(hud);

  let last = '';
  let toastTimer = 0;

  return {
    el: hud,
    show(v) { hud.style.display = v ? '' : 'none'; },
    update({ gears: g, stars: s, zoneName, ratio: r, weaponName: w }) {
      const pct = Math.floor(r * 100);
      const sig = `${g}|${s}|${zoneName}|${pct}|${w}`;
      if (sig === last) return;
      last = sig;
      gears.text.textContent = Math.floor(g).toLocaleString('ko-KR');
      stars.text.textContent = Math.floor(s).toLocaleString('ko-KR');
      zone.text.textContent = zoneName;
      ratio.text.textContent = `${pct}%`;
      weaponName.textContent = w;
    },
    toast(text, ms = 2600) {
      toastEl.textContent = text;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
    },
  };
}
