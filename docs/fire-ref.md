# 소방 레퍼런스 — 복장 · 헬멧 · 계급 · 심벌 기준

소방 장면 그림을 만들거나(프롬프트 · `reference_images`), 교안에 소방 복장 · 계급장 · 심벌을 넣을 때 **먼저 읽는 문서**입니다. 어느 세션에서든 같은 기준을 씁니다.

- 눈으로 볼 때: 교안 `decks/001. 소방 레퍼런스.json` (21장)
- 그림 파일: `assets/fire-ref/` (64장, 파일 이름 = 아래 표의 경로)
- 기계가 읽는 데이터: `assets/fire-ref/index.json` (섹션 · 카드 · 사양 · 원본 프롬프트 · 출처 링크)
- 원본: 사용자가 준 `소방_이미지_기준_v2.html`(2026-12-05). 이미지는 그대로 꺼냈고 설명 문구도 바꾸지 않았습니다.

## 1. 우선순위 — 서로 다르면 위가 이깁니다

1. 사용자의 이번 지시
2. `CLAUDE.md` 「그림 속 소방 복장 기준」(교관 지시 2026-11-29)
3. 이 문서 · `assets/fire-ref/` (HTML v2)

### HTML v2 와 교관 기준이 다른 곳 (꼭 지킬 것)

> 2026-12-06 사용자 지시: 헬멧 형태 기준은 `001. 소방 레퍼런스` 8쪽 시안(`helmet4-*-sheet.webp`)이다. 아래 `helmet-cmd*` · `helmet-fire*` · `helmet-rescue*` 4방향 시안(안면렌즈형)은 이전 자료로만 남긴다.

| 항목 | HTML v2 | 따를 기준 |
|---|---|---|
| 지휘관 헬멧 색 | 청색(로열블루, `#1f4fa8`) — 원본 `helmet-cmd*.webp`, `coat-lead.webp` 는 청색. 2026-12-06 청록으로 색을 바꾼 `*-teal.webp` 를 만들어 교안 · 표에는 이것을 씀 | **청록(하늘색에 가까운 청록)**. 형태는 `helmet-cmd*` 를 보되, 색은 `assets/fire-ref/ref-cmd-teal.png` 를 `reference_images` 로 함께 넘기고 프롬프트에 `teal (sky-blue-leaning)` 으로 적는다. 청색 시안만 넘기면 청색 헬멧이 나온다 |
| 형광오렌지 헬멧 | 생활안전대 · 특수차 | **운전원 · 생활안전대 · 특수차** |
| 47 AI 반사띠 | 기본 노랑, vCOM 주황 | 자료마다 다름(CLAUDE.md 형광주황, `docs/47-ai.md` 노랑 · 은색). **사용자 결정 전까지 그 작업의 사용자 지시를 따르고, 없으면 물어본다** |

## 2. 그림 만들 때 바로 쓰는 요약

| 직무 | 헬멧 | 방화복 반사띠 | 기준 그림(`reference_images`) |
|---|---|---|---|
| 지휘관(현장대응단장 · 지휘팀장 · 센터장 · 선착대장) | 청록 · 황갈색 목 덮개 | 형광주황 | `assets/fire-ref/helmet4-teal-sheet.webp` (+ 색 `ref-cmd-teal.png`) |
| 화재진압대원 | 검정 유광 | 형광연두 | `assets/fire-ref/helmet4-black-sheet.webp`, `coat-crew.webp` |
| 구조대원 | 빨강 · 목 덮개 황색(황갈색) | 형광연두 | `assets/fire-ref/helmet4-red-sheet.webp` |
| 운전원 · 생활안전 · 특수차 | 형광오렌지, 고글형(Dräger HPS 3500 형태) | 형광연두 | `assets/fire-ref/helmet-special.webp` |
| 구급대원 | 흰색, 가벼운 안전모형(SCA1205XR 형태) | — | `assets/fire-ref/helmet-ems.webp` |

- 방화복은 모두 황갈색. 띠: 소매 2줄, 가슴 · 등 1줄, 밑단 1줄, 무릎 아래 1줄. 검정 공기호흡기 하네스, 가슴 면체, 어깨 주황 직각 랜턴, 검정 장갑 · 장화.
- 장면 그림에 **기관 로고 · 읽히는 글자 금지**. 헬멧 · 모자 · 흉장의 금색 새매만 작게, 형태만.
- 얼굴은 20~30대(지휘관 30대 후반 가능). 노인 · 주름진 얼굴 피함.
- 프롬프트를 쓰기 전에 `tools/image-prompting/GUIDE.md` 와 `CLAUDE.md` 과금 잠금 규칙을 따른다.

### 영어 프롬프트 기본 문장 (교관 기준 반영)

