import './ui/ui.css';
import { UPGRADES } from './config.js';
import { createGame } from './game.js';
import { loadProgress, saveProgress, hasSave, clearSave } from './state/save.js';
import { buyUpgrade, createInitialProgress } from './state/progress.js';
import { evolve, evolveToast } from './weapons/evolution.js';
import { zoneRatio } from './world/zoneState.js';
import { nextMode } from './systems/modes.js';
import { attachCombat } from './systems/combat.js';
import { attachArsenal } from './systems/arsenal.js';
import { weaponById } from './weapons/catalog.js';
import { createEffects } from './render/effects.js';
import { createCutscene } from './ending/cutscene.js';
import { warmIcons } from './ui/icons.js';
import { createHud } from './ui/hud.js';
import { createShop } from './ui/shop.js';
import { createScreens } from './ui/screens.js';
import { tierUps, tierToast } from './weapons/looks.js';

const params = new URLSearchParams(location.search);
const ui = document.getElementById('ui');
warmIcons();

/** @type {import('./systems/modes.js').Mode} */
let mode = 'title';
let lastSave = 0;
let cutscene = null;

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
  onProgress: (p, reason) => persist(p, reason !== 'reward'),
  onModeEvent: (e) => dispatch(e),
});
const hud = createHud(ui);
const effects = createEffects(game.scene, game);
attachCombat(game, effects, hud);
attachArsenal(game, effects, hud);
const shop = createShop(ui, {
  getProgress: () => game.progress,
  onBuy: (id) => {
    const before = game.progress;
    const bought = buyUpgrade(before, id);
    if (bought === before) return;
    for (const up of tierUps(before, bought)) hud.toast(tierToast(up), 3000);
    game.setProgress(bought);
    game.onProgress(bought, 'buy');
    shop.render();
  },
  onEvolve: () => {
    // a star earned by clearing a stage turns the weapon into the next one
    const { progress: next, evolved } = evolve(game.progress);
    if (!evolved) return;
    hud.toast(evolveToast(evolved), 4000);
    game.setProgress(next);
    game.onProgress(next, 'buy');
    shop.render();
  },
  onClose: () => dispatch('toggleShop'),
});
const screens = createScreens(ui, {
  onNew() {
    clearSave();
    game.setProgress(createInitialProgress());
    game.reset(1);
    dispatch('start');
  },
  onContinue() {
    game.setProgress(loadProgress());
    game.reset(game.progress.zoneReached);
    dispatch('start');
    dispatch('introDone');
  },
  onIntroDone: () => dispatch('introDone'),
  onToTitle: () => dispatch('toTitle'),
});

function enter(m, from) {
  mode = m;
  game.setPaused(m === 'title' || m === 'shop');
  game.controlsEnabled = m === 'playing';
  game.firingEnabled = m === 'playing';
  hud.show(m === 'intro' || m === 'playing' || m === 'shop');
  if (m === 'shop') shop.open();
  else shop.close();

  if (m === 'title') {
    if (cutscene) { cutscene.dispose(); cutscene = null; }
    if (from === 'ended') game.reset();
    screens.showTitle({ canContinue: hasSave() });
  } else if (m === 'intro') {
    screens.showIntro();
  } else if (m === 'playing' && from === 'intro') {
    screens.hideAll();
  } else if (m === 'ending') {
    screens.hideAll();
    cutscene = createCutscene(game, { lights: game.lights, screens, effects });
  } else if (m === 'ended') {
    game.setProgress({ ...game.progress, endingSeen: true });
    persist(game.progress, true);
    screens.enableEndingButton();
  }
}

function dispatch(event) {
  const m = nextMode(mode, event);
  if (m !== mode) enter(m, mode);
}

// Stage clear: a gate opened and a star was earned -> open the shop so the weapon can evolve.
game.onGate = () => {
  hud.toast('스테이지 클리어! 별 +1 · 상점에서 무기를 진화할 수 있어요', 4000);
  if (mode === 'playing') dispatch('toggleShop');
};

game.hooks.push((dt) => {
  if (game.input.takePressed('KeyE')) dispatch('toggleShop');
  if (cutscene && mode === 'ending' && cutscene.update(dt)) dispatch('endingDone');
  const currentZone = game.currentZone();
  hud.update({
    gears: game.progress.gears,
    stars: game.progress.stars,
    zoneName: currentZone.name,
    ratio: zoneRatio(game.state, currentZone.index),
    weaponName: weaponById(game.weaponId).name,
    weaponId: game.weaponId,
  });
});

addEventListener('visibilitychange', () => { if (document.hidden) persist(game.progress, true); });
addEventListener('pagehide', () => persist(game.progress, true));

game.start();
enter('title');

// ---- dev-only URL flags (used for headless screenshots) ----
// ?play skips the title, ?autoplay fires at the nearest machine, ?ending jumps to the ending,
// ?sim=<seconds> fast-forwards the simulation, ?shop opens the shop, ?zone=N starts with N zones open.
if (params.has('play') || params.has('autoplay') || params.has('ending') || params.has('zone')) {
  dispatch('start');
  dispatch('introDone');
  screens.hideAll();
  if (params.has('zone')) game.reset(Number(params.get('zone')) || 1);
}
game.autoplay = params.has('autoplay');
if (params.has('ending')) {
  // follow the real path: wreck machines until the core cover opens, then hit the core
  for (const [id, m] of game.state.machines) {
    if (game.state.coreOpen) break;
    if (!m.def.isCore) game.burstMachine(id, { reward: false });
  }
  game.fastForward(1.5);
  game.burstMachine('core', { reward: false });
}
// ?unlockall jumps to the final evolution, ?weapon=<id> uses an earlier one (headless screenshots)
if (params.has('unlockall')) game.setProgress({ ...game.progress, unlocked: { laser: true, cane: true, ornament: true } });
// ?maxed: every upgrade at max level (dev-only, for checking enhanced weapon looks)
if (params.has('maxed')) {
  const upgrades = Object.fromEntries(Object.entries(UPGRADES).map(([id, d]) => [id, d.maxLevel]));
  game.setProgress({ ...game.progress, upgrades });
}
if (params.has('weapon')) game.selectWeapon(params.get('weapon'));
if (params.has('sim')) game.fastForward(Number(params.get('sim')) || 0);
if (params.has('shop')) dispatch('toggleShop');
// ?clickevolve presses the shop's evolve button (checks the real evolve wiring headlessly)
if (params.has('clickevolve')) document.querySelector('.evolve-line button')?.click();

// ?fps shows a frame counter (for checking smoothness on a real laptop)
if (params.has('fps')) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:8px;bottom:8px;font:bold 14px monospace;color:#fff;background:#0009;padding:2px 6px;border-radius:4px;z-index:9';
  document.body.appendChild(el);
  let frames = 0;
  let since = performance.now();
  const tick = () => {
    frames++;
    const now = performance.now();
    if (now - since >= 1000) { el.textContent = `FPS ${Math.round((frames * 1000) / (now - since))}`; frames = 0; since = now; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ?bench measures simulation cost per step right after 10 machines burst at once
if (params.has('bench')) {
  let n = 0;
  for (const [id, m] of game.state.machines) if (!m.def.isCore && n++ < 10) game.burstMachine(id, { reward: false });
  const t0 = performance.now();
  game.fastForward(2);
  document.body.dataset.bench = `${((performance.now() - t0) / 120).toFixed(3)}ms/step debris=${game.debris.items.length}`;
}
