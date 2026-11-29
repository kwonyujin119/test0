# 현장지휘 의사결정 롤플레잉

교육생 혼자 휴대폰 · PC 브라우저에서 하는 가상 지휘 훈련. 서버 없음, 기록은 그 기기에만(localStorage) 남는다.
**교육용 가상 훈련 · 실제 SOP 와 다를 수 있음 · 교관 검수 전 초안.**

- 열기: `sim/command/index.html` (주소 옵션 `?s=karaoke` 시나리오, `?lite=1` 간소 모드, `?fast=1&limit=3` 시험용 단축)
- 파일: `index.html`(화면 · 스타일) · `app.js`(진행 엔진 · 강평) · `core.js`(조건 · 효과 · **검사기** · 경로 모의 실행, 화면과 Node 공용) · `audio.js`(Web Audio 합성 소리) · `scene.js`(2D SVG 그림, **사물 등록표**)
- **커밋 전 검사**: `node sim/command/tools/validate.js` — 오류가 있으면 종료 코드 1. 세 경로(전부 권장 · 전부 위험 · 전부 지연)의 최종 상태 표도 찍는다. 화면도 같은 검사를 해서 오류면 시작 화면에 빨간 목록을 띄우고 시작을 막는다.
- 시나리오: `scenario/<이름>/` 폴더. `00-meta.json` 의 `files` 순서대로 단계 파일을 불러와 이어 붙인다.

## 시나리오 폴더 (karaoke)

| 파일 | 맡은 단계 |
|---|---|
| `00-meta.json` | 출동지령서(`dispatch`: 시작할 때 보여 주고 「출동」을 누르면 시작) ·  시나리오 정보 · 상태 변수 정의 · 초기 상태 · 3D 사물 배치(objects) · 파일 순서 |
| `10-dispatch.json` | ① 출동 중 |
| `20-arrival.json` | ② 현장 도착(선착대: 최초 상황판단 · 인명 검색 · 진입 조 · 도어 엔트리) |
| `25-command.json` | ③ 지휘대 도착 · 지휘권(지휘권 선언 · 전략 · 방면 A~D · 선착대 · 지휘대 임무 · 추가 요청) — 역할이 지휘대로 바뀜 |
| `27-reinforce.json` | ④ 후착대 · 특수차량 도착(후착대 임무, 굴절 · 소형사다리차(18m) 활용, 생활안전대 드론 운용 지시) |
| `30-operations.json` | ⑤ 현장 활동(층별 단위지휘관, 인명구조, 배연, 전기차 화재, 폭발 · 대원 부상 → RIT) |
| `40-control-to-extinguish.json` | ⑥ 초진 ⑦ 상황판단회의(층별 단위지휘관 이상 유무 보고 · 지휘차 앞 회의 그림) ⑧ 완진 |

한 사람(세션)이 한 파일만 고친다. 다른 단계 파일은 건드리지 않는다.

## 상태 변수 (단계 사이 계약)

정의는 `00-meta.json` 의 `state`. 효과(effect)는 모두 **더하기**(음수 = 줄이기)이고 범위 밖은 잘린다.

| 이름 | 뜻 | 범위 | 비고 |
|---|---|---|---|
| `min` | 경과 시간(신고 뒤 가상 분) | 0~240 | 결정마다 +1 자동. 시각 = `clockStart` + min |
| `fire` | 화재 확대도 | 0~100 % | 3D 연기 · 불빛 세기도 이 값 |
| `danger` | 구조대상자 위험 | 0~100 % | 강평 결과 문구에 쓰임 |
| `risk` | 대원 위험 | 0~100 % | 강평 결과 문구에 쓰임 |
| `rescued` | 구조 인원 | 0~`victimsTotal` | effect 에서는 `rescue` 로 쓴다. 최댓값은 `victimsTotal` 에서 파생(meta 에 max 를 따로 쓰지 않음) |
| `flags` | 표지(분기용 이름 모음) | — | effect 의 `"flag": "이름"`(또는 이름 배열)으로 켠다. 끄는 기능 없음 |