```
Helmet: Korean fire service helmet, NO brim, rounded glossy shell with a raised ridge running front-to-back over the crown and molded ribs, no visible face visor, gold eagle-wing Korean fire service emblem at the front center (shape only, no readable text), fluorescent yellow-green reflective strips: one short strip on each side of the emblem at the front, two horizontal strips across the back, three slanted strips on each side, black side bracket at ear level, tan fabric neck curtain hanging to the shoulders, black chin strap with buckle. Shape reference: assets/fire-ref/helmet4-teal-sheet.webp.
Helmet color by role: incident commander = glossy TEAL (sky-blue-leaning teal, not royal blue); fire suppression = glossy black; rescue = glossy red; driver / community safety / special vehicle crew = fluorescent orange technical-rescue helmet with goggles; EMS = white lightweight safety helmet.
Turnout: tan/khaki aramid turnout coat and trousers (identical for every firefighter), wide reflective trim: two bands on each sleeve, one band across chest and back, one band at the hem, one band below each knee; black SCBA harness, SCBA face mask hanging on the chest, orange right-angle flashlight on the shoulder strap, black gloves, black fire boots. Reflective bands: fluorescent orange for commanders, fluorescent yellow-green for crew.
Avoid: American brimmed helmet, construction hard hat, yellow American turnout gear, royal-blue commander helmet, the word FIRE or any readable text, logos of real companies, aged or weathered faces.
```

HTML v2 원본 프롬프트(직무별 상반신 · 전신 · 사진 색 바꾸기 · 47 AI 턴어라운드)는 `assets/fire-ref/index.json` 의 각 카드 `prompts` 에 그대로 있습니다. 원본의 지휘관 프롬프트는 `glossy blue` 이므로 쓸 때 위 기준으로 바꿉니다.

## 3. 계급 한눈에

| 계급 | 문양 |
|---|---|
| 소방사시보 · 소방사 · 소방교 · 소방장 | 받침 위 육각수 1 · 2 · 3 · 4개 |
| 소방위 | 태극을 둘러싼 육각수 6개 문양 1개 |
| 소방경 · 소방령 · 소방정 | 소방위 문양 2 · 3 · 4개 |
| 소방준감 | 태극 둘레에 소방위 문양 5개를 오각형으로 배열한 문양 1개 |
| 소방감 · 소방정감 · 소방총감 | 소방준감 문양 2 · 3 · 4개 |

- 활동복: 왼소매 119 소매표장 밑 0.5cm, 검정 고무 계급장(75×27mm, 흰 문양).
- 근무복 · 기동복: 군청 바탕 자수 계급장, 양쪽 어깨 견장에 고리.
- 정복: 예장계급장(금색 자수 바탕 + 금속 계급장), 좁은 쪽이 목을 향하게. 그림 `assets/fire-ref/dress-rank-1.webp`(소방사시보) ~ `dress-rank-12.webp`(소방총감).

## 4. 섹션별 전체 기준 (HTML v2 그대로)

상태: 확정 · 사진 확정 = 그대로 써도 됨 / 생성 시안 = 훈련용 AI 시안(작은 문양은 원문 확인) / 확인 필요 · 틀린 예 = 쓰지 않음.
방향(좌 · 우)은 착용자 기준.

### 1. 심벌

