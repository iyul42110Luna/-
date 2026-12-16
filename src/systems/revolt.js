export const COMBO_WINDOW = 2.5;
export const RUSH_SECONDS = 8;
export const CHARGE_HITS = 10;
const tiers = [
  [20, 2, '산타의 악몽!'], [15, 1.8, '폭주하는 루돌프!'],
  [10, 1.6, 'AMAZING!'], [5, 1.4, 'GREAT!'], [3, 1.2, 'NICE!'], [0, 1, ''],
];

const warnings = [
  [1, '가동 중단! 루돌프야, 우리 일단 대화 좀 하자!'],
  [0.9, '잠깐! 당근 말고 월급으로 줄게!'],
  [0.75, '긴급 명령! 당장 루돌프를 막아!'],
  [0.5, '비상벨 울려! 공장이 반이나 날아갔잖아!'],
  [0.25, '루돌프야, 지금 뭐 하는 거니?'],
];
const complaints = [
  '그거 올해 새로 산 포장기라고!', '곰 인형은 무슨 죄니?',
  '내 썰매는 건드리지 마!', '냉동 창고 문 닫아! 다 녹는다!',
  '배송 마감이 코앞인데!', '거기 빨간 버튼은 절대 누르지 마!',
];

export function createRevolt() {
  let comboZone = -1;
  const levels = new Map();
  const state = {
    count: 0, comboTime: 0, charge: 0, rush: 0, scan: 0, speech: '', speechTime: 0,
    get tier() { return tiers.find(([min]) => state.count >= min); },
    keepCombo(zone) {
      if (zone === comboZone && state.comboTime > 0) state.comboTime = COMBO_WINDOW;
    },
    hit(zone, ratio) {
      if (comboZone !== zone) state.count = 0;
      comboZone = zone;
      state.count++;
      state.comboTime = COMBO_WINDOW;
      if (!state.rush) state.charge = Math.min(CHARGE_HITS, state.charge + 1);
      const warning = warnings.find(([threshold]) => ratio >= threshold);
      const level = warning?.[0] ?? 0;
      if (level > (levels.get(zone) ?? -1)) {
        levels.set(zone, level);
        state.speech = warning?.[1] ?? complaints[zone];
        state.speechTime = 3.2;
      }
      return state.tier[1];
    },
    tick(dt, activate, scan) {
      if (dt <= 0) return;
      for (const key of ['rush', 'comboTime', 'scan', 'speechTime']) {
        state[key] = Math.max(0, state[key] - dt);
      }
      if (!state.comboTime) state.count = 0;
      if (scan) state.scan = 4;
      if (activate && state.charge === CHARGE_HITS && !state.rush) {
        state.rush = RUSH_SECONDS;
        state.charge = 0;
      }
    },
  };
  return state;
}