- 구조대상자 총원은 `victimsHiddenUntil` 표지(`knows_inside`)가 켜지기 전까지 계기판에 「확인 중」.
- **조건 형식**: `flag` · `notFlag` 는 이름 하나 또는 이름 배열(배열이면 모두 켜짐 / 모두 꺼짐).
- **진입 조건**: 단계 파일은 앞 파일이 넘긴 상태를 그대로 받는다. 앞 파일 표지를 읽으면 `contract.requires.flagsMayRead` 에 적는다. 어디서도 만들지 않은 표지를 읽으면(when · variants · enter · intro · resultIf · scene.if) 검사 오류.
- **종료 시 넘기는 상태**: `contract.hands` = `min, fire, danger, risk, rescued, flags` 전부. 새로 켜는 표지는 `contract.sets` 에 적는다(빠지면 검사 오류).
- 지금 쓰는 표지: `pre_brief` `obstacle_shared` `early_support` `late_support` `rit_pre`(10) → `sizeup` `knows_inside` `search_first` `rit`(20) → `declared` `offensive` `defensive` `sides` `first_tasks` `cmd_tasks` `agencies`(25) → `coord_vent` `bad_vent`(30) → `checked_exit`(40).

## 역할(선착대 → 지휘대)

- 단계에 `"role": "선착대" | "지휘대"` 를 쓰면 화면 위 계기판에 역할 표시가 붙고, 강평 타임라인에도 `[역할]` 이 붙는다.
- 단계에 `"card": { "tag", "title", "lines": [...] }` 를 쓰면 단계 시작 때 역할 카드가 뜨고 「확인」을 누를 때까지 기다린다(10 = 선착대 안내, 25 = 지휘대로 바뀜 강조).
- 방면 · 임무 부여 기준은 교관 지정(2026-11-29): 주출입구 면 = A, 시계방향 B · C · D / 선착 구급 = 임시의료소, 선착 펌프 = 1선 펌프차, 선착 탱크(물탱크차) = 중요탱크 지정 — 소화전 점령 → 1선 펌프 용수 보급 / 지휘팀장 = 직전대기 후착대 통제, 안전팀장 = RIT · 대원 안전, 화재조사 = 관계인 확보, 통신 = 직전대기 · 현장대응단장 보좌, 지휘운전 = 통제선 · 대기단계 지정.

## 단계 파일 작성 규칙

```
{ "file": "20-arrival", "contract": { "requires": {...}, "sets": [...], "hands": [...] },
  "stages": [ {
    "id", "name", "mood"(소리: dispatch·arrive·active·knockdown·meeting·done),
    "scene": { "cam": 카메라, "show": [사물 이름…], "if": [{ "flag", "show": [...] }] },
    "enter": [ { "flag"?, "notFlag"?, "effect": {...} } ],      // 단계 시작 때 조건부 효과
    "intro": [ { "who", "text", "flag"?, "notFlag"? } ],         // 무전 자막(소리 + 글)
    "points": [ 판단 포인트 … ] } ] }
```

판단 포인트:
- `id`(시나리오 전체 · 파일 간에도 겹치지 않게) · `kind`(무전 · 신고 · 관측 · 회의) · `title` · `text` · `variants: [{flag|notFlag, text}]` · `when`(조건이 맞을 때만 나옴)
- `timeout`(초, 20~45) · `timeoutEffect` · `timeoutResult` — 시간이 지나면 「결정 지연」으로 기록
- `info`(정보 확인, 선택): `label` · `reveal`(드러나는 정보) · `cost`(제한시간에서 빼는 초) · `min` · `flag` · `why` · `basis`
- `choices`: 3~4개. 화면에서는 판마다 순서를 섞어 보여 준다(기록은 `id`). 각각 `id` · `label` · `grade`(**권장 · 허용 · 위험**) · `effect` · `result`(바로 보이는 결과 문장, 해설 아님) · `resultIf` · **`why`**(왜 중요한가 1~2문장) · **`basis`**(근거 출처, 확인 안 됐으면 `"교관 검수 필요"`)
- `review`(모범 방향) · `basis` · `verify`(true 면 강평에 「교관 검수 필요」 꼬리표)
- `scene`: `{ "focus": 사물 이름, "show": [추가로 보일 사물] }`

규칙: 정답 하나로 단정하지 않는다(3등급 + 근거). 법령 조문 · 대응단계 발령 기준 수치 · 초진/완진 공식 정의는 원문 확인 전까지 쓰지 않고 「교관 검수 필요」로 둔다. 문장은 쉽고 짧게.