앱 화면(홈·메뉴·보고서)에만 씁니다. 장면 이미지 안에는 기관 로고를 넣지 않고, 헬멧·모자·흉장의 금색 소방 휘장만 작게 형태로 그립니다(글자 없음).

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/sym-ictc.png` | 지휘역량강화센터 | 확정 | 쓰는 곳: 홈 화면 중앙 심벌, 앱 아이콘 / 원본: 로고 자료(v2) 1-1 ~ 1-3 |
| `assets/fire-ref/sym-ifa.png` | 인천소방학교 | 확정 | 쓰는 곳: 홈 화면 하단 기관 표기 / 원본: 로고 자료(v2) 2-1 ~ 2-3 |
| `assets/fire-ref/sym-hq.png` | 인천소방본부 | 확정 | 쓰는 곳: 홈 화면 하단 기관 표기 / 원본: 로고 자료(v2) 3-1 ~ 3-3 |
| `assets/fire-ref/sym-badge.png` | 소방 마크(새매) | 사진 확정 | 형태: 금색 새매와 펼친 날개, 중앙 횃불 문양, 아래 관창 두 개 / 쓰는 곳: 헬멧 정면 중앙, 활동모 정면, 기동복 가슴 흉장 — 작게 / 이미지 규칙: 형태만, 세부 문양은 읽히지 않을 만큼 작게 / 원본: 사용자 첨부 이미지 |
| `assets/fire-ref/sym-kfs.png` | 대한민국 소방 마크(119) | 사진 확정 | 형태: 은색 육각 별 테두리 + 남색 육각 판 + 주황 원(대한민국소방 / KOREA FIRE SERVICE) + 가운데 119 / 대조 기준: 별표 5 소매표장. 원형 안에 대한민국소방 글자와 119 도안. 규격 75 × 88 mm / 이미지 규칙: 패치·차량에 작게, 글자는 읽히지 않게 / 원본: 사용자 첨부 이미지 |

### 2. 헬멧

청록 지휘관·검정 진압대원·적색 구조대원은 프로젝트의 방화헬멧 형태로 표현합니다. 흰색 구급대원과 형광주황 생활안전대·특수차는 비화재 현장용 안전헬멧으로 모델별 셸과 부품을 구분했습니다. 장비 모델은 조달 규격서와 제품 자료에서 확인한 제작 참고 사례입니다. 각 모델의 정면·후면·좌측면·우측면 순서이며 방향은 착용자 기준입니다. 방화헬멧의 후면 스티커와 부품 배치는 훈련용 재구성입니다.

| 항목 | 기준 |
|---|---|
| 방화헬멧 | 청색·검정·적색 시안에 적용. 깊게 내려오는 셸, 큰 안면 보호렌즈, 아라미드계 목덮개, 턱끈 |
| 구급 안전헬멧 | 흰색 SCA1205XR 참고. 얕은 폴리카보네이트 셸, 개폐형 통기구, 반사표시, 4점 턱끈 및 턱받침 |
| 기술구조 안전헬멧 | 형광주황 Dräger HPS 3500 참고. 짧은 물받이형 앞턱, 환기부, 눈을 보호하는 고글 및 조절식 턱끈 |
| 소속기관별 장비 | 특정 생활안전대·특수차의 지급 모델은 공개 자료로 확인되지 않았습니다. 형광주황은 훈련 프로젝트 기준입니다. |

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/helmet-rescue.webp` | 구조대원 — 적색 · 정면 | 생성 시안 | 방향·디테일: 금색 새매 표장, 좌우 반사표시, 투명 곡면 안면렌즈 / 셸: 적색 유광 / 목 덮개: 황갈색(기본) / 방화복 띠: 구조대원은 형광연두 |
| `assets/fire-ref/helmet-rescue-view-1.webp` | 구조대원 — 적색 · 후면 | 생성 시안 | 방향·디테일: 셸 뒤쪽, 후두부 조절부와 황갈색 목덮개 / 셸: 적색 유광 / 목 덮개: 황갈색(기본) / 방화복 띠: 구조대원은 형광연두 |
| `assets/fire-ref/helmet-rescue-view-2.webp` | 구조대원 — 적색 · 좌측면 | 생성 시안 | 방향·디테일: 바이저 힌지, 측면 반사표시와 목덮개 / 셸: 적색 유광 / 목 덮개: 황갈색(기본) / 방화복 띠: 구조대원은 형광연두 |
| `assets/fire-ref/helmet-rescue-view-3.webp` | 구조대원 — 적색 · 우측면 | 생성 시안 | 방향·디테일: 바이저 힌지, 측면 반사표시와 턱끈 / 셸: 적색 유광 / 목 덮개: 황갈색(기본) / 방화복 띠: 구조대원은 형광연두 |
| `assets/fire-ref/helmet-cmd-teal.webp` | 지휘관 — 청록 · 정면 | 생성 시안(Higgsfield Nano Banana 2.1 재생성, 1024px, 2026-12-06) | 방향·디테일: 금색 새매 표장, 좌우 반사표시, 투명 곡면 안면렌즈 / 셸: 청록 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 현장지휘관·지휘대장·선착대장(P02) / 방화복 띠: 형광주황 |
| `assets/fire-ref/helmet-cmd-view-1-teal.webp` | 지휘관 — 청록 · 후면 | 생성 시안 | 방향·디테일: 셸 뒤쪽과 목덮개 / 셸: 청록 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 현장지휘관·지휘대장·선착대장(P02) / 방화복 띠: 형광주황 |
| `assets/fire-ref/helmet-cmd-view-2-teal.webp` | 지휘관 — 청록 · 좌측면 | 생성 시안(Higgsfield Nano Banana 2.1 재생성, 1024px, 2026-12-06) | 방향·디테일: 안면렌즈 힌지, 측면 반사표시 / 셸: 청록 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 현장지휘관·지휘대장·선착대장(P02) / 방화복 띠: 형광주황 |
| `assets/fire-ref/helmet-cmd-view-3-teal.webp` | 지휘관 — 청록 · 우측면 | 생성 시안 | 방향·디테일: 안면렌즈 힌지, 측면 반사표시 / 셸: 청록 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 현장지휘관·지휘대장·선착대장(P02) / 방화복 띠: 형광주황 |
| `assets/fire-ref/helmet-fire.webp` | 진압대원 — 검정 · 정면 | 생성 시안 | 방향·디테일: 금색 새매 표장, 좌우 반사표시, 투명 곡면 안면렌즈 / 셸: 검정 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 진압대원 / 방화복 띠: 형광연두 |
| `assets/fire-ref/helmet-fire-view-1.webp` | 진압대원 — 검정 · 후면 | 생성 시안 | 방향·디테일: 셸 뒤쪽과 목덮개 / 셸: 검정 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 진압대원 / 방화복 띠: 형광연두 |
| `assets/fire-ref/helmet-fire-view-2.webp` | 진압대원 — 검정 · 좌측면 | 생성 시안 | 방향·디테일: 안면렌즈 힌지, 측면 반사표시 / 셸: 검정 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 진압대원 / 방화복 띠: 형광연두 |
| `assets/fire-ref/helmet-fire-view-3.webp` | 진압대원 — 검정 · 우측면 | 생성 시안 | 방향·디테일: 안면렌즈 힌지, 측면 반사표시 / 셸: 검정 유광 / 나머지: 구조대원 헬멧과 같음 / 적용: 진압대원 / 방화복 띠: 형광연두 |
| `assets/fire-ref/helmet-ems.webp` | 구급대원 — 흰색 · 정면 | 생성 시안 | 방향·디테일: 흰색 셸과 전면 랜턴 / 형태 참고: 한컴라이프케어 SCA1205XR / 근거: 흰색 구급대원용으로 제시된 나라장터 조달 모델 / 세부: 짧은 앞쪽 턱, 개폐식 통기 슬롯, 4점 턱끈 및 턱받침, 반사 스티커. 조달 규격서상 고글은 선택 사항 |
| `assets/fire-ref/helmet-ems-view-1.webp` | 구급대원 — 흰색 · 후면 | 생성 시안 | 방향·디테일: 후두부 조절부, 후면 반사표시 / 형태 참고: 한컴라이프케어 SCA1205XR / 근거: 흰색 구급대원용으로 제시된 나라장터 조달 모델 / 세부: 짧은 앞쪽 턱, 개폐식 통기 슬롯, 4점 턱끈 및 턱받침, 반사 스티커. 조달 규격서상 고글은 선택 사항 |
| `assets/fire-ref/helmet-ems-view-2.webp` | 구급대원 — 흰색 · 좌측면 | 생성 시안 | 방향·디테일: 통기구, 턱끈, 반사표시 / 형태 참고: 한컴라이프케어 SCA1205XR / 근거: 흰색 구급대원용으로 제시된 나라장터 조달 모델 / 세부: 짧은 앞쪽 턱, 개폐식 통기 슬롯, 4점 턱끈 및 턱받침, 반사 스티커. 조달 규격서상 고글은 선택 사항 |
| `assets/fire-ref/helmet-ems-view-3.webp` | 구급대원 — 흰색 · 우측면 | 생성 시안 | 방향·디테일: 통기구, 턱끈, 반사표시 / 형태 참고: 한컴라이프케어 SCA1205XR / 근거: 흰색 구급대원용으로 제시된 나라장터 조달 모델 / 세부: 짧은 앞쪽 턱, 개폐식 통기 슬롯, 4점 턱끈 및 턱받침, 반사 스티커. 조달 규격서상 고글은 선택 사항 |
| `assets/fire-ref/helmet-special.webp` | 생활안전대·특수차 — 형광주황 · 정면 | 생성 시안 | 방향·디테일: 형광주황 셸과 눈 보호용 고글 / 형태 참고: Dräger HPS 3500 / 근거: 형광주황 제품 규격이 확인되는 기술구조용 참고 모델 / 세부: 짧은 앞챙과 배수 가장자리, 환기부, 눈 보호용 고글, 측면 액세서리 연결부. 목 보호대는 선택 사항 |
| `assets/fire-ref/helmet-special-view-1.webp` | 생활안전대·특수차 — 형광주황 · 후면 | 생성 시안 | 방향·디테일: 고글 밴드, 후두부 조절부 / 형태 참고: Dräger HPS 3500 / 근거: 형광주황 제품 규격이 확인되는 기술구조용 참고 모델 / 세부: 짧은 앞챙과 배수 가장자리, 환기부, 눈 보호용 고글, 측면 액세서리 연결부. 목 보호대는 선택 사항 |
| `assets/fire-ref/helmet-special-view-2.webp` | 생활안전대·특수차 — 형광주황 · 좌측면 | 생성 시안 | 방향·디테일: 환기부, 고글 밴드 및 턱끈 / 형태 참고: Dräger HPS 3500 / 근거: 형광주황 제품 규격이 확인되는 기술구조용 참고 모델 / 세부: 짧은 앞챙과 배수 가장자리, 환기부, 눈 보호용 고글, 측면 액세서리 연결부. 목 보호대는 선택 사항 |
| `assets/fire-ref/helmet-special-view-3.webp` | 생활안전대·특수차 — 형광주황 · 우측면 | 생성 시안 | 방향·디테일: 환기부, 고글 밴드 및 턱끈 / 형태 참고: Dräger HPS 3500 / 근거: 형광주황 제품 규격이 확인되는 기술구조용 참고 모델 / 세부: 짧은 앞챙과 배수 가장자리, 환기부, 눈 보호용 고글, 측면 액세서리 연결부. 목 보호대는 선택 사항 |
| `assets/fire-ref/helmet-ref.png` | 참고 — 헬멧 색 구분표 | 확정 | 출처: 사용자 제공 참고 이미지(2026-12-05) |
| `assets/fire-ref/helmet-wrong.png` | 틀린 예 — 챙 달린 헬멧 | 틀린 예 | 문제: 챙 있는 미국식 형태 / 교정: 선착대장(P02)은 청색 헬멧과 주황 반사띠 적용 |

