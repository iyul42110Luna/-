import './ui/ui.css';
import { UPGRADES } from './config.js';
import { createGame, GraphicsUnavailableError } from './game.js';
import { loadProgress, saveProgress, hasSave, clearSave } from './state/save.js';
import { buyUpgrade, createInitialProgress } from './state/progress.js';
import { loadSettings, saveSettings, qualityFor, shouldAutoLowSpec } from './state/settings.js';
import { createPerfWatch } from './systems/perfWatch.js';
import { createGuide } from './systems/guide.js';
import { attachAchievements } from './systems/achievementWiring.js';
import { createAlarm } from './render/alarm.js';
import { createPauseMenu } from './ui/pauseMenu.js';
import { createMusic } from './systems/music.js';
import { createGuideBubble } from './ui/guideBubble.js';
import { createAchievementPopup } from './ui/achievementPopup.js';
import { evolve, evolveToast } from './weapons/evolution.js';
import { zoneRatio, checkpoint } from './world/zoneState.js';
import { nextMode } from './systems/modes.js';
import { attachCombat } from './systems/combat.js';
import { attachArsenal } from './systems/arsenal.js';
import { weaponById } from './weapons/catalog.js';
import { createEffects } from './render/effects.js';
import { createCutscene } from './ending/cutscene.js';
import { warmIcons } from './ui/icons.js';
import { createHud } from './ui/hud.js';
import { createRevoltHud } from './ui/revoltHud.js';
import { createDurabilityHud } from './ui/durability.js';
import { createShop } from './ui/shop.js';
import { createScreens } from './ui/screens.js';
import { tierUps, tierToast } from './weapons/looks.js';

