# 루돌프의 반란 — 1단계(핵심 버전) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 구역 1(포장 라인)에서 선물 폭탄으로 기계를 부수고, 업그레이드하고, 메인 코어를 터뜨려 산타 절망 엔딩과 "MERRY CHRISTMAS"까지 가는 게임을 더블클릭하면 실행되는 HTML 파일 하나로 만든다.

**Architecture:** 게임 규칙(재화, 업그레이드, 저장, 구역 상태, 파편 물리, 무기 타이밍, 엔딩 타임라인)은 Three.js에 의존하지 않는 순수 JS 모듈로 만들고 Vitest로 테스트한다. 화면(Three.js 장면, 인스턴스 블록 렌더러, 효과, DOM UI)은 그 위에 얇게 얹고, 실행해서 스크린샷으로 확인한다. 빌드는 Vite + vite-plugin-singlefile로 `dist/index.html` 한 파일을 만든다. 1단계에는 구역이 하나뿐이므로 **메인 코어를 구역 1에 임시로 둔다**(2단계에서 구역 4로 옮김).

**Tech Stack:** JavaScript(ES 모듈), three@0.170.0, vite@^6, vite-plugin-singlefile@^2, vitest@^3. Node 26 확인됨.

**Spec:** `docs/superpowers/specs/2026-12-02-rudolph-factory-destruction-design.md` (6장의 1단계). 시각 기준: 같은 폴더의 `2026-12-02-rudolph-preview.html`(왼쪽 쿼터뷰), 아이콘 기준: `2026-12-02-icon-style-draft.html`("A. 블록 픽셀").

## Global Constraints

- PC 브라우저 전용, 키보드+마우스. 터치 대응 안 함.
- 화면 글자는 한국어. 엔딩 문구만 영어 `MERRY CHRISTMAS`.
- **게임 화면 어디에도 이모지 금지.** 아이콘은 `src/ui/icons.js`의 블록 픽셀 아이콘만 쓴다(20×20 격자, 테두리 `#1f2a33`).
- 외부 이미지·모델·폰트 파일 없음. 모든 형체는 블록(기본 도형)으로 만든다.
- 블록 단위 0.5, 블록 큐브 크기 0.48. 기계 색: 몸체 `0x90a4ae`/`0x7d919c` 교대, 포인트 `0xc62828` 또는 `0x2e7d32`, 창 `0xffd54f`(발광). 배경 `0x1b2440`.
- 카메라: 원근, fov 34, 루돌프 기준 오프셋 `(15, 13, 16)`, 회전 없음.
- 기계는 맞으면 크기와 상관없이 **한 방에 통째로** 터진다. 기계 체력·블록 내구도 없음.
- 반격·적·체력·게임 오버 없음. 게임 중 등장 캐릭터는 루돌프뿐, 산타는 엔딩 컷신에만.
- `npm run build` 결과는 `dist/index.html` 한 파일, 2MB 이하, `file://`로 열어도 동작.
- localStorage 키 `rudolph-revolt-save-v1`. 저장소 접근 실패해도 게임은 기본값으로 실행.
- 프레임 dt는 최대 0.05초로 자른다.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **저장소가 깨졌거나 막힘**(학원 사이트 iframe·시크릿 창에서 localStorage 예외, 손상된 JSON, 예전 버전 데이터) → 기본값으로 시작하고 에러 화면 없음. → Task 3 테스트.
2. **탭을 오래 숨겼다 돌아옴** → 큰 dt로 파편이 바닥을 뚫거나 순간이동하지 않음. → Task 5 테스트(`clampDt`, 큰 dt 한 번에도 바닥 위 유지).
3. **마우스를 누른 채로 있거나 연타** → 연사 속도보다 빨리 나가지 않고, 누르고 있으면 계속 나감. → Task 6 테스트.
4. **루돌프가 벽 밖이나 기계 안으로 걸어 들어감** → 구역 경계와 살아 있는 기계에 막혀 미끄러짐. → Task 4 테스트.
5. **UI 위 클릭·엔딩 중 키 입력**(상점 버튼 클릭이 폭탄 발사로 새거나, 엔딩/타이틀에서 `E`로 상점이 열림) → 무시됨. → Task 8 테스트(`nextMode`).

---

## 파일 구조

```
index.html                     캔버스 컨테이너 + UI 오버레이 DOM 뼈대
vite.config.js                 singlefile 플러그인
package.json
src/main.js                    부트스트랩: 아이콘 생성, 화면 전환, Game 시작
src/config.js                  모든 수치/문구 상수
src/state/progress.js          [순수] 재화·업그레이드·파생 능력치
src/state/save.js              [순수] localStorage 읽기/쓰기
src/world/zone1.js             [순수] 구역 1 데이터(경계, 시작점, 기계 정의, 코어)
src/world/zoneState.js         [순수] 기계 블록 배치, 파괴 기록, 파괴율, 코어 개방, 범위 질의, 이동 충돌
src/fx/debris.js               [순수] 파편 물리
src/weapons/giftBomb.js        [순수] 발사 쿨다운, 다중 발사 목표점, 포물선
src/systems/modes.js           [순수] 게임 모드 전환
src/ending/timeline.js         [순수] 엔딩 단계 타임라인
src/render/blockRenderer.js    InstancedMesh 블록 렌더러
src/render/factoryScene.js     바닥·벽·간판·전구·컨베이어
src/render/rudolph.js          루돌프 모델
src/render/effects.js          섬광·흔들림·색종이·재화 구슬
src/systems/input.js           키보드/마우스, 바닥 평면 조준
src/game.js                    메인 루프, 시스템 연결
src/ui/icons.js                블록 픽셀 아이콘
src/ui/hud.js, src/ui/shop.js, src/ui/screens.js
src/ending/cutscene.js         산타·썰매 모델과 컷신 연출
tests/*.test.js
```

