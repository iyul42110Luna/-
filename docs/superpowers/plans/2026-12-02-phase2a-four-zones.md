# 루돌프의 반란 — 2a단계(구역 4개로 맵 확장) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 하나의 구역(40×24)을 옆으로 이어진 네 구역(160×24)으로 넓힌다. 구역마다 모양이 다른 부술 대상을 두고, 70%를 부수면 다음 구역 셔터가 열리게 한다. 메인 코어와 엔딩은 중앙 제어실로 옮긴다.

**Architecture:** "구역 하나" 데이터(`ZONE1`)를 "공장 전체" 데이터(`FACTORY`, 구역 4개)로 바꾼다. 상태는 구역별 파괴율, 열린 구역 수, 칸막이와 셔터 장애물까지 다루도록 넓힌다. 부술 대상의 블록 모양은 `kind`별 순수 함수가 만든다. 렌더링과 전투는 `FACTORY`를 읽도록 바꾸기만 하고, 구조는 1단계를 그대로 쓴다.

**Tech Stack:** 1단계와 같다(three@0.170.0, Vite, vitest, happy-dom).

**Spec:** `docs/superpowers/specs/2026-12-02-rudolph-factory-destruction-design.md`, 특히 5.5a. 1단계 계획: `docs/superpowers/plans/2026-12-02-phase1-core-version.md`.

## Global Constraints