function startGame() {
  const params = new URLSearchParams(location.search);
  const ui = document.getElementById('ui');
  warmIcons();

  /** @type {import('./systems/modes.js').Mode} */
  let mode = 'title';
  let lastSave = 0;
  let hasActiveRun = false;
  /** @type {ReturnType<typeof attachAchievements> | null} set once the game exists */
  let achievements = null;
  let cutscene = null;

  function persist(progress, force = false) {
    if (!hasActiveRun || mode === 'title') return;
    const now = performance.now();
    if (force || now - lastSave > 10000) {
      saveProgress({ ...progress, ...checkpoint(game.state) });
      achievements?.save(); // keeps the cross-run total for "백 대 파괴" even between unlocks
      lastSave = now;
    }
  }

  const game = createGame({
    container: document.getElementById('app'),
    progress: loadProgress(),
    onProgress: (p, reason) => persist(p, reason !== 'reward'),
    onModeEvent: (e) => {
      if (e === 'coreDestroyed' && mode === 'playing') achievements.onCore();
      dispatch(e);
    },
  });
  const hud = createHud(ui);
  const revoltHud = createRevoltHud(hud.el, game);
  const durabilityHud = createDurabilityHud(hud.el, game);
  game.onDamage = () => persist(game.progress);
  const effects = createEffects(game.scene, game);
  attachCombat(game, effects, hud);
  attachArsenal(game, effects, hud);

  // ---- settings, low-spec mode ----
  const settings = loadSettings();
  const music = createMusic(settings);
  game.onImpact = blocks => music.impact(blocks, game.revolt.count);
  if (params.has('lowspec')) settings.lowSpec = true;
  function applySettings() {
    effects.setQuality({ confettiScale: qualityFor(settings.lowSpec, devicePixelRatio).confettiScale, shake: settings.shake });
    game.applyQuality(qualityFor(settings.lowSpec, devicePixelRatio));
  }
  applySettings();
  const perf = createPerfWatch();

  // ---- achievements (rewards refresh an open shop so its prices/buttons stay current) ----
  const popup = createAchievementPopup(ui);
  achievements = attachAchievements(game, {
    popup,
    getMode: () => mode,
    onGranted: () => { if (mode === 'shop') shop.render(); },
  });

  // ---- first-run guide ----
  const guide = createGuide(settings.guideDone && !params.has('guide'));
  const bubble = createGuideBubble(ui);
  game.onFire = () => { if (mode === 'playing') guide.notify('fired'); };

  // ---- factory alarm ----
  const alarm = createAlarm(game.scene, game.factory, game.lights.bulbs);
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
  const pauseMenu = createPauseMenu(ui, {
    getSettings: () => settings,
    getAchievements: () => achievements.state,
    onResume: () => dispatch('resume'),
    onVolume(value) {
      settings.volume = value;
      saveSettings(settings);
    },
    onSfxVolume(value) {
      settings.sfxVolume = value;
      saveSettings(settings);
    },
    onToggleShake() {
      settings.shake = !settings.shake;
      saveSettings(settings);
      applySettings();
      pauseMenu.render();
    },
    onToggleLowSpec() {
      settings.lowSpec = !settings.lowSpec;
      if (!settings.lowSpec) settings.lowSpecUserOff = true; // never switch it back on by itself
      saveSettings(settings);
      applySettings();
      pauseMenu.render();
    },
    onToTitle() {
      persist(game.progress, true);
      dispatch('toTitle');
    },
  });
  const screens = createScreens(ui, {
    onNew() {
      clearSave();
      game.setProgress(createInitialProgress());
      game.reset(1);
      hasActiveRun = true;
      achievements.newGame(game.time);
      dispatch('start');
    },
    onContinue() {
      const progress = loadProgress();
      game.setProgress(progress);
      game.reset(progress.zoneReached, progress.destroyedIds, progress.remainingHp);
      hasActiveRun = true;
      dispatch('start');
      achievements.continueGame();
      dispatch('introDone');
    },
    onIntroDone: () => dispatch('introDone'),
    onToTitle: () => dispatch('toTitle'),
  });

  function enter(m, from) {
    mode = m;
    music.setActive(m === 'intro' || m === 'playing' || m === 'shop');
    game.setPaused(m === 'title' || m === 'shop' || m === 'paused');
    game.controlsEnabled = m === 'playing';
    game.firingEnabled = m === 'playing';
    game.renderer.domElement.classList.toggle('aiming', m === 'playing');
    hud.show(m === 'intro' || m === 'playing' || m === 'shop' || m === 'paused');
    if (m === 'shop') shop.open();
    else shop.close();
    if (m === 'paused') pauseMenu.open();
    else pauseMenu.close();
    if (m === 'shop') guide.notify('shopOpened');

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
    if (m === 'playing') {
      game.renderer.domElement.focus({ preventScroll: true });
      if (from === 'intro') persist(game.progress, true);
    }
  }

  function dispatch(event) {
    const m = nextMode(mode, event);
    if (m !== mode) enter(m, mode);
  }

  // Stage clear: record achievements first (they only count while playing), then open the shop so the
  // weapon can evolve with the star just earned.
  const onGateAchievements = game.onGate;
  game.onGate = (i) => {
    onGateAchievements?.(i);
    hud.toast(`100% 파괴! ${game.factory.zones[i + 1].name} 개방 · 별 +1`, 4000);
    if (mode === 'playing') dispatch('toggleShop');
  };
  game.hooks.push((dt) => {
    if (game.input.takePressed('Escape')) dispatch('pause');
    if (game.input.takePressed('KeyE')) dispatch('toggleShop');
    if (cutscene && mode === 'ending' && cutscene.update(dt)) dispatch('endingDone');
    const currentZone = game.currentZone();
    const ratio = zoneRatio(game.state, currentZone.index);
    const remaining = currentZone.objects.map(({ id }) => game.state.machines.get(id)).filter(m => m.alive);
    revoltHud(mode === 'playing', dt, currentZone, ratio, remaining);
    durabilityHud(mode === 'playing');
    music.setTempo(mode !== 'playing' ? 1 : game.revolt.rush ? 1.22 : ratio >= 0.5 && ratio < 1 ? 1.08 : 1);
    hud.update({
      gears: game.progress.gears,
      stars: game.progress.stars,
      zoneName: `${currentZone.index + 1}/${game.factory.zones.length} ${currentZone.name}`,
      ratio,
      remaining: remaining.length,
      slowed: game.guardSlowed,
      weaponName: weaponById(game.weaponId).name,
      weaponId: game.weaponId,
    });
    alarm.update(dt, currentZone.index, ratio);

    achievements.checkWeapon();

    if (mode === 'playing') {
      if (perf.sample(dt) === 'low' && shouldAutoLowSpec(settings)) {
        settings.lowSpec = true;
        saveSettings(settings);
        applySettings();
        hud.toast('저사양 모드를 켰어요 (Esc에서 끌 수 있어요)', 4000);
      }
      const k = game.input.keys;
      if (k.has('KeyW') || k.has('KeyA') || k.has('KeyS') || k.has('KeyD')) guide.notify('moved');
      guide.tick(dt);
    }
    const tip = mode === 'playing' ? guide.current() : null;
    if (tip) bubble.show(tip.text);
    else bubble.hide();
    if (guide.finished && !settings.guideDone) {
      settings.guideDone = true;
      saveSettings(settings);
    }
  });

  addEventListener('visibilitychange', () => { if (document.hidden) persist(game.progress, true); });
  addEventListener('pagehide', () => persist(game.progress, true));

  game.start();
  enter('title');

  // ---- dev-only URL flags (used for headless screenshots) ----
  // The academy-board build (`npm run build:release`) drops all of these, so students can't jump to the
  // ending or freeze the tab with ?sim=1e9. ?fps, ?lowspec and ?guide stay: they are harmless.
  const DEV_FLAGS = import.meta.env.MODE !== 'release';
  if (DEV_FLAGS) {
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
      if (mode === 'shop') dispatch('toggleShop');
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
    if (params.has('pause')) dispatch('pause');
  }

  // ?fps shows a frame counter (for checking smoothness on a real laptop)
  if (params.has('fps')) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;right:8px;bottom:8px;font-size:14px;font-weight:700;color:#fff;background:#0009;padding:2px 6px;border-radius:4px;z-index:9';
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

  if (DEV_FLAGS) {
    // ?bench measures simulation cost per step right after 10 machines burst at once
    if (params.has('bench')) {
      let n = 0;
      for (const [id, m] of game.state.machines) if (!m.def.isCore && n++ < 10) game.burstMachine(id, { reward: false });
      const t0 = performance.now();
      game.fastForward(2);
      document.body.dataset.bench = `${((performance.now() - t0) / 120).toFixed(3)}ms/step debris=${game.debris.items.length}`;
    }
  }
}

try {
  startGame();
} catch (error) {
  if (!(error instanceof GraphicsUnavailableError)) throw error;
  const panel = document.querySelector('.startup-error');
  panel.hidden = false;
  panel.querySelector('button').addEventListener('click', () => location.reload());
  panel.querySelector('h2').focus();
}