---

### Task 1: 프로젝트 뼈대와 단일 파일 빌드

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `tests/smoke.test.js`
- Modify: `.gitignore` (추가: `node_modules/`, `dist/`)

**Interfaces:**
- Produces: `npm run dev`, `npm run build`(→ `dist/index.html`), `npm test`(vitest run). `index.html`에 `#app`(캔버스 부모, 화면 전체), `#ui`(오버레이 루트) 존재.

- [ ] **Step 1:** `package.json` 작성. scripts: `dev: vite`, `build: vite build`, `test: vitest run`. dependencies `three@0.170.0`, devDependencies `vite@^6`, `vite-plugin-singlefile@^2`, `vitest@^3`. `"type": "module"`.
- [ ] **Step 2:** `npm install` 실행. Expected: 에러 없이 완료.
- [ ] **Step 3:** `tests/smoke.test.js` 작성: `import * as THREE from 'three'` 후 `expect(THREE.REVISION).toBe('170')`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `vite.config.js`(viteSingleFile 플러그인, `build.assetsInlineLimit: 100000000`), `index.html`(`<title>루돌프의 반란</title>`, `#app`, `#ui`, body 배경 `#1b2440`, 여백 0, 스크롤 없음), `src/main.js`(장면에 회전하는 블록 하나 렌더, 창 크기 변경 대응) 작성.
- [ ] **Step 6:** `npm run build` 후 `ls dist` → `index.html` 하나만 존재, 크기 2MB 이하.
- [ ] **Step 7:** Edge 헤드리스로 `file:///…/dist/index.html` 스크린샷(`msedge --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --window-size=1280,720 --virtual-time-budget=3000 --screenshot=…`). Expected: 블록이 보임.
- [ ] **Step 8:** 커밋 `chore: scaffold Vite + Three.js single-file build`.

---

### Task 2: 재화와 업그레이드 규칙

**Files:**
- Create: `src/config.js`, `src/state/progress.js`, `tests/progress.test.js`

**Interfaces:**
- Produces (`src/config.js`):
  - `UPGRADES: Record<UpgradeId, {label: string, baseCost: number, growth: number, maxLevel: number}>`, `UpgradeId = 'bombRange'|'bombRate'|'bombCount'|'moveSpeed'|'gearYield'`. 값:
    | id | label | baseCost | growth | maxLevel |
    |---|---|---|---|---|
    | bombRange | 선물 폭탄 범위 | 30 | 1.6 | 5 |
    | bombRate | 선물 폭탄 연사 | 25 | 1.6 | 5 |
    | bombCount | 선물 폭탄 개수 | 120 | 2.5 | 2 |
    | moveSpeed | 루돌프 이동 속도 | 20 | 1.6 | 5 |
    | gearYield | 톱니 획득량 | 40 | 1.7 | 5 |
  - `BASE = { bombRadius: 1.5, bombRadiusPerLevel: 0.6, bombCooldown: 0.8, bombCooldownMult: 0.8, bombCount: 1, moveSpeed: 6, moveSpeedPerLevel: 0.15, gearYieldPerLevel: 0.25 }`
  - `CORE_UNLOCK_RATIO = 0.7`, `SAVE_KEY = 'rudolph-revolt-save-v1'`, `MAX_DT = 0.05`
