import './ui/ui.css';
import { createGame } from './game.js';
import { loadProgress, saveProgress } from './state/save.js';
import { buyUpgrade } from './state/progress.js';
import { destructionRatio } from './world/zoneState.js';
import { nextMode } from './systems/modes.js';
import { attachCombat } from './systems/combat.js';
import { createEffects } from './render/effects.js';
import { warmIcons } from './ui/icons.js';
import { createHud } from './ui/hud.js';
import { createShop } from './ui/shop.js';

const params = new URLSearchParams(location.search);
const ui = document.getElementById('ui');
warmIcons();

let mode = 'playing';
let lastSave = 0;

function persist(progress, force = false) {
  const now = performance.now();
  if (force || now - lastSave > 10000) {
    saveProgress(progress);
    lastSave = now;
  }
}

const game = createGame({
  container: document.getElementById('app'),
  progress: loadProgress(),
  onProgress: (p, reason) => persist(p, reason === 'buy'),
  onModeEvent: (e) => dispatch(e),
});
const hud = createHud(ui);
const effects = createEffects(game.scene, game);
attachCombat(game, effects, hud);
const shop = createShop(ui, {
  getProgress: () => game.progress,
  onBuy: (id) => {
    const next = buyUpgrade(game.progress, id);
    if (next === game.progress) return;
    game.setProgress(next);
    game.onProgress(next, 'buy');
    shop.render();
  },
  onClose: () => dispatch('toggleShop'),
});

function enter(m) {
  mode = m;
  game.setPaused(m !== 'playing');
  if (m === 'shop') shop.open();
  else shop.close();
}

function dispatch(event) {
  const m = nextMode(mode, event);
  if (m !== mode) enter(m);
}

game.hooks.push(() => {
  if (game.input.takePressed('KeyE')) dispatch('toggleShop');
  hud.update({
    gears: game.progress.gears,
    stars: game.progress.stars,
    zoneName: game.zone.name,
    ratio: destructionRatio(game.state),
    weaponName: '선물 폭탄',
  });
});

addEventListener('visibilitychange', () => { if (document.hidden) persist(game.progress, true); });
addEventListener('pagehide', () => persist(game.progress, true));

game.autoplay = params.has('autoplay');
game.start();
enter('playing');
if (params.has('sim')) game.fastForward(Number(params.get('sim')) || 0);
if (params.has('shop')) dispatch('toggleShop');