출처: [대한민국 정책브리핑 · 방화헬멧과 비화재 현장용 안전헬멧 구분](https://www.korea.kr/briefing/policyBriefingView.do?newsId=148888615) · [나라장터 · 방화헬멧 안면렌즈·목덮개·턱끈 조달 규격](https://www.g2b.go.kr/pn/pnp/pnpe/UntyAtchFile/downloadFile.do?bidPbancNo=R26BK01524543&bidPbancOrd=000&fileSeq=4&fileType=&prcmBsneSeCd=01#page=1) · [나라장터 · SCA1205XR 구급용 흰색 및 구성품](https://www.g2b.go.kr/pn/pnp/pnpe/UntyAtchFile/downloadFile.do?bidPbancNo=R26BK01457600&bidPbancOrd=000&fileSeq=2&fileType=&prcmBsneSeCd=01#page=20) · [한컴라이프케어 · SCA1205XR 제조사 제품 사진](https://www.hancomlifecare.com/user/product/detail.do?prctSeq=108&searchCat1Cd=1&searchCat2Cd=28) · [국내 공급사 · Dräger HPS 3500 형광주황 제품 사진·규격](https://www.sgt.ne.kr/img_up/shop_pds/kp631/contents/myboard/sub0303/an-jeondrgerhps3500-gyu-gyeok-seo_250407.pdf) · [Dräger · HPS 3500 제조사 사용설명서](https://www.draeger.com/Content/Documents/Products/hps-ifu-9301050-fr-me.pdf)

### 3. 방화복

방화복은 모두 공통(황갈색)이고 반사띠 색으로만 구분합니다. 구조대원 방화복도 진압대원과 같습니다.

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/coat-crew.webp` | 대원(진압·구조) — 형광연두 띠 | 생성 시안 | 색: 황갈색 방화복 상하의 / 띠 위치: 소매 2줄, 가슴·등 1줄, 상의 밑단 1줄, 무릎 아래 1줄 / 장비: 검정 공기호흡기 하네스, 가슴에 매단 면체, 어깨끈 주황 직각 랜턴, 검정 장갑·장화, 방화두건 / 얼굴: 20~30대 / 근거: 훈련 프로젝트의 반사띠 및 장비 배치 기준 |
| `assets/fire-ref/coat-lead-teal.webp` | 지휘관·대장 — 형광주황 띠 | 생성 시안 | 대상: 현장지휘관·지휘대장·선착대장 / 색: 황갈색 방화복과 형광주황 반사띠 / 헬멧: 청록 / 지휘대장: 조끼 없이 표현 / 근거: 훈련 프로젝트 배색 |

### 4. 활동복

스탠드칼라와 앞지퍼가 있는 주황 상의에 검회색 하의를 맞춥니다. 긴팔 첨부 실사로 배색을 보완했습니다.

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/act-long.webp` | 활동복 긴팔 · 정면 | 생성 시안 | 부착물 기준: 왼가슴 금색 새매 자수, 오른가슴 자수 이름표 / 하의: 검회색 바지 / 근거: 별표 1 공식 앞·뒤 도식 참고 |
| `assets/fire-ref/act-long-1.webp` | 활동복 긴팔 · 후면 | 생성 시안 | 부착물 기준: 뒷목 중심에서 13cm 아래 검정 119 프린트(20 × 8.7cm) / 하의: 검회색 바지 / 근거: 별표 1 공식 앞·뒤 도식 참고 |
| `assets/fire-ref/act-long-2.webp` | 활동복 긴팔 · 좌측면 | 생성 시안 | 부착물 기준: 왼쪽 어깨 끝에서 3cm 아래 대한민국소방 소매표장. 표장 하단 0.5cm 아래 검정 고무 계급장 / 하의: 검회색 바지 / 근거: 공식 앞·뒤 도식과 첨부 실사에 근거한 측면 재구성(착용자 기준) / 표장 규격: 대한민국소방 119 소매표장 75 × 88mm. 소방사시보~소방정 고무 계급장 바탕 75 × 27mm / 웹 대조: 국가법령정보센터 제복별 부착 위치표 별표 2 및 나라장터 조달 규격서 |
| `assets/fire-ref/act-long-3.webp` | 활동복 긴팔 · 우측면 | 생성 시안 | 부착물 기준: 오른쪽 어깨 끝에서 3cm 아래 태극기장(8 × 6.4cm) / 하의: 검회색 바지 / 근거: 공식 앞·뒤 도식과 첨부 실사에 근거한 측면 재구성(착용자 기준) / 태극기장 세부: 가로 80 × 세로 64mm, 청색 테두리에 흰색 영문 국명 자수 / 웹 대조: 국가법령정보센터 제복별 부착 위치표 별표 2 및 나라장터 조달 규격서 |
| `assets/fire-ref/act-long-ref.png` | 활동복 긴팔 · 첨부 실사 | 사진 확정 | 출처: 사용자 첨부 사진 |
| (없음) | 활동복 반팔 | 확인 필요 | 상태: 사진 없음 — 긴팔과 같은 배색 반팔로 추정 |

### 5. 기동복

진한 주황색·군청색의 지퍼 여밈 셔츠입니다. 긴팔 도식과 첨부 반팔 실사를 대조했습니다.

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/mobile-short.png` | 기동복 반팔 | 사진 확정 | 상의: 주황 반팔 셔츠(카라, 앞여밈) / 배색: 감청 어깨 요크·견장, 옆구리 감청 패널 / 주머니: 양가슴 덮개 주머니 / 표지: 착용자 오른가슴 이름표, 오른소매 태극기, 왼소매 소방 패치(첨부 실사) / 하의: 감청 바지 / 신발: 검정 기동화 |
| `assets/fire-ref/mobile-long.webp` | 기동복 긴팔 · 정면 | 생성 시안 | 부착물 기준: 진한 군청색 어깨견장에 자수 계급장. 왼가슴 주머니 상단 0.5cm 위 새매 자수, 오른가슴 주머니 상단 0.5cm 위 이름표 / 하의: 진한 군청색 카고 바지 / 근거: 별표 1 공식 앞·뒤 도식 참고 |
| `assets/fire-ref/mobile-long-1.webp` | 기동복 긴팔 · 후면 | 생성 시안 | 부착물 기준: 등 상단 119(조달 규격서 도식). 활동복과 동일한 크기·부착 높이는 확인되지 않음 / 하의: 진한 군청색 카고 바지 / 근거: 별표 1 공식 앞·뒤 도식 참고 |
| `assets/fire-ref/mobile-long-2.webp` | 기동복 긴팔 · 좌측면 | 생성 시안 | 부착물 기준: 착용자 왼쪽 어깨 끝에서 3cm 아래 대한민국소방 119 소매표장. 첨부 원본의 은회색 외곽, 군청 육각형, 주황 원형 띠 사용 / 하의: 진한 군청색 카고 바지 / 근거: 공식 앞·뒤 도식과 첨부 실사에 근거한 측면 재구성(착용자 기준) |
| `assets/fire-ref/mobile-long-3.webp` | 기동복 긴팔 · 우측면 | 생성 시안 | 부착물 기준: 오른쪽 어깨 끝에서 3cm 아래 태극기장(8 × 6.4cm) / 하의: 진한 군청색 카고 바지 / 근거: 공식 앞·뒤 도식과 첨부 실사에 근거한 측면 재구성(착용자 기준) |

### 6. 근무복

별표 1의 연모래색 긴소매 셔츠와 검회색 하의를 기준으로 제작했습니다. 첨부 실사는 착용 형태를 참고했습니다.

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/duty-long.webp` | 근무복 긴팔 · 정면 | 생성 시안 | 부착물 기준: 군청색 어깨견장에 자수 계급장. 왼가슴 가슴표장, 오른가슴 이름표 / 하의: 검회색 정장 바지 / 근거: 별표 1 공식 앞·뒤 도식 참고 |
| `assets/fire-ref/duty-long-1.webp` | 근무복 긴팔 · 후면 | 생성 시안 | 부착물 기준: 어깨견장과 등판 재단 / 하의: 검회색 정장 바지 / 근거: 별표 1 공식 앞·뒤 도식 참고 |
| `assets/fire-ref/duty-long-2.webp` | 근무복 긴팔 · 좌측면 | 생성 시안 | 부착물 기준: 군청색 어깨견장에 자수 계급장. 왼쪽 어깨 끝에서 3cm 아래 소매표장. 동복 커프스에 소방표장 자수 / 하의: 검회색 정장 바지 / 근거: 공식 앞·뒤 도식과 첨부 실사에 근거한 측면 재구성(착용자 기준) |
| `assets/fire-ref/duty-long-3.webp` | 근무복 긴팔 · 우측면 | 생성 시안 | 부착물 기준: 군청색 어깨견장에 자수 계급장. 동복 커프스에 소방표장 자수 / 하의: 검회색 정장 바지 / 근거: 공식 앞·뒤 도식과 첨부 실사에 근거한 측면 재구성(착용자 기준) |
| `assets/fire-ref/duty-long-ref.png` | 근무복 긴팔 · 첨부 실사 | 사진 확정 | 출처: 사용자 첨부 사진 |

### 7. 정복 상의

복제 규칙 별표 1에서 남성용·여성용 정복 상의의 앞면과 뒷면을 확인했습니다.

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/formal.webp` | 남녀 정복 상의 · 공식 앞·뒤 도식 | 확정 | 색상: 검회색 / 앞면: 벌림깃과 중앙의 은색 금속 단추 4개. 양쪽 가슴과 배에 덮개 주머니가 각각 2개 / 뒷면: 등판 중앙선과 몸판 절개선. 여성용은 허리선이 들어간 형태 / 어깨: 계급장용 견장 고리. 예장 예시에는 금색 자수 견장 계급장 사용 / 출처: 국가법령정보센터 별표 1. 아래 소방청 제복 안내 및 공개 착용 사례 참조 |

출처: [국가법령정보센터 · 복제 규칙 별표 1 정복 상의 공식 앞·뒤 도식](https://www.law.go.kr/flDownload.do?flSeq=166452801#page=1) · [소방청 · 소방제복 안내](https://www.nfa.go.kr/nfa/introduce/classinfo/uniform/) · [연합뉴스 · 남녀 정복 착용 사례(전국소방기술경연대회)](https://v.daum.net/v/20240603150648543)

### 8. 47 AI 캐릭터

보조·주변 인물로만 등장하는 로봇 소방관입니다. 반사띠 색으로 이름을 구분합니다. 사람 헬멧 색 규칙은 적용하지 않습니다(흰 로봇 헬멧 고정).

| 항목 | 기준 |
|---|---|
| 체형 | 아담한 2.5등신 로봇 |
| 헬멧 | 둥근 흰색 헬멧, 정수리 작은 빨간 경광등, 양쪽 노란 귀덮개 |
| 얼굴 | 검은 유리 화면에 빛나는 하늘색 눈 두 개 |
| 복장 | 황갈색 방화복, 검은 장갑·안전화 |
| 역할 제한 | 지휘관이 아님 — 지휘대장보다 한 발 뒤, 보조 동작만 |

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/ai47-base.png` | 47 AI 캐릭터 — 노란 반사띠 | 확정 | 등장인물: P06 현장 보조 요원 / 반사띠: 노랑 / 하는 일: 드론 운용, 자원관리, 의료소 보조, 가스 측정 / 기준 그림: sachil47 AI 프로필 ai-agent 그림(얼굴 기준) |
| (없음) | 47 AI 캐릭터vCOM — 주황 반사띠 | 확정 | 등장인물: P07 지휘보조 AI·훈련 코치 / 반사띠: 주황(COM = Command) / 자리: 지휘차 안, 지휘대장 한 발 뒤 / 코치 표정: 조언(무전) · 정답(엄지) · 오답(설명) · 위기 경고(멈춤 손, 경광등 점등) / 기준 그림: 워게임 47ai-back(뒷모습) — 앞모습 그림은 이 칸에 붙여넣기 |

### 9. 부착물 검증

방향은 착용자 기준입니다. 아래 카드의 부착 위치는 국가법령정보센터 부착 위치표와 나라장터 조달 규격서를 대조했습니다. 확대 사진은 첨부 실사입니다.

| 항목 | 기준 |
|---|---|
| 금색 새매 | 별표 5 소방표장은 40 × 18 mm. 근무모·훈련모·정글모 모자표장은 60 × 28 mm. 용도에 따라 규격이 다름 |
| 대한민국소방 | 별표 5 소매표장은 75 × 88 mm. 119 문양이 들어간 근무복 금속 가슴표장은 별도 형상(53 × 63 mm) |
| 헬멧·방화복 | 헬멧 중앙 새매·형광 반사 스티커, 방화복 반사띠·공기호흡기·직각 랜턴은 프로젝트 참조 형상. 역할별 실제 장비 모델과 부착 위치의 상세 규격은 확인 자료 부족 |

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/activity-labels.png` | 활동복 긴팔 · 부착물 확대 | 사진 확정 | 가슴: 왼쪽 금색 새매 자수, 오른쪽 검정 바탕 자수 이름표 / 소매: 왼쪽 대한민국소방 119 소매표장, 오른쪽 태극기장. 양쪽 어깨 끝에서 3cm 아래 / 계급장: 왼소매 표장 하단에서 0.5cm 아래 검정 고무 계급장 / 등판: 뒷목 중심 아래 13cm, 검정 119 프린트 20 × 8.7cm |
| `assets/fire-ref/duty-labels.png` | 근무복 긴팔 · 부착물 확대 | 사진 확정 | 첨부 실사 확인: 어깨 계급장, 착용자 왼가슴 주머니의 금속 가슴표장, 오른가슴 쪽 이름표, 감청 넥타이 / 법령 확인: 별표 1은 동복 커프스 소방표장 자수와 가슴주머니 은색 금속 단추 규정. 별표 5는 근무복 가슴표장의 강선 고리 규정 / 착용 조건: 제11조의 지휘관표장은 지휘관만 착용. 넥타이는 제10조제2항에 준하는 경우 착용 / 생성 시안 대조: 금속 가슴표장·이름표·커프스 자수는 실사 수준으로 표현되지 않음 / 계급장: 군청색 바탕 자수계급장, 양쪽 어깨 견장에 고리로 부착 |
| `assets/fire-ref/mobile-labels.png` | 기동복 긴팔 · 부착물 확대 | 사진 확정 | 가슴: 왼쪽 주머니 위 금색 새매 자수, 오른쪽 주머니 위 자수 이름표. 각각 주머니 상단 0.5cm 위 / 소매: 왼쪽 대한민국소방 119 소매표장, 오른쪽 태극기장. 양쪽 어깨 끝에서 3cm 아래 / 계급장: 진한 군청색 자수 계급장을 양쪽 어깨 견장에 고리로 부착 / 등판: 규격서 도식에 등 상단 119 표기. 상의의 정확한 인쇄 크기와 위치 수치는 확인 자료 부족 |
| `assets/fire-ref/sym-kfs.png` | 기동복 왼소매 · 대한민국소방 119 원본 | 사진 확정 | 부착 위치: 착용자 왼쪽 어깨 끝에서 3cm 아래 대한민국소방 119 소매표장. 첨부 원본의 은회색 외곽, 군청 육각형, 주황 원형 띠 사용 / 도안: 첨부 원본을 표장 도안의 기준으로 사용 |

### 10. 계급장

2026-12-05 대조. 첨부 7종의 문양 구성은 복제 규칙 별표 4와 일치합니다. 생성 시안의 계급은 소방교를 예시로 지정했으며 문양의 형태와 개수는 첨부 원본을 기준으로 확인하세요.

| 항목 | 기준 |
|---|---|
| 활동복 | 왼소매 대한민국소방 소매표장 하단 0.5cm 아래에 검정 고무 계급장 |
| 근무복 | 군청색 바탕 자수 계급장을 양쪽 어깨 견장에 고리로 부착 |
| 기동복 | 진한 군청색 바탕 자수 계급장을 양쪽 어깨 견장에 고리로 부착 |
| 고무 계급장 | 소방사~소방정 기준 검정 바탕 75 × 27mm, 흰색 문양. 문양은 금속 계급장 규격의 80% |
| 자수 계급장 | 흰색 레이온사. 문양은 금속 계급장 규격의 90%. 기본 견장 고리 105 × 45mm |

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/rank-junior.png` | 소방사 · 소방교 · 소방장 · 소방위 | 사진 확정 | 소방사·소방교·소방장: 받침 위 육각수 각각 2·3·4개 / 소방위: 태극을 육각수 6개가 둘러싼 문양 1개 |
| `assets/fire-ref/rank-mids.png` | 소방경 · 소방령 · 소방정 | 사진 확정 | 소방경·소방령·소방정: 소방위 문양 각각 2·3·4개 |

### 11. 예장계급장

예장계급장 12종을 소방사시보부터 소방총감까지 순서대로 배열했습니다. 이미지의 바깥 배경은 투명합니다. 중앙 금속 문양은 별표 4를 참고했습니다.

| 항목 | 기준 |
|---|---|
| 부착 위치 | 정복 상의의 양쪽 어깨 견장. 좁은 쪽이 목을 향하도록 착용 |
| 구성 | 바탕에 금색 금속사 자수를 놓고 중앙에 해당 계급의 금속 계급장을 부착 |

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|
| `assets/fire-ref/dress-rank-1.webp` | 소방사시보 | 생성 시안 | 중앙 금속 계급장: 받침 위 육각수 1개 |
| `assets/fire-ref/dress-rank-2.webp` | 소방사 | 생성 시안 | 중앙 금속 계급장: 받침 위 육각수 2개 |
| `assets/fire-ref/dress-rank-3.webp` | 소방교 | 생성 시안 | 중앙 금속 계급장: 받침 위 육각수 3개 |
| `assets/fire-ref/dress-rank-4.webp` | 소방장 | 생성 시안 | 중앙 금속 계급장: 받침 위 육각수 4개 |
| `assets/fire-ref/dress-rank-5.webp` | 소방위 | 생성 시안 | 중앙 금속 계급장: 중앙 태극을 둘러싼 육각수 6개로 이루어진 문양 1개 |
| `assets/fire-ref/dress-rank-6.webp` | 소방경 | 생성 시안 | 중앙 금속 계급장: 소방위 문양 2개 |
| `assets/fire-ref/dress-rank-7.webp` | 소방령 | 생성 시안 | 중앙 금속 계급장: 소방위 문양 3개 |
| `assets/fire-ref/dress-rank-8.webp` | 소방정 | 생성 시안 | 중앙 금속 계급장: 소방위 문양 4개 |
| `assets/fire-ref/dress-rank-9.webp` | 소방준감 | 생성 시안 | 중앙 금속 계급장: 중앙 태극 둘레에 소방위 문양 5개를 오각형으로 배열한 문양 1개 |
| `assets/fire-ref/dress-rank-10.webp` | 소방감 | 생성 시안 | 중앙 금속 계급장: 소방준감 문양 2개 |
| `assets/fire-ref/dress-rank-11.webp` | 소방정감 | 생성 시안 | 중앙 금속 계급장: 소방준감 문양 3개 |
| `assets/fire-ref/dress-rank-12.webp` | 소방총감 | 생성 시안 | 중앙 금속 계급장: 소방준감 문양 4개 |

출처: [국가법령정보센터 · 별표 4 계급장](https://www.law.go.kr/LSW/flDownload.do?flSeq=38503476) · [소방청 · 정복 부착물 위치 안내](https://jnsbgijang.go.kr/sub/sub31.php)

### 12. 출처·검증 범위

자료 확인 2026-12-05. 4방향 이미지는 훈련용 생성 시안입니다. 정면·후면은 공식 형상도를 참고했고, 좌·우 측면은 착용자 기준으로 재구성했습니다. 생성 이미지의 작은 표장 문양과 자수·봉제 디테일은 아래 원문과 첨부 실사를 우선 확인하세요.

| 그림 | 이름 | 상태 | 내용 |
|---|---|---|---|

출처: [국가법령정보센터 · 소방공무원 복제 규칙(2026-07-01 시행)](https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=287815) · [국가법령정보센터 · 별표 1 소방복의 형상·제작 양식·재질](https://www.law.go.kr/flDownload.do?flSeq=166452801) · [국가법령정보센터 · 별표 5 소방공무원 휘장](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=131619715) · [대한민국 정책브리핑 · 소방 임무별 헬멧 색상](https://www.korea.kr/briefing/policyBriefingView.do?newsId=148888615) · [국가법령정보센터 · 별표 4 계급장 형상과 규격](https://www.law.go.kr/LSW/flDownload.do?flSeq=38503476) · [국가법령정보센터 · 별표 2 제복별 부착물의 종류 및 부착 위치](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=200201&flSeq=132772061) · [나라장터 · 계급장 등 부속품 규격서 및 제복 도식](https://www.g2b.go.kr/pn/pnp/pnpe/UntyAtchFile/downloadFile.do?bidPbancNo=R26BK01586135&bidPbancOrd=000&fileSeq=2&fileType=&prcmBsneSeCd=01)