- Produces (`src/state/progress.js`), 모두 새 객체를 반환(입력 불변):
  - `createInitialProgress(): Progress` → `{version:1, gears:0, stars:0, upgrades:{bombRange:0,bombRate:0,bombCount:0,moveSpeed:0,gearYield:0}, zoneReached:1, endingSeen:false}`
  - `upgradeCost(id, level): number` = `Math.round(baseCost * growth ** level)`, `level >= maxLevel`이면 `Infinity`
  - `canBuy(progress, id): boolean`
  - `buyUpgrade(progress, id): Progress` (못 사면 같은 내용 그대로 반환)
  - `deriveStats(progress): {bombRadius, bombCooldown, bombCount, moveSpeed, gearMult}` — `bombRadius = 1.5 + 0.6*L`, `bombCooldown = 0.8 * 0.8**L`, `bombCount = 1 + L`, `moveSpeed = 6 * (1 + 0.15*L)`, `gearMult = 1 + 0.25*L`
  - `rewardForMachine(blockCount, gearMult): {gears, stars}` — `gears = Math.round(blockCount*gearMult)`, `stars = Math.max(1, Math.floor(blockCount/40))`
  - `addReward(progress, reward): Progress`

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/progress.test.js`)
  ```js
  expect(upgradeCost('bombRange', 0)).toBe(30);
  expect(upgradeCost('bombRange', 1)).toBe(48);
  expect(upgradeCost('bombRange', 5)).toBe(Infinity);
  expect(upgradeCost('bombCount', 1)).toBe(300);
  // 구매
  let p = { ...createInitialProgress(), gears: 50 };
  p = buyUpgrade(p, 'bombRange');
  expect(p.gears).toBe(20); expect(p.upgrades.bombRange).toBe(1);
  expect(buyUpgrade(p, 'bombRange')).toEqual(p);           // 48 > 20, 변화 없음
  const maxed = { ...createInitialProgress(), gears: 1e9, upgrades: { ...createInitialProgress().upgrades, bombCount: 2 } };
  expect(canBuy(maxed, 'bombCount')).toBe(false);
  // 파생 능력치 (모든 업그레이드 2레벨)
  const s = deriveStats({ ...createInitialProgress(), upgrades: { bombRange:2, bombRate:2, bombCount:2, moveSpeed:2, gearYield:2 } });
  expect(s.bombRadius).toBeCloseTo(2.7); expect(s.bombCooldown).toBeCloseTo(0.512);
  expect(s.bombCount).toBe(3); expect(s.moveSpeed).toBeCloseTo(7.8); expect(s.gearMult).toBeCloseTo(1.5);
  // 보상
  expect(rewardForMachine(36, 1)).toEqual({ gears: 36, stars: 1 });
  expect(rewardForMachine(120, 1.5)).toEqual({ gears: 180, stars: 3 });
  expect(addReward(createInitialProgress(), { gears: 5, stars: 2 })).toMatchObject({ gears: 5, stars: 2 });
  ```
- [ ] **Step 2:** `npm test -- progress` → FAIL(모듈 없음).
- [ ] **Step 3:** `src/config.js`, `src/state/progress.js` 구현.
- [ ] **Step 4:** `npm test -- progress` → PASS.
- [ ] **Step 5:** 커밋 `feat: currency and upgrade rules`.

---

### Task 3: 저장/불러오기

**Files:**
- Create: `src/state/save.js`, `tests/save.test.js`

**Interfaces:**
- Consumes: `createInitialProgress`, `UPGRADES`, `SAVE_KEY`
- Produces:
  - `loadProgress(storage = globalThis.localStorage): Progress` — 없음/JSON 오류/예외/`version !== 1`이면 `createInitialProgress()`. 있으면 기본값 위에 아는 필드만 덮어씀: 숫자는 유한하고 0 이상일 때만, 업그레이드 레벨은 정수로 내리고 `[0, maxLevel]`로 자름, 모르는 업그레이드 키는 버림, `endingSeen`은 불리언일 때만.
  - `saveProgress(progress, storage = globalThis.localStorage): boolean` — 예외면 `false`
  - `hasSave(storage = globalThis.localStorage): boolean` — 예외면 `false`
  - `clearSave(storage = globalThis.localStorage): void` — 예외 삼킴

- [ ] **Step 1: 실패하는 테스트 작성.** 테스트용 저장소 `memStorage()`(getItem/setItem/removeItem)와 `throwingStorage`(모든 메서드가 throw).
  ```js
  const st = memStorage();
  const p = { ...createInitialProgress(), gears: 77, upgrades: { ...createInitialProgress().upgrades, bombRate: 3 } };
  expect(saveProgress(p, st)).toBe(true);
  expect(loadProgress(st)).toEqual(p);
  expect(hasSave(st)).toBe(true); clearSave(st); expect(hasSave(st)).toBe(false);
  // 깨진/막힌 저장소 (Review Focus 1)
  st.setItem(SAVE_KEY, '{not json'); expect(loadProgress(st)).toEqual(createInitialProgress());
  expect(loadProgress(throwingStorage)).toEqual(createInitialProgress());
  expect(saveProgress(p, throwingStorage)).toBe(false);
  expect(hasSave(throwingStorage)).toBe(false);
  expect(() => clearSave(throwingStorage)).not.toThrow();
  expect(loadProgress(undefined)).toEqual(createInitialProgress());
  // 이상한 값 정리
  st.setItem(SAVE_KEY, JSON.stringify({ version: 1, gears: -5, stars: 'x', upgrades: { bombRange: 99, laser: 3, bombRate: 2.7 }, endingSeen: 'yes' }));
  const q = loadProgress(st);
  expect(q.gears).toBe(0); expect(q.stars).toBe(0);
  expect(q.upgrades).toEqual({ bombRange: 5, bombRate: 2, bombCount: 0, moveSpeed: 0, gearYield: 0 });
  expect(q.endingSeen).toBe(false);
  st.setItem(SAVE_KEY, JSON.stringify({ version: 2, gears: 10 })); expect(loadProgress(st).gears).toBe(0);
  ```
- [ ] **Step 2:** `npm test -- save` → FAIL.
- [ ] **Step 3:** `src/state/save.js` 구현.
- [ ] **Step 4:** `npm test -- save` → PASS.
- [ ] **Step 5:** 커밋 `feat: resilient save/load`.

---

### Task 4: 구역 1 데이터와 구역 상태

**Files:**
- Create: `src/world/zone1.js`, `src/world/zoneState.js`, `tests/zone.test.js`

**Interfaces:**
- Produces (`zone1.js`): `ZONE1 = { id: 1, name: '포장 라인', bounds: {minX:-20, maxX:20, minZ:-12, maxZ:12}, spawn: {x:-17, z:8}, conveyorZ: -10, machines: MachineDef[], core: MachineDef }`
  - `MachineDef = { id: string, x: number, z: number, nx: number, ny: number, nz: number, accent: number, isCore?: true }`
  - `machines`: 20~24개. 각 `nx, nz ∈ [3,5]`, `ny ∈ [3,6]`. 발자국(footprint, `nx*0.5 × nz*0.5`)끼리 1.0 이상 떨어짐. 시작점에서 3.0 이내 없음. `z ∈ [-11, -9]` 줄(컨베이어)과 겹치지 않음. 경계 안에 들어감. 배치 모양은 빌더 재량.
  - `core = { id: 'core', x: 14, z: -4, nx: 6, ny: 8, nz: 6, accent: 0xc62828, isCore: true }`
- Produces (`zoneState.js`):
  - `machineBlocks(def): Array<{x, y, z, color, glow: boolean}>` — 프리뷰 규칙 그대로: `x = def.x + (i-(nx-1)/2)*0.5`, `y = 0.25 + j*0.5`, `z = def.z + (k-(nz-1)/2)*0.5`; 꼭대기 줄 `(i+k)%2===0`이면 accent, 가운데 줄(`j === floor(ny/2)`) 앞면(`k===nz-1`) 홀수 `i`는 `0xffd54f` + `glow:true`, 나머지 `(i+j+k)%2 ? 0x90a4ae : 0x7d919c`
  - `createZoneState(zone): ZoneState` — `{ zone, machines: Map<id, {def, alive: boolean, blockCount}>, totalBlocks, destroyedBlocks, coreOpen: false }` (코어는 `machines`에 포함, `totalBlocks`에서는 제외)
  - `destroyMachine(state, id): boolean` — 이미 죽었거나, 코어인데 `coreOpen`이 아니면 `false`. 성공 시 `alive=false`, 코어가 아니면 `destroyedBlocks += blockCount`
  - `destructionRatio(state): number` — `destroyedBlocks / totalBlocks`
  - `updateCoreOpen(state): boolean` — 비율이 `CORE_UNLOCK_RATIO` 이상이 되는 순간 `coreOpen=true`로 바꾸고 그 호출에서만 `true` 반환
  - `machinesInRadius(state, x, z, r): string[]` — 살아 있는 기계 중 점에서 발자국 사각형까지 수평 거리 ≤ r. 코어는 `coreOpen`일 때만 포함
  - `resolveMove(state, from:{x,z}, to:{x,z}, radius = 0.6): {x, z}` — 경계 안으로 자르고(여유 `radius`), 살아 있는 기계 발자국(+radius)과 겹치면 축별로 따로 시도해서 막힌 축만 이전 값 유지(미끄러짐)

- [ ] **Step 1: 실패하는 테스트 작성**
  ```js
  // 데이터 제약
  const all = [...ZONE1.machines, ZONE1.core];
  expect(ZONE1.machines.length).toBeGreaterThanOrEqual(20); expect(ZONE1.machines.length).toBeLessThanOrEqual(24);
  // 각 기계: 크기 범위, 경계 안, 시작점 3.0 밖, 컨베이어 줄과 비겹침, 서로 간격 ≥ 1.0  (헬퍼 footprint(def)로 검사)
  expect(machineBlocks({ id:'t', x:0, z:0, nx:4, ny:5, nz:3, accent:0xc62828 })).toHaveLength(60);
  const b = machineBlocks({ id:'t', x:0, z:0, nx:2, ny:1, nz:1, accent:0xc62828 });
  expect(b.map(v => v.x)).toEqual([-0.25, 0.25]); expect(b[0].y).toBe(0.25);
  // 파괴율과 코어
  const zone = { ...ZONE1, machines: [{id:'a',x:0,z:0,nx:3,ny:3,nz:3,accent:0},{id:'b',x:5,z:0,nx:3,ny:3,nz:3,accent:0},{id:'c',x:10,z:0,nx:3,ny:3,nz:3,accent:0}], core: { ...ZONE1.core, x: 15, z: 5 } };
  const s = createZoneState(zone);
  expect(s.totalBlocks).toBe(81);
  expect(destroyMachine(s, 'core')).toBe(false);
  expect(machinesInRadius(s, 0, 0, 0.1)).toEqual(['a']);
  expect(destroyMachine(s, 'a')).toBe(true); expect(destroyMachine(s, 'a')).toBe(false);
  expect(updateCoreOpen(s)).toBe(false);                    // 1/3
  destroyMachine(s, 'b');
  expect(destructionRatio(s)).toBeCloseTo(2/3); expect(updateCoreOpen(s)).toBe(false);
  destroyMachine(s, 'c');
  expect(updateCoreOpen(s)).toBe(true); expect(updateCoreOpen(s)).toBe(false);
  expect(machinesInRadius(s, 15, 5, 0.1)).toEqual(['core']);
  expect(destroyMachine(s, 'core')).toBe(true);
  // 이동 (Review Focus 4)
  const s2 = createZoneState(zone);
  expect(resolveMove(s2, {x:19,z:0}, {x:25,z:0})).toEqual({ x: 19.4, z: 0 });
  expect(resolveMove(s2, {x:-2,z:0.3}, {x:-0.5,z:0.5})).toEqual({ x: -2, z: 0.5 });  // x축 막힘, z축 미끄러짐
  ```
- [ ] **Step 2:** `npm test -- zone` → FAIL.
- [ ] **Step 3:** `zone1.js`(제약을 만족하는 기계 20~24개 배치), `zoneState.js` 구현.
- [ ] **Step 4:** `npm test -- zone` → PASS.
- [ ] **Step 5:** 커밋 `feat: zone 1 layout and destruction state`.

---

### Task 5: 파편 물리

**Files:**
- Create: `src/fx/debris.js`, `tests/debris.test.js`

**Interfaces:**
- Consumes: `MAX_DT`
- Produces:
  - `clampDt(dt): number` — `Math.min(Math.max(dt, 0), MAX_DT)`
  - `createDebris(max = 1500): {items: Debris[], max}`; `Debris = {x,y,z, vx,vy,vz, rx,ry,rz, wx,wy,wz, scale, rest, handle}` (`handle`은 렌더러가 넣는 값, 물리는 건드리지 않음)
  - `spawnBurst(sys, blocks: Array<{x,y,z,handle}>, center:{x,y,z}, rng = Math.random): Debris[]` — 프리뷰 공식: `dir = (block - center)`, `dir.y = max(dir.y, 0.1)`, 정규화, `v = dir * rand(4,10) + (0, rand(4,10), 0)`, `w`는 각 축 `rand(-9,9)`. 개수가 `max`를 넘으면 가장 오래된 것부터 `items`에서 빼고, 빠진 것들을 반환(렌더러가 지움)
  - `stepDebris(sys, dt, bounds): Debris[]` — 중력 22. `y < 0.24`이면 `y=0.24`, `vy *= -0.35`(튕긴 뒤 `|vy| < 1`이면 `vy = 0`), `vx,vz *= 0.75`, `w *= 0.7`. 경계 벽에서 해당 축 속도 반전 ×0.4. 바닥에 있고 속력 < 0.3이면 `rest += dt`. `rest > 4`이면 `scale -= dt/0.5`, `scale <= 0.001`이면 제거. 제거된 것들을 반환

- [ ] **Step 1: 실패하는 테스트 작성** (고정 `rng = () => 0.5`)
  ```js
  expect(clampDt(1.5)).toBe(0.05); expect(clampDt(-1)).toBe(0);
  const sys = createDebris(3);
  const d = spawnBurst(sys, [{x:1,y:0.25,z:0,handle:1}], {x:0,y:1,z:0}, () => 0.5);
  expect(sys.items).toHaveLength(1); expect(d).toEqual([]);
  expect(sys.items[0].vy).toBeGreaterThan(7);                 // 위로 솟음
  const vy0 = sys.items[0].vy; stepDebris(sys, 0.01, ZONE1.bounds);
  expect(sys.items[0].vy).toBeCloseTo(vy0 - 0.22);
  // 큰 dt를 잘라서 여러 번 줘도 바닥 아래로 안 감 (Review Focus 2)
  for (let i = 0; i < 200; i++) stepDebris(sys, clampDt(10), ZONE1.bounds);
  expect(sys.items.every(p => p.y >= 0.24)).toBe(true);
  // 상한
  const removed = spawnBurst(sys, [1,2,3].map(h => ({x:0,y:0.25,z:0,handle:h+1})), {x:0,y:1,z:0}, () => 0.5);
  expect(sys.items).toHaveLength(3); expect(removed.map(r => r.handle)).toEqual([1]);
  // 멈춘 파편은 약 4.5초 뒤 사라짐
  const s2 = createDebris(); s2.items.push({ x:0,y:0.24,z:0,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,wx:0,wy:0,wz:0,scale:1,rest:0,handle:9 });
  let gone = []; for (let t = 0; t < 4.6; t += 0.05) gone.push(...stepDebris(s2, 0.05, ZONE1.bounds));
  expect(gone.map(g => g.handle)).toEqual([9]);
  ```
- [ ] **Step 2:** `npm test -- debris` → FAIL.
- [ ] **Step 3:** `src/fx/debris.js` 구현.
- [ ] **Step 4:** `npm test -- debris` → PASS.
- [ ] **Step 5:** 커밋 `feat: debris physics`.

---

### Task 6: 선물 폭탄 규칙

**Files:**
- Create: `src/weapons/giftBomb.js`, `tests/giftBomb.test.js`

**Interfaces:**
- Produces:
  - `BOMB_FLIGHT_TIME = 0.7`, `BOMB_ARC_HEIGHT = 3.2`, `BOMB_SPREAD = 1.2`
  - `createWeaponState(): {lastFire: number}` (`-Infinity`)
  - `tryFire(ws, now, cooldown): boolean` — `now - lastFire >= cooldown - 1e-9`면 `lastFire = now`, `true`
  - `bombTargets(origin:{x,z}, aim:{x,z}, count): Array<{x,z}>` — 1개면 `[aim]`. 3개면 `[aim, aim + perp*1.2, aim - perp*1.2]`(perp는 origin→aim 방향의 수평 수직 단위벡터). 2개면 `[aim + perp*0.6, aim - perp*0.6]`. origin과 aim이 같으면 perp = `(1,0)`
  - `bombArc(start:{x,y,z}, end:{x,y,z}, t): {x,y,z}` — 선형 보간 + `y += 4 * 3.2 * t * (1-t)`, `t`는 `[0,1]`로 자름

- [ ] **Step 1: 실패하는 테스트 작성** (Review Focus 3)
  ```js
  const ws = createWeaponState();
  expect(tryFire(ws, 0, 0.8)).toBe(true);
  expect(tryFire(ws, 0.5, 0.8)).toBe(false);            // 연타해도 안 나감
  expect(tryFire(ws, 0.8, 0.8)).toBe(true);             // 누르고 있으면 주기마다 나감
  let shots = 0; const w2 = createWeaponState();
  for (let f = 0; f <= 240; f++) if (tryFire(w2, f / 60, 0.8)) shots++;   // 0, 0.8, 1.6, 2.4, 3.2, 4.0
  expect(shots).toBe(6);
  expect(bombTargets({x:0,z:0}, {x:5,z:0}, 1)).toEqual([{x:5,z:0}]);
  const three = bombTargets({x:0,z:0}, {x:5,z:0}, 3);
  expect(three).toHaveLength(3); expect(three[1].x).toBeCloseTo(5); expect(Math.abs(three[1].z)).toBeCloseTo(1.2);
  expect(bombTargets({x:1,z:1}, {x:1,z:1}, 2)).toHaveLength(2);
  const a = {x:0,y:2,z:0}, b = {x:4,y:0,z:0};
  expect(bombArc(a, b, 0)).toEqual(a); expect(bombArc(a, b, 1)).toEqual(b);
  expect(bombArc(a, b, 0.5).y).toBeCloseTo(1 + 3.2); expect(bombArc(a, b, 2)).toEqual(b);
  ```
- [ ] **Step 2:** `npm test -- giftBomb` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npm test -- giftBomb` → PASS.
- [ ] **Step 5:** 커밋 `feat: gift bomb timing and trajectory`.

