# 루돌프의 반란

산타에게 도구 취급만 당하던 루돌프가 산타의 무인 자동화 선물 공장을 박살 내는 3D 파괴 게임입니다.
포장 라인 → 장난감 조립실 → 썰매 격납고 → 중앙 제어실, 네 구역을 차례로 부숴 셔터를 열고,
모은 톱니로 업그레이드하고, 중앙 제어실의 메인 코어를 부수면 산타가 돌아와 절망합니다.

## 플레이

`dist/index.html`을 더블클릭하면 브라우저에서 바로 실행됩니다(인터넷·서버 필요 없음). PC 전용입니다.

| 조작 | 키 |
|---|---|
| 이동 | W A S D |
| 조준 | 마우스 |
| 발사 | 왼쪽 클릭 (누르고 있으면 연사) |
| 업그레이드 상점 | E |

진행은 브라우저에 자동 저장되고, 시작 화면의 "이어하기"로 이어서 할 수 있습니다.

## 개발

```bash
npm install
npm run dev     # 개발 서버
npm test        # 게임 규칙 자동 테스트
npm run build   # dist/index.html 한 파일로 빌드
npm run build:release   # 광장 업로드용: release/index.html (개발용 주소 옵션 제거)
```

개발용 주소 옵션: `?play`(타이틀 건너뛰기), `?autoplay`(자동 발사), `?ending`(엔딩 바로 보기),
`?sim=초`(시뮬레이션 미리 돌리기), `?shop`(상점 열기), `?zone=N`(N번째 구역까지 열고 시작), `?fps`(FPS 표시), `?bench`(성능 측정).

설계: `docs/superpowers/specs/2026-12-02-rudolph-factory-destruction-design.md`
