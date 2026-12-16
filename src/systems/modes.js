/** @typedef {'title'|'intro'|'playing'|'shop'|'paused'|'ending'|'ended'} Mode */

const TRANSITIONS = {
  title: { start: 'intro' },
  intro: { introDone: 'playing' },
  playing: { toggleShop: 'shop', pause: 'paused', coreDestroyed: 'ending' },
  shop: { toggleShop: 'playing', pause: 'playing' },
  paused: { pause: 'playing', resume: 'playing', toTitle: 'title' },
  ending: { endingDone: 'ended' },
  ended: { toTitle: 'title' },
};

/** @param {Mode} mode @param {string} event @returns {Mode} */
export function nextMode(mode, event) {
  return TRANSITIONS[mode]?.[event] ?? mode;
}