---

### Task 7: 3D 화면 — 공장, 기계, 루돌프, 따라가는 카메라

**Files:**
- Create: `src/render/blockRenderer.js`, `src/render/factoryScene.js`, `src/render/rudolph.js`, `src/systems/input.js`, `src/game.js`, `tests/input.test.js`
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `ZONE1`, `createZoneState`, `machineBlocks`, `resolveMove`, `deriveStats`, `clampDt`
- Produces:
  - `createBlockRenderer(scene, capacity = 8000)` → `{ add({x,y,z,color,glow}): handle, set(handle, {x,y,z,rx,ry,rz,scale}), remove(handle), flush() }` — 일반용·발광용 `InstancedMesh` 두 개(큐브 0.48), 인스턴스 색, 그림자 켬. 지운 자리는 재사용
  - `buildFactoryScene(scene, zone)` — 프리뷰의 바닥(격자), 뒷벽 `0x6b3f36`, "SANTA GIFT FACTORY" 간판(캔버스 텍스처), 깜빡이는 전구 줄, 컨베이어와 움직이는 선물을 `zone.bounds`에 맞게 늘려 배치. `update(dt, t)` 반환
  - `createRudolph(scene)` → `{ group, head, nose, update(dt, t, moving: boolean), nod() }` — 프리뷰 모델 그대로, 이동 방향을 바라보게 회전
  - `moveVectorFromKeys(keys: Set<string>): {x, z}` — 화면 기준. `KeyW → (-1,-1)`, `KeyS → (1,1)`, `KeyA → (-1,1)`, `KeyD → (1,-1)`을 더한 뒤 정규화. 아무것도 없으면 `(0,0)`
  - `createInput(canvas, camera)` → `{ keys: Set<string>, aimPoint(): {x,z}|null, isFiring(): boolean, takePressed(code): boolean }` — 마우스 레이를 y=0 평면과 교차. `pointerdown`은 **canvas에서 난 것만** 발사로 셈
  - `createGame({ container, progress, onProgress, onModeEvent })` → `{ start(), setPaused(bool), ... }` — 이번 Task에서는 장면 구성, 기계 블록 배치, WASD 이동(`deriveStats().moveSpeed`, `resolveMove`), 카메라 따라가기(`1 - Math.exp(-6*dt)` 보간), 창 크기 대응까지

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/input.test.js`)
  ```js
  expect(moveVectorFromKeys(new Set())).toEqual({ x: 0, z: 0 });
  const w = moveVectorFromKeys(new Set(['KeyW']));
  expect(w.x).toBeCloseTo(-Math.SQRT1_2); expect(w.z).toBeCloseTo(-Math.SQRT1_2);
  const wd = moveVectorFromKeys(new Set(['KeyW', 'KeyD']));
  expect(wd.x).toBeCloseTo(0); expect(wd.z).toBeCloseTo(-1);
  expect(moveVectorFromKeys(new Set(['KeyW', 'KeyS']))).toEqual({ x: 0, z: 0 });
  ```
- [ ] **Step 2:** `npm test -- input` → FAIL.
- [ ] **Step 3:** 위 모듈 구현, `main.js`에서 바로 게임을 띄우게 연결(타이틀은 Task 9).
- [ ] **Step 4:** `npm test` → 전체 PASS.
- [ ] **Step 5:** `npm run build` 후 헤드리스 스크린샷(1280×720). Expected: 프리뷰와 같은 각도의 공장, 기계 20개 이상, 루돌프, 간판, 전구. 1024×600으로도 찍어서 잘림 없는지 확인.
- [ ] **Step 6:** 커밋 `feat: render factory zone with movable Rudolph`.

---

### Task 8: 폭탄 발사, 폭발, 재화, HUD, 상점

**Files:**
- Create: `src/systems/modes.js`, `src/render/effects.js`, `src/ui/icons.js`, `src/ui/hud.js`, `src/ui/shop.js`, `tests/modes.test.js`
- Modify: `src/game.js`, `src/main.js`

**Interfaces:**
- Consumes: Task 2~7의 모든 것
- Produces:
  - `nextMode(mode, event): Mode` — `Mode = 'title'|'intro'|'playing'|'shop'|'ending'|'ended'`, `event = 'start'|'introDone'|'toggleShop'|'coreDestroyed'|'endingDone'|'toTitle'`. 규칙: `title+start→intro`, `intro+introDone→playing`, `playing+toggleShop→shop`, `shop+toggleShop→playing`, `playing+coreDestroyed→ending`, `ending+endingDone→ended`, `ended+toTitle→title`. 그 밖의 조합은 모드 그대로
  - `drawIcon(key, sizePx): HTMLElement` (`src/ui/icons.js`) — `key ∈ 'gear'|'star'|'bomb'|'rudolph'|'machine'|'crack'`. 아이콘 시안의 `ICONS` 도형과 `pixelIcon`(N=20, 3×3 샘플, 3표 이상이면 칠함, 테두리 `#1f2a33`)을 옮김. 시작할 때 한 번 그려서 캐시
  - `createEffects(scene, camera)` → `{ explode(at:{x,y,z}, scale), shake(amount), pickups(from:{x,y,z}, to: () => {x,y,z}, kind:'gear'|'star', n), update(dt) }` — 섬광(PointLight), 색종이 110장(전체 600장 상한), 흔들림 0.4초, 재화 구슬(블록 모양, 루돌프로 빨려 들어감)
  - `createHud(root)` → `update({ gears, stars, zoneName, ratio, weaponName })`, `toast(text)` — 왼쪽: 톱니·별 아이콘+숫자, 오른쪽: 기계 아이콘+`포장 라인`, 파괴 아이콘+`NN%`, 아래: 폭탄 아이콘+`1 선물 폭탄`
  - `createShop(root, { getProgress, onBuy })` → `{ open(), close(), render() }` — 제목 `업그레이드 상점`, 항목마다 label, `Lv N/max`, 가격(톱니 아이콘), `구매` 버튼(못 사면 비활성, 최대면 `MAX`), 하단 `E 키로 닫기`