## 그림: 2D 렌더러 (scene.js) — 나중에 같은 API 로 3D 교체

지금은 가벼운 2D SVG 로 그린다. 스토리 완성도가 잡히면 **같은 `window.SimScene` API** 를 가진 3D 렌더러로 바꿔 끼운다(시나리오 · app.js 는 그대로).
- API: `init(el, META, {reduced})` · `setView({cam, show, focus})` · `setFire(0~1)` · `setMood(이름)` · `enable(켜기)` · `pause(멈춤)` · `ok` · `OBJECTS` · `CAMS`
- 사물 등록표 `OBJECTS`: 종류 → `(opts, ctx) => { svg: 'SVG 조각', focus?: [dx, dy] }`. 원점은 사물 바닥 가운데. 종류: `road` `neighbors` `building` `engine`(소방차) `firefighter`(실루엣 자리표시) `hydrant` `ladder` `smoke` `fire`. 디자인은 함수만 바꿔 끼운다.
- 배치(사물 이름 → 종류 · 위치 `at:[x,y,z]`)는 `00-meta.json` 의 `objects`. 2D 에서는 가로 = 700 − z·30, 세로 = 760 − y·30, 앞뒤 순서 = x. 종류에 `cmdcar`(현장지휘차) · `huddle`(상황판단회의 무리) · `ev` · `evfire`(전기차 · 화재) · `aerial`(굴절사다리차) · `ladder18`(소형사다리차 18m) · `safety`(생활안전차) · `drone` 도 있다. 카메라 `wide` 는 건물 오른쪽 특수차량까지 넓게 본다.
- 카메라 `CAMS`(drive · arrive · close · knockdown · meeting · done) = 화면 가운데와 보이는 높이. 바뀔 때만 짧게 보간하고 상시 루프는 없다. 연기 · 불빛은 `fire` 값과 CSS 애니메이션. reduced-motion · 강평 · 간소 모드에서는 움직임을 멈춘다.

## 모드 · 기록

- 훈련 모드: 결정 뒤 결과 문장과 「결정 이유 한 줄」만. 등급 · 근거는 강평에서. 학습 모드: 결정마다 「왜 중요한가」(등급 · why · basis).
- 설정: 소리 · 음량 · **시간 여유**(×1 · ×1.5 · ×2 · 끔 — 제한시간과 자막 시간에 곱함, 끔은 제한시간 없음) · 간소 모드(그림 · 움직임 끔). 남은 10초 · 5초를 화면 읽기 프로그램에 한 번씩 알린다. 탭을 숨긴 동안은 제한시간 · 자막이 멈춘다.
- 기록: `sim:command:settings`(소리 · 음량 · 시간 여유 · 간소 · 모드), `sim:command:runs`(최근 10회, 선택지 표시 순서 · AAR 4문 답 포함). 강평의 기본 버튼은 「결과 복사(교관 제출)」.

## 3D 배경 · 무전 교신 · 하이라이트 (2026-11-29)

- **3D 배경**: `scene3d-bridge.js`(Sim3D)가 교안 305 의 3D 현장(`sim/scene3d/index.html`)을 배경 iframe 으로 띄우고 2D 와 같은 API 로 조종한다. 단계 cam · 판단 focus → 3D 시점(cmd · front · left · rear · right · top), `fire` → 불 · 연기 세기, show 에 engine2 가 있으면 출동대 전개. WebGL 이 없거나 `?2d=1` 이면 2D 그림(scene.js). 간소 모드면 그림 없음.
- **무전 교신**: 보기를 고르면 결과 전에 「나(선착대장 · 지휘대장) → 받는 쪽」 무전과 응답이 말풍선으로 나온다. 판단에 `to`(받는 쪽) · `ack`(권장 답일 때의 응답, 「받는 이: 「…」」 형식이면 받는 이를 바꿈), 보기에 `say` · `reply` 로 문장을 바꿀 수 있다. `noRadio`(판단 또는 보기)면 무전 없이 결과만. 회의(kind 회의)는 대면 발언으로 나온다.
- **하이라이트**: `00-meta.json` 의 `keywords` 에 있는 절차 용어를 모든 보기 · 무전에 똑같이 칠한다(권장 답에만 칠하면 정답 단서가 되므로).
