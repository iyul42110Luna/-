/**
 * Watches the first `windowSec` seconds of play and reports 'low' once if the average frame rate
 * was under `minFps`. Paused frames (dt <= 0) don't count.
 */
export function createPerfWatch({ windowSec = 15, minFps = 40 } = {}) {
  let time = 0;
  let frames = 0;
  const w = {
    done: false,
    /** @param {number} dt @returns {'low'|null} */
    sample(dt) {
      if (w.done || !(dt > 0)) return null;
      time += dt;
      frames++;
      if (time < windowSec) return null;
      w.done = true;
      return frames / time < minFps ? 'low' : null;
    },
  };
  return w;
}