- 게임 흐름(game.js): 클릭 유지 + `tryFire` → `bombTargets` 개수만큼 선물 폭탄(프리뷰의 리본 선물 메시)을 `bombArc`로 `BOMB_FLIGHT_TIME` 동안 날림 → 착지점에서 `machinesInRadius(..., stats.bombRadius)`의 기계마다 `destroyMachine` 성공 시: 블록 핸들을 `spawnBurst`, `effects.explode`, `rewardForMachine` → `addReward`, 구슬 연출, `onProgress(progress)`. 아무 기계도 안 맞아도 작은 폭발 연출은 보여줌. `updateCoreOpen`이 `true`면 코어 덮개(코어를 둘러싼 반투명 상자) 블록을 터뜨리고 `hud.toast('메인 코어가 열렸다! 한 방이면 끝이다.')`. 코어 파괴 시 `onModeEvent('coreDestroyed')`. `E`는 `takePressed('KeyE')`로 `onModeEvent('toggleShop')`. 숫자키 1만 유효(2~4 무시). 상점·엔딩 중엔 루프의 입력/물리 정지

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/modes.test.js`, Review Focus 5)
  ```js
  expect(nextMode('title', 'start')).toBe('intro');
  expect(nextMode('intro', 'introDone')).toBe('playing');
  expect(nextMode('playing', 'toggleShop')).toBe('shop');
  expect(nextMode('shop', 'toggleShop')).toBe('playing');
  expect(nextMode('title', 'toggleShop')).toBe('title');
  expect(nextMode('ending', 'toggleShop')).toBe('ending');
  expect(nextMode('shop', 'coreDestroyed')).toBe('shop');
  expect(nextMode('playing', 'coreDestroyed')).toBe('ending');
  expect(nextMode('ending', 'endingDone')).toBe('ended');
  expect(nextMode('ended', 'toTitle')).toBe('title');
  ```
- [ ] **Step 2:** `npm test -- modes` → FAIL.
- [ ] **Step 3:** `modes.js` 구현 → `npm test -- modes` PASS.
- [ ] **Step 4:** effects, icons, hud, shop 구현하고 game.js에 흐름 연결. 진행 저장은 `main.js`에서 `onProgress`가 올 때 `saveProgress` (구매 즉시, 그 밖엔 최대 10초에 한 번).
- [ ] **Step 5:** `npm test` 전체 PASS, `npm run build`.
- [ ] **Step 6:** `vite preview`나 dev 서버 + 헤드리스 브라우저 자동 조작(또는 `?autoplay=1` 개발용 쿼리로 자동 발사)으로 폭발 순간 스크린샷. Expected: 블록이 흩어지고 HUD 숫자가 올라감, 화면에 이모지 없음. `grep -P "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" -r src index.html` → 결과 없음.
- [ ] **Step 7:** 커밋 `feat: gift bomb destruction loop, HUD and upgrade shop`.

---

### Task 9: 시작 화면, 상황 설명, 엔딩 컷신

**Files:**
- Create: `src/ending/timeline.js`, `src/ending/cutscene.js`, `src/ui/screens.js`, `tests/timeline.test.js`
- Modify: `src/main.js`, `src/game.js`

**Interfaces:**
- Consumes: `nextMode`, `loadProgress`/`saveProgress`/`hasSave`/`clearSave`, `createGame`, `createEffects`
- Produces:
  - `ENDING_TIMELINE = [['collapse',0],['dusk',4],['sleighArrives',6],['despair',11],['title',16],['done',21]]`, `ENDING_TEXT = 'MERRY CHRISTMAS'`
  - `phaseAt(t): string` — `t`가 들어가는 구간 이름. `t < 0`이면 `'collapse'`, `t >= 21`이면 `'done'`
  - `phaseProgress(t): number` — 현재 구간 안에서 0~1 (`done`은 1)
  - `createCutscene(scene, camera, game)` → `{ update(dt): boolean /* 끝나면 true */ }`:
    - `collapse`: 남은 기계 전부를 0.15초 간격으로 차례로 터뜨림, 큰 흔들림
    - `dusk`: 배경·조명을 어둡게(배경 `0x1b2440` → `0x0b1020`), 루돌프는 구역 왼쪽 위 구석으로 이동, 카메라가 뒤로 빠져 폐허 전체를 봄
    - `sleighArrives`: 블록 썰매(빨강 몸체, 금색 날)와 블록 산타(빨간 옷, 흰 수염·모자 끝, 검은 벨트·장화)가 하늘에서 내려와 가운데 착륙
    - `despair`: 산타가 썰매에서 내려 무릎 꿇고(몸 낮춤+앞으로 기울임) 두 팔을 머리로, 어깨 떨림. 13초쯤 멀리 루돌프 코 빛이 두 번 반짝
    - `title`: `#ui`에 `MERRY CHRISTMAS`(크고 흰 글자, 금색 테두리, 천천히 나타남) + 하단 `처음으로` 버튼
  - `createScreens(root, handlers)` → `showTitle({ canContinue })`, `showIntro()`, `showEnding()`, `hideAll()`:
    - 타이틀: 제목 `루돌프의 반란`(옆에 루돌프 아이콘), 버튼 `시작하기`, `이어하기`(`hasSave()`일 때만 활성). 저장이 있는데 `시작하기`면 `confirm('저장된 진행을 지우고 처음부터 할까요?')`
    - 상황 설명: `올해도 썰매만 끌라고? 이번엔 내 차례다.` 그리고 `WASD 이동 · 마우스 조준 · 클릭 발사 · E 상점`. 3.5초 뒤 또는 클릭하면 `introDone`
  - 엔딩이 끝나면 `progress.endingSeen = true` 저장. `처음으로` → 타이틀, 게임 상태 초기화(재화·업그레이드 유지)

