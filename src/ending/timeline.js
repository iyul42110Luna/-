/** [phase name, start second] — the Santa-despair ending, about 21 seconds. */
export const ENDING_TIMELINE = [
  ['collapse', 0],
  ['dusk', 4],
  ['sleighArrives', 6],
  ['despair', 11],
  ['title', 16],
  ['done', 21],
];

export const ENDING_TEXT = 'MERRY CHRISTMAS';

function segmentIndex(t) {
  let idx = 0;
  for (let i = 0; i < ENDING_TIMELINE.length; i++) if (t >= ENDING_TIMELINE[i][1]) idx = i;
  return idx;
}

export function phaseAt(t) {
  return ENDING_TIMELINE[segmentIndex(t)][0];
}

export function phaseProgress(t) {
  const i = segmentIndex(t);
  if (i === ENDING_TIMELINE.length - 1) return 1;
  const start = ENDING_TIMELINE[i][1];
  const end = ENDING_TIMELINE[i + 1][1];
  return Math.min(Math.max((t - start) / (end - start), 0), 1);
}
