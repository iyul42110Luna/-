/** @typedef {'title'|'intro'|'playing'|'shop'|'ending'|'ended'} Mode */

const TRANSITIONS = {
  title: { start: 'intro' },
  intro: { introDone: 'playing' },
  playing: { toggleShop: 'shop', coreDestroyed: 'ending' },
  shop: { toggleShop: 'playing' },
  ending: { endingDone: 'ended' },
  ended: { toTitle: 'title' },
};

/** @param {Mode} mode @param {string} event @returns {Mode} */
export function nextMode(mode, event) {
  return TRANSITIONS[mode]?.[event] ?? mode;
}