- [ ] **Step 1: 실패하는 테스트 작성**
  ```js
  expect(phaseAt(0)).toBe('collapse'); expect(phaseAt(-1)).toBe('collapse');
  expect(phaseAt(3.99)).toBe('collapse'); expect(phaseAt(4)).toBe('dusk');
  expect(phaseAt(12)).toBe('despair'); expect(phaseAt(16)).toBe('title');
  expect(phaseAt(21)).toBe('done'); expect(phaseAt(99)).toBe('done');
  expect(phaseProgress(5)).toBeCloseTo(0.5); expect(phaseProgress(99)).toBe(1);
  expect(ENDING_TEXT).toBe('MERRY CHRISTMAS');
  ```
- [ ] **Step 2:** `npm test -- timeline` → FAIL.
- [ ] **Step 3:** `timeline.js` 구현 → PASS.
- [ ] **Step 4:** `cutscene.js`, `screens.js` 구현, `main.js`를 `nextMode` 기반 흐름으로 정리(title → intro → playing ⇄ shop → ending → ended → title).
- [ ] **Step 5:** 개발용 `?ending=1` 쿼리로 엔딩만 바로 재생해서 4, 8, 12, 14, 18초 시점 헤드리스 스크린샷. Expected: 연쇄 폭발 → 어두운 폐허 → 썰매 착륙 → 무릎 꿇은 산타와 멀리 빨간 코 → `MERRY CHRISTMAS`. 쿼리 없이 열면 타이틀이 먼저 보이는지도 확인.
- [ ] **Step 6:** `npm test` 전체 PASS.
- [ ] **Step 7:** 커밋 `feat: title, intro and Santa despair ending`.

