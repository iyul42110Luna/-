/** First-run tips, shown one at a time. `until` = the action that clears a tip; `seconds` = it clears itself. */
export const GUIDE_STEPS = [
  { id: 'move', text: 'WASD로 이동해요', until: 'moved' },
  { id: 'fire', text: '클릭하면 던져요 (누르고 있으면 계속)', until: 'fired' },
  { id: 'shop', text: 'E로 상점을 열어요', until: 'shopOpened' },
  { id: 'evolve', text: '구역을 클리어해 별을 얻고, 상점에서 무기를 진화시켜요', seconds: 6 },
];

export function createGuide(done) {
  let i = done ? GUIDE_STEPS.length : 0;
  let elapsed = 0;
  const g = {
    finished: i >= GUIDE_STEPS.length,
    current: () => GUIDE_STEPS[i] ?? null,
    /** @returns {boolean} whether the guide moved on */
    notify(event) {
      const s = GUIDE_STEPS[i];
      if (!s || s.until !== event) return false;
      advance();
      return true;
    },
    tick(dt) {
      const s = GUIDE_STEPS[i];
      if (!s || !s.seconds) return false;
      elapsed += dt;
      if (elapsed < s.seconds) return false;
      advance();
      return true;
    },
  };
  function advance() {
    i++;
    elapsed = 0;
    g.finished = i >= GUIDE_STEPS.length;
  }
  return g;
}
