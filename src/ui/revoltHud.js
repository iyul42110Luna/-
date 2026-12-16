import { Vector3 } from 'three';
import { CHARGE_HITS, COMBO_WINDOW, RUSH_SECONDS } from '../systems/revolt.js';
import { createRushTrail, createTargetLines } from '../render/revoltEffects.js';

export function createRevoltHud(root, game) {
  const panel = document.createElement('div');
  panel.className = 'revolt';
  panel.innerHTML = `
    <div class="revolt-left">
      <div class="power"><strong></strong><div class="meter"><i></i></div></div>
      <div class="chain"><b></b><span></span><div class="meter"><i></i></div></div>
    </div>
    <div class="revolt-right">
      <div class="anger"><strong></strong><div class="meter"><i></i></div></div>
      <div class="santa-line"></div>
    </div>
    <div class="scan-hint"></div>`;
  root.appendChild(panel);
  const find = s => panel.querySelector(s);
  const power = find('.power'), label = find('.power strong'), fill = find('.power i');
  const combo = find('.chain'), count = find('.chain b'), rank = find('.chain span'), timer = find('.chain i');
  const anger = find('.anger strong'), heat = find('.anger i'), speech = find('.santa-line'), hint = find('.scan-hint');
  const capacity = Math.max(...game.factory.zones.map(z => z.objects.length));
  const outline = createTargetLines(game.scene, capacity);
  const trail = createRushTrail(game.scene);
  const projected = new Vector3();
  const arrows = [];
  function text(el, value) { if (el.textContent !== value) el.textContent = value; }
  function markTargets(targets) {
    outline(targets);
    let used = 0;
    const w = innerWidth / 2, h = innerHeight / 2;
    for (const d of targets) {
      projected.set(d.x, d.ny * 0.25, d.z).project(game.camera);
      const sign = projected.z > 1 ? -1 : 1;
      const x = projected.x * w * sign, y = -projected.y * h * sign;
      if (sign > 0 && Math.abs(x) < w - 6 && Math.abs(y) < h - 6) continue;
      const k = Math.max(0.001, Math.abs(x) / Math.max(1, w - 24), Math.abs(y) / Math.max(1, h - 84));
      const left = w + x / k;
      const top = h + y / k;
      let duplicate = false;
      for (let i = 0; i < used; i++) {
        const other = arrows[i];
        if (Math.hypot(left - other.x, top - other.y) < 42) { duplicate = true; break; }
      }
      if (duplicate) continue;
      if (!arrows[used]) {
        const arrow = document.createElement('div');
        arrow.className = 'target-arrow';
        arrow.textContent = '➤';
        panel.appendChild(arrow);
        arrows.push({ el: arrow });
      }
      const arrow = arrows[used++];
      arrow.x = left;
      arrow.y = top;
      arrow.el.hidden = false;
      arrow.el.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%) rotate(${Math.atan2(y, x)}rad)`;
    }
    for (let i = used; i < arrows.length; i++) arrows[i].el.hidden = true;
  }
  return (playing, dt, zone, ratio, remaining) => {
    const s = game.revolt;
    panel.hidden = !playing;
    trail(game.rudolph.group.position, dt, playing && s.rush > 0);
    if (!playing) { outline([]); return; }
    const ready = s.charge === CHARGE_HITS;
    power.classList.toggle('charged', ready || s.rush > 0);
    text(label, s.rush ? `폭주 중  ·  ${s.rush.toFixed(1)}초` : ready ? 'SPACE  폭주 발동!' : `폭주  ${s.charge} / ${CHARGE_HITS}`);
    fill.style.transform = `scaleX(${s.rush ? s.rush / RUSH_SECONDS : s.charge / CHARGE_HITS})`;
    combo.hidden = s.count < 2;
    if (!combo.hidden) {
      const [, mult, title] = s.tier;
      text(count, `${s.count} COMBO`);
      text(rank, title ? `${title}  ·  톱니 ×${mult.toFixed(1)}` : '다음 파괴부터 톱니 ×1.2');
      timer.style.transform = `scaleX(${s.comboTime / COMBO_WINDOW})`;
    }
    text(anger, `산타 분노  ${Math.floor(100 * ratio)}%`);
    heat.style.transform = `scaleX(${ratio})`;
    speech.hidden = !s.speechTime;
    if (!speech.hidden) text(speech, '🎅  ' + s.speech);
    const core = game.factory.core;
    const open = game.state.coreOpen && zone.index === core.zone && game.state.machines.get(core.id).alive;
    const auto = remaining.length <= 3;
    markTargets(open ? [core] : auto || s.scan ? remaining.map(m => m.def) : []);
    text(hint, open ? '메인 코어 노출!' : !remaining.length ? '구역 완료' :
      auto ? `마지막 목표  ${remaining.length}개` : s.scan ? `탐색 중  ${Math.ceil(s.scan)}초` : 'Q  남은 목표 찾기');
  };
}