---

### Task 10: 최종 확인과 사용자 확인 꾸러미

**Files:**
- Create: `docs/checkpoints/2026-12-09-phase1.md`, `README.md`

**Interfaces:**
- Consumes: 완성된 1단계 빌드

- [ ] **Step 1:** `npm test` → 전체 PASS. `npm run build` → `dist/index.html` 하나, 크기 기록(2MB 이하).
- [ ] **Step 2:** `file://`로 연 `dist/index.html` 헤드리스 스크린샷(타이틀). 그리고 처음부터 엔딩까지 자동 진행 확인: `?autoplay=1`로 구역 1을 70% 부수고 코어를 터뜨려 엔딩이 나오는지 스크린샷으로 확인.
- [ ] **Step 3:** 성능 확인: 개발용 `?fps=1`로 화면 구석에 FPS 표시. 기계 10개를 연달아 터뜨린 직후 헤드리스(소프트웨어 렌더)에서 수치 기록. 실제 노트북 확인은 사용자 체크리스트에 넣음.
- [ ] **Step 4:** `README.md`: 게임 소개 2줄, 실행(`dist/index.html` 더블클릭), 개발 명령 3개, 조작법.
- [ ] **Step 5:** `docs/checkpoints/2026-12-09-phase1.md` — 사용자용 2시간 이내 확인 꾸러미(한국어, 이모지 없음): ① `dist/index.html` 위치와 여는 법 ② 플레이 확인 목록 8개 이내(시원하게 터지는지, 업그레이드가 체감되는지, 구역 1 걸린 시간, 엔딩 느낌, 끊김 여부 등) ③ **광장 시험 업로드 방법과 확인할 것**(파일 첨부가 되는지, 용량 제한, 올린 뒤 실행되는지) ④ 2단계 전에 정할 질문 모음.
- [ ] **Step 6:** 커밋 `docs: phase 1 checkpoint package`.
- [ ] **Step 7:** 사용자에게 GitHub 푸시 여부를 묻는다. 승인하면 `git branch -m master main` 후 `git push -u origin main`.