- 1단계의 Global Constraints를 모두 따른다(이모지 금지, 한국어 UI, 한 방 파괴, 단일 HTML 2MB 이하, file:// 동작, 저장소 예외에도 실행).
- 구역 순서와 이름: `packing` 포장 라인 → `toys` 장난감 조립실 → `hangar` 썰매 격납고 → `control` 중앙 제어실.
- 구역 i(0부터)의 x 범위는 `[-20 + 40i, 20 + 40i]`, z 범위는 `[-12, 12]`. 전체 경계는 x `[-20, 140]`.
- 칸막이: x = 20, 60, 100. 높이 1.6, 두께 0.6. 셔터 구멍은 z `[-1.5, 4.5]`.
- 다음 구역이 열리는 기준은 현재 구역 파괴율 0.7(`CORE_UNLOCK_RATIO`를 `UNLOCK_RATIO`로 이름을 바꿔 같이 쓴다).
- 잠긴 구역의 대상은 폭탄에 맞아도 터지지 않는다.
- 메인 코어는 중앙 제어실 `(120, 1)`에 있고 크기는 6×8×6. 덮개는 중앙 제어실이 70%가 되면 열린다.
- 블록 렌더러 용량: 일반 16000, 발광 2000. 파편 상한 2500.

## Review Focus

1. **잠긴 구역 너머로 폭탄 던지기** → 칸막이 너머 대상은 터지지 않고, 작은 폭발만 보인다. (Task 3 테스트)
2. **셔터가 열리기 전에 칸막이를 통과하려 함** → 막힌다. 열린 뒤에는 셔터 구멍으로만 지나간다. (Task 3 테스트)
3. **이어하기**: 저장된 `zoneReached`가 3이면 셔터 2개가 열린 상태로 썰매 격납고 입구에서 시작한다. 손상된 값(0, 99)은 1~4로 자른다. (Task 3·5 테스트)
4. **모든 구역을 다 부순 뒤 코어를 맞힘 / 일부만 부수고 코어를 맞힘** → 둘 다 엔딩이 제대로 나온다. 연쇄 폭발은 네 구역 전체의 남은 대상에 걸친다. (Task 6)
5. **넓어진 맵에서 그림자와 카메라** → 어느 구역에 있어도 그림자가 보이고, 카메라가 맵 밖의 빈 공간을 비추지 않는다. (Task 4 스크린샷)

---

## 파일 구조

```
src/world/kinds.js        [순수, 새 파일] kind별 블록 모양 → {i,j,k,color,glow}[]
src/world/factory.js      [순수, 새 파일] FACTORY: 구역 4개, 대상 배치, 칸막이·셔터·장식 장애물, 코어
src/world/zone1.js        삭제 (factory.js로 흡수)
src/world/zoneState.js    [순수] 월드 상태로 확장
src/render/factoryScene.js  긴 공장, 구역별 간판·벨트 위 소품, 칸막이, 셔터, 그림자가 따라옴
src/render/blockRenderer.js 용량만 변경
src/systems/combat.js     셔터 열림, 잠긴 구역, 코어 위치
src/game.js, src/main.js  FACTORY 사용, 현재 구역 HUD, 이어하기 시작점, 개발 옵션 ?zone=N
src/ending/cutscene.js    중앙 제어실 기준으로 연출
tests/kinds.test.js, tests/factory.test.js, tests/world.test.js (zone.test.js 대체), tests/combat.test.js 수정
```

---

### Task 1: 대상 모양(kind)

**Files:** Create `src/world/kinds.js`, `tests/kinds.test.js`

**Interfaces:**
- Produces: `KINDS: Record<Kind, {nx, ny, nz}>` (기본 크기), `kindBlocks(kind, nx, ny, nz, accent, seed): Array<{i,j,k,color,glow}>`.
  `Kind = 'machine'|'giftPile'|'teddy'|'train'|'robot'|'castle'|'sleigh'|'crane'|'bellCrate'|'server'|'monitors'|'printer'`
  - `machine`: 1단계의 `machineBlocks` 색 규칙 그대로(모든 칸).
  - 나머지는 아래 크기와 특징을 가진 블록 모형이다. 세부 모양은 빌더 재량이고, 기준은 한눈에 알아보이는 것이다.

    | kind | 기본 nx×ny×nz | 특징 |
    |---|---|---|
    | giftPile | 5×5×5 | 2×2×2 선물 상자가 피라미드처럼 쌓이고, 상자마다 색이 다르며 금색 리본 십자 |
    | teddy | 5×7×4 | 갈색 몸통·머리·귀, 황갈색 주둥이, 검은 눈, 빨간 나비넥타이 |
    | train | 7×4×3 | 빨간 기관차, 검은 굴뚝, 초록 객차, 검은 바퀴 |
    | robot | 4×6×3 | 회색 몸, 빨강·파랑 무늬, 노란 발광 눈, 등에 금색 태엽 |
    | castle | 5×5×5 | 무지개색 장난감 블록 탑 2~3개 |
    | sleigh | 6×3×4 | 빨간 몸통, 금색 썰매날 |
    | crane | 3×7×3 | 노란 기둥과 팔, 검은 갈고리 |
    | bellCrate | 3×3×3 | 갈색 나무 상자, 위에 금색 방울 |
    | server | 3×6×2 | 짙은 회색 랙, 초록·파랑 발광 표시등 |
    | monitors | 6×4×2 | 검은 틀, 파란 발광 화면 |
    | printer | 4×3×3 | 흰 본체, 앞으로 길게 나온 흰 종이 |
- 같은 `seed`면 결과가 항상 같다(결정적).

- [ ] **Step 1: 실패하는 테스트 작성** — 모든 kind를 기본 크기로 돌려서 다음을 확인한다. 블록이 1개 이상이다. 모든 `i<nx, j<ny, k<nz`(0 이상, 정수)다. 같은 칸이 중복되지 않는다. `color`는 0~0xffffff 정수다. 같은 seed로 두 번 부르면 결과가 같다. `machine`은 `nx*ny*nz`개다. `teddy`에는 빨간 블록(`0xc62828`)이 있다. `server`와 `monitors`에는 `glow:true` 블록이 있다.
- [ ] **Step 2:** `npx vitest run kinds` → FAIL(모듈 없음)
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `npx vitest run kinds` → PASS
- [ ] **Step 5:** 커밋 `feat: voxel kinds for zone-specific targets`

### Task 2: 공장 배치 데이터

**Files:** Create `src/world/factory.js`, `tests/factory.test.js`. Delete `src/world/zone1.js` and update its importers to `FACTORY` (in this task, only the data; the consumers change in Tasks 3–5, so keep a temporary `ZONE1 = FACTORY.zones[0]`-style export until Task 5 removes it).

**Interfaces:**
- Produces `FACTORY = { bounds, spawn, zones: Zone[], core: MachineDef, walls: Rect[], gates: Gate[], decor: Rect[] }`
  - `Zone = { index, key, name, sign, bounds, entry: {x,z}, beltItem: 'gift'|'toy'|'bell'|'paper', objects: MachineDef[] }`
  - `MachineDef = { id, kind, x, z, nx, ny, nz, accent, zone: index, isCore?: true }`
  - `Rect = { minX, maxX, minZ, maxZ }`. `walls`: 칸막이 중 셔터 구멍을 뺀 부분. `gates[i]`: 구역 i와 i+1 사이 셔터 사각형. `decor`: 구역별 뒤쪽 벨트(z `[-10.85, -9.15]`, 구역 x 범위보다 2씩 안쪽).
  - 이름·간판: packing `포장 라인`/`SANTA GIFT FACTORY`, toys `장난감 조립실`/`TOY WORKSHOP`, hangar `썰매 격납고`/`SLEIGH HANGAR`, control `중앙 제어실`/`CONTROL ROOM`
  - `spawn = {x:-17, z:8}`. `entry`: 구역 0은 spawn, 나머지는 `{x: 왼쪽 경계 + 2.5, z: 1.5}`
  - 대상 개수: packing 22~26(1단계 24개 위치를 그대로 쓰되 kind는 `machine`과 `giftPile`을 섞음), 나머지 각 18~24. 코어 `{id:'core', kind:'machine', x:120, z:1, nx:6, ny:8, nz:6, zone:3, isCore:true}`
- [ ] **Step 1: 실패하는 테스트 작성**
  - 구역 4개의 key와 이름이 순서대로 맞다. 구역 경계가 Global Constraints 값과 같다.
  - 모든 대상이 자기 구역 경계 안에 있다.
  - 대상끼리 간격이 1.0 이상이다(코어 포함).
  - 벨트 줄과 겹치지 않는다(`maxZ < -11 || minZ > -9`).
  - spawn과 각 entry에서 3.0 넘게 떨어져 있다.
  - 셔터 통로(칸막이 x ± 3, z `[-1.5, 4.5]`)와 겹치지 않는다.
  - id는 모두 다르다. 개수가 범위 안이다.
  - 구역마다 kind가 정해진 목록 안에 있다: packing `{machine, giftPile}`, toys `{teddy, train, robot, castle}`, hangar `{sleigh, crane, bellCrate}`, control `{server, monitors, printer}`. 각 구역에 그 목록의 kind가 모두 1개 이상 있다.
  - `walls`와 `gates`를 합치면 각 칸막이가 z `[-12, 12]`를 빈틈없이 덮는다.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** 커밋 `feat: four-zone factory layout`

### Task 3: 월드 상태

**Files:** Modify `src/world/zoneState.js`, `src/config.js`(`UNLOCK_RATIO`). Replace `tests/zone.test.js` with `tests/world.test.js`.

**Interfaces:**
- `machineBlocks(def)` → `kindBlocks` 결과를 월드 좌표 `{x,y,z,color,glow}`로 바꾼다(1단계 공식 그대로).
- `createWorldState(factory, unlocked = 1)` → `{ factory, machines: Map<id,{def, alive, blockCount}>, zoneTotals: number[], zoneDestroyed: number[], unlocked, coreOpen }`(코어는 합계에서 뺀다).
- `destroyMachine(state, id)` → 죽었거나, `def.zone >= unlocked`이거나, 코어인데 `!coreOpen`이면 `false`
- `zoneRatio(state, i)`, `zoneIndexAt(state, x)` (경계 밖은 가장 가까운 구역)
- `updateUnlocks(state)` → `Array<{type:'gate', zone:i} | {type:'core'}>`. 열린 구역 중 마지막 구역의 파괴율이 0.7 이상이면, 다음 구역이 있을 때 `unlocked++`와 `gate` 이벤트를 낸다. 다음 구역이 없으면(중앙 제어실) `coreOpen = true`와 `core` 이벤트를 낸다. 한 번에 하나씩만 내고, 이미 일어난 이벤트는 다시 내지 않는다.
- `machinesInRadius(state, x, z, r)` → 잠긴 구역과 닫힌 코어는 뺀다.
- `obstacles(state)` → `Rect[]`: 살아 있는 대상의 발자국 + `walls` + 닫힌 셔터(`gates[i]`, i ≥ unlocked - 1) + `decor`
- `resolveMove(state, from, to, radius = 0.6)` → 1단계와 같은 미끄러짐 규칙을 `factory.bounds`와 `obstacles(state)`로 처리
- `setUnlocked(state, n)` → n을 `[1, zones.length]`로 자른다(이어하기용).

- [ ] **Step 1: 실패하는 테스트 작성** — 작은 가짜 공장(구역 2개, 대상 몇 개)과 실제 `FACTORY`로 다음을 확인한다.
  - 잠긴 구역 대상은 `destroyMachine`과 `machinesInRadius` 모두에서 빠진다(Review Focus 1).
  - 구역 0을 70% 부수면 `gate` 이벤트가 정확히 한 번 나고, 그 뒤 구역 1 대상을 부술 수 있다.
  - 마지막 구역이 70%가 되면 `core` 이벤트가 나고 코어를 부술 수 있다.
  - 닫힌 셔터와 칸막이는 지나갈 수 없다. 셔터가 열리면 구멍으로 지나간다. 칸막이의 구멍 아닌 부분은 계속 막힌다(Review Focus 2).
  - 벨트는 지나갈 수 없다.
  - `setUnlocked(state, 99)` → 4, `setUnlocked(state, 0)` → 1(Review Focus 3).
  - 1단계 zone 테스트 중 아직 의미 있는 것(블록 격자, 경계 미끄러짐, 부서진 대상 자리 통과)은 새 API로 옮긴다.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** `npx vitest run` 전체 PASS(이 시점에 소비자 코드가 깨지면 Task 4~5에서 고칠 부분만 임시로 맞춘다) → **Step 5:** 커밋 `feat: world state with zone unlocks, gates and obstacles`

### Task 4: 넓어진 공장 화면

**Files:** Modify `src/render/factoryScene.js`, `src/render/blockRenderer.js`, `src/game.js`, `src/main.js`, `src/ui/hud.js`(필요하면)

**Interfaces:**
- `buildFactoryScene(scene, factory)` → `{ hemi, sun, update(dt, t, focus), openGate(i) }`. 뒷벽은 전체 길이. 왼쪽 벽은 x=-20. 칸막이는 낮은 벽돌색 벽. 셔터는 빨강·흰 줄무늬 블록이고 `blocks`로 그려서 `openGate`가 터뜨릴 수 있게 한다(셔터 블록 목록을 반환해 combat이 `spawnBurst`에 넘김). 간판은 구역마다 하나. 벨트 위 소품은 구역별로 선물/장난감 블록/방울/종이. 전구 줄은 전체 길이. 해(그림자 카메라)는 `focus`를 따라간다.
- `game.js`: `FACTORY`와 `createWorldState`를 쓴다. 카메라 초점 제한은 `factory.bounds` 기준. `game.currentZone()`이 `zoneIndexAt`을 감싼다. 시작 위치는 `factory.zones[unlocked-1].entry`.
- HUD: 현재 구역 이름과 그 구역 파괴율.
- `?zone=N` 개발 옵션: N번째 구역까지 열린 상태로 그 입구에서 시작한다.
- [ ] **Step 1:** 구현(화면 코드라 단위 테스트 대신 스크린샷으로 확인)
- [ ] **Step 2:** `npm test` 전체 PASS, `npm run build`
- [ ] **Step 3:** 헤드리스 스크린샷 `?zone=1`, `?zone=2`, `?zone=3`, `?zone=4`. Expected: 구역마다 다른 대상이 보이고, 간판, 칸막이, 셔터, 그림자가 있다. 맵 밖의 빈 공간이 화면 절반을 넘지 않는다(Review Focus 5).
- [ ] **Step 4:** 커밋 `feat: render the four-zone factory`

### Task 5: 셔터 열기, 잠긴 구역, 이어하기

**Files:** Modify `src/systems/combat.js`, `src/main.js`, `tests/combat.test.js`

**Interfaces:**
- `burstMachine` 뒤에 `updateUnlocks` 이벤트를 처리한다. `gate`이면 셔터 블록 폭발, 화면 흔들림, `hud.toast('<다음 구역 이름> 문이 열렸다!')`, `progress.zoneReached = max(zoneReached, unlocked)` 저장. `core`이면 1단계의 `openCore` 동작.
- 코어 덮개와 코어 조명은 `FACTORY.core` 위치에 둔다.
- 이어하기: `setUnlocked(state, progress.zoneReached)`, 열린 셔터는 처음부터 열린 채로 둔다. 시작 위치는 마지막으로 열린 구역의 entry. 새 게임은 1에서 시작한다.
- 파편 상한 2500.
- [ ] **Step 1: 실패하는 테스트 작성** (`tests/combat.test.js`, 1단계의 가짜 게임을 `FACTORY` 기반으로 바꿈)
  - 구역 0의 대상을 70%까지 터뜨리면 `progress.zoneReached`가 2가 되고 toast에 `장난감 조립실 문이 열렸다!`가 나온다.
  - 잠긴 구역 대상에 `burstMachine`을 해도 `false`가 나온다.
  - 네 구역을 차례로 70%씩 부수면 코어가 열리고, 코어를 터뜨리면 `coreDestroyed` 이벤트가 난다.
  - 1단계의 조명 개수 테스트를 새 흐름에서도 유지한다.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS → **Step 5:** 커밋 `feat: zone gates, locked zones and continue-from-zone`

### Task 6: 엔딩을 중앙 제어실로, 최종 확인

**Files:** Modify `src/ending/cutscene.js`, `src/main.js`(`?ending`), `README.md`, `docs/checkpoints/2026-12-09-phase1.md`

- 컷신은 `factory.zones[3].bounds` 기준으로 착륙 지점, 루돌프 숨는 곳, 넓은 장면 초점을 정한다. 연쇄 폭발은 네 구역 전체의 남은 대상을 대상으로 한다(`collapseSchedule`의 filler는 중앙 제어실 경계 안).
- `?ending`은 모든 셔터를 실제 경로대로 열고 코어를 터뜨린다.
- [ ] **Step 1:** 구현 → `npm test` 전체 PASS → `npm run build`(2MB 이하 확인)
- [ ] **Step 2:** 스크린샷: `?autoplay=1&sim=…`로 처음부터 엔딩까지 가는지(자동 플레이는 가장 가까운 열린 대상을 노리고, 현재 구역이 없으면 다음 구역 entry로 걸어감), 그리고 엔딩 9초·14초·19초 장면
- [ ] **Step 3:** 확인 꾸러미에 "넓어진 맵" 확인 항목 추가(구역마다 부수는 맛이 다른지, 한 판 길이)
- [ ] **Step 4:** 커밋 `feat: ending in the control room; phase 2a checkpoint items`
