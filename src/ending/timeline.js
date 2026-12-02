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

const COLLAPSE_END = 3.8;
const FILLER_BOOMS = 10;

/**
 * What blows up during the 'collapse' phase: every machine still standing (as {t, id}) plus
 * free-standing explosions around the floor (as {t, x, z}) so the chain reaction happens even
 * if the player had already cleared everything before hitting the core.
 */
export function collapseSchedule(ids, bounds, rng = Math.random) {
  const events = [];
  const gap = ids.length ? Math.min(0.15, (COLLAPSE_END - 0.1) / ids.length) : 0;
  ids.forEach((id, i) => events.push({ t: 0.1 + i * gap, id }));
  const w = bounds.maxX - bounds.minX - 4;
  const d = bounds.maxZ - bounds.minZ - 4;
  for (let k = 0; k < FILLER_BOOMS; k++) {
    events.push({
      t: 0.1 + k * ((COLLAPSE_END - 0.4) / FILLER_BOOMS),
      x: bounds.minX + 2 + rng() * w,
      z: bounds.minZ + 2 + rng() * d,
    });
  }
  return events.sort((a, b) => a.t - b.t);
}

/** Objects in the ending's zone burst on screen; the rest (off-screen) are wrecked quietly. */
export function splitCollapse(standing, zoneIndex) {
  const visible = [];
  const quiet = [];
  for (const m of standing) (m.zone === zoneIndex ? visible : quiet).push(m.id);
  return { visible, quiet };
}
