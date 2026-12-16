import { FACTORY } from '../world/factory.js';

// Achievements are trophies: kept in their own storage slot and not cleared by "처음부터 하기".
export const ACHIEVEMENTS_KEY = 'rudolph-revolt-achievements-v1';

/** @type {Array<{id: string, name: string, desc: string, gears: number}>} */
export const ACHIEVEMENTS = [
  { id: 'first', name: '첫 파괴', desc: '아무거나 하나 부수기', gears: 20 },
  { id: 'bomb3', name: '한 방에 셋', desc: '선물 폭탄 한 발로 3대', gears: 60 },
  { id: 'laser5', name: '일직선', desc: '레이저 한 발로 5대', gears: 120 },
  { id: 'cane8', name: '돌아온 지팡이', desc: '부메랑 한 번 왕복으로 8대', gears: 200 },
  { id: 'orn6', name: '반짝 폭죽', desc: '장식볼 한 개(파편 포함)로 6대', gears: 250 },
  { id: 'fast', name: '빠른 출근', desc: '새 게임 시작 후 3분 안에 포장 라인 셔터 열기', gears: 150 },
  { id: 'tour', name: '공장 투어', desc: `구역 ${FACTORY.zones.length}개 모두 열기`, gears: 300 },
  { id: 'hundred', name: '백 대 파괴', desc: '모두 합쳐 100대 부수기', gears: 200 },
  { id: 'final', name: '최종 진화', desc: '장식볼 수류탄까지 진화', gears: 300 },
  { id: 'merry', name: '메리 크리스마스', desc: '메인 코어 파괴', gears: 500 },
];

const SHOT_GOALS = { bomb: ['bomb3', 3], laser: ['laser5', 5], cane: ['cane8', 8], ornament: ['orn6', 6] };
const FAST_SECONDS = 180;

const empty = () => ({ version: 1, done: [], total: 0 });
const defaultStorage = () => {
  try { return globalThis.localStorage; } catch { return undefined; }
};

export function loadAchievements(storage = defaultStorage()) {
  let raw;
  try {
    raw = JSON.parse(storage.getItem(ACHIEVEMENTS_KEY));
  } catch {
    return empty();
  }
  const a = empty();
  if (!raw || typeof raw !== 'object') return a;
  const known = new Set(ACHIEVEMENTS.map((x) => x.id));
  if (Array.isArray(raw.done)) a.done = [...new Set(raw.done.filter((id) => known.has(id)))];
  if (Number.isFinite(raw.total) && raw.total >= 0) a.total = Math.floor(raw.total);
  return a;
}

export function saveAchievements(a, storage = defaultStorage()) {
  try {
    storage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(a));
    return true;
  } catch {
    return false;
  }
}

/** Turns game events into newly earned achievements. Each method returns the unlocks it caused. */
export function createTracker(saved) {
  const state = { version: 1, done: [...saved.done], total: saved.total };
  let startedAt = null;

  function earn(id) {
    if (state.done.includes(id)) return [];
    state.done.push(id);
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    return [{ id, name: a.name, gears: a.gears }];
  }

  return {
    state,
    startNewGame(time) { startedAt = time; },
    continueGame() { startedAt = null; },
    onBurst() {
      state.total++;
      return [...earn('first'), ...(state.total >= 100 ? earn('hundred') : [])];
    },
    onShot({ weapon, kills }) {
      const goal = SHOT_GOALS[weapon];
      return goal && kills >= goal[1] ? earn(goal[0]) : [];
    },
    onGate({ zone, time, unlocked }) {
      const out = [];
      if (zone === 0 && startedAt != null && time - startedAt <= FAST_SECONDS) out.push(...earn('fast'));
      if (unlocked >= FACTORY.zones.length) out.push(...earn('tour'));
      return out;
    },
    onWeapon(id) { return id === 'ornament' ? earn('final') : []; },
    onCore() { return earn('merry'); },
  };
}
