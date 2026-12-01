# deck-design 참고표 · JSON 조각

`SKILL.md` 의 표와 조각입니다. 바깥 출처(URL · 확인 수준)는 `docs/PT-디자인-레퍼런스-2026.md`. 대비는 WCAG 2.x 공식으로 다시 계산한 값입니다(소수 둘째 자리 반올림).

## 1. 팔레트 (지금 있는 7개 키 `deck.colors` 에 맞춘 값)

새 토큰(accentText · accentTint · line 등)은 아직 코드에 없으므로 쓰지 않습니다. 카드 선 색 · 배지 바탕처럼 토큰이 없는 색은 요소에 hex 로 적습니다(표 아래 "덧붙이는 색").

### P1 소방 레드 = 테마 `fire` (소방안전관리자 교안 기본 추천)

`"theme": "fire"` 만 적으면 됩니다. 같은 값을 `deck.colors` 로 줄 때:

```json
"colors": { "bg": "#F4F5F7", "surface": "#FFFFFF", "title": "#121826", "fg": "#374151", "muted": "#566070", "accent": "#C4321A", "accent2": "#0E7C70" }
```

| 키 | 값 | 바탕 대비 | 흰 바탕 대비 | 흰 글자를 올리면 |
|---|---|---|---|---|
| title | `#121826` | 16.25 | 17.73 | |
| fg | `#374151` | 9.45 | 10.31 | |
| muted | `#566070` | 5.83 | 6.36 | |
| accent (1절, 글자 겸용) | `#C4321A` | 5.04 | 5.50 | 5.50 |
| accent2 (2절) | `#0E7C70` | 4.65 | 5.08 | 5.08 |

덧붙이는 색: 카드 선 `#DDE2E9`(장식, 대비 기준 없음), 빨강 배지 바탕 `#FDEDE9`(위에 `#C4321A` 4.84), 넓은 빨강 면이 필요하면 `#DC3B1F`(흰 글자 4.5 → 36px 굵게 이상만, **글자색으로는 쓰지 않음**: 바탕 대비 4.11).

### P2 기본 라이트 블루 (소방 외 일반 교안)

```json
"colors": { "bg": "#F6F7FA", "surface": "#FFFFFF", "title": "#141A26", "fg": "#3A4352", "muted": "#596273", "accent": "#1F55C9", "accent2": "#B45309" }
```

| 키 | 값 | 바탕 대비 | 흰 글자를 올리면 |
|---|---|---|---|
| title / fg / muted | `#141A26` / `#3A4352` / `#596273` | 16.26 / 9.31 / 5.73 | |
| accent | `#1F55C9` | 6.12 | 6.56 |
| accent2 (호박색) | `#B45309` | 4.69 | 5.02 |

### P3 밝은 네이비 = 테마 `navycalm` (행정 · 계획 · 법령 교안)

```json
"colors": { "bg": "#F6F7FA", "surface": "#FFFFFF", "title": "#0F1E3A", "fg": "#33405A", "muted": "#5B6472", "accent": "#1F3A6E", "accent2": "#9A3412" }
```

| 키 | 값 | 바탕 대비 | 흰 글자를 올리면 |
|---|---|---|---|
| title / fg / muted | `#0F1E3A` / `#33405A` / `#5B6472` | 15.47 / 9.70 / 5.58 | |
| accent | `#1F3A6E` | 10.38 | 11.12 |
| accent2 (적갈) | `#9A3412` | 6.82 | 7.31 |

### P4 종이 (따뜻한 아이보리, 인문 · 사례 이야기)

```json
"colors": { "bg": "#FAF8F3", "surface": "#FFFFFF", "title": "#1D1B17", "fg": "#3F3A30", "muted": "#6A6357", "accent": "#9A3412", "accent2": "#155E75" }
```

| 키 | 값 | 바탕 대비 | 흰 글자를 올리면 |
|---|---|---|---|
| title / fg / muted | `#1D1B17` / `#3F3A30` / `#6A6357` | 16.20 / 10.64 / 5.60 | |
| accent | `#9A3412` | 6.88 | 7.31 |
| accent2 | `#155E75` | 6.85 | 7.27 |

어두운 팔레트는 기본 추천에서 뺐습니다(사용자 취향: 밝게).

### 글자 그라데이션 프리셋 (각 팔레트 바탕 기준)

| 이름 | 색 | 양 끝 대비 | 비고 |
|---|---|---|---|
| 빨강 (P1 1절) | `#B42318 → #D9541A` | 6.03 / 3.68 | 48px 이상만 |
| 청록 (P1 2절) | `#0B5F59 → #0E8A7E` | 6.89 / 3.88 | 48px 이상만 |
| 잉크 (장 제목) | `#121826 → #2F4C9A` | 16.25 / 7.34 | |
| 파랑 (P2) | `#1E40AF → #2F6FE0` | 8.14 / 4.38 | 48px 이상만 |
| 네이비 (P3) | `#1F3A6E → #2B5797` | 10.38 / 6.73 | |
| 적갈 (P4) | `#7C2D12 → #B8461B` | 8.83 / 5.03 | |

앞의 넷은 편집기 [그라] 단추의 프리셋입니다. 참고: 203 v2 가 쓴 끝색 `#F2891F`(2.30) · `#1BB39A`(2.42)는 3:1 미달이라 [점검]에 "그라데이션 끝색" 경고로 나옵니다.

## 2. JSON 조각

요소 공통 필드(`id`, `rotate: 0`, `opacity: 1`, `step: 0`, `anim: "fade"`)는 줄였습니다. `id` 는 장 안에서 겹치지 않게 아무 짧은 값.

### 글자 그라데이션 (제목 핵심어 하나)

```json
{ "type": "text", "role": "title", "x": 120, "y": 120, "w": 1680, "h": 160,
  "html": "자체점검은 <span style=\"background:linear-gradient(100deg,#B42318,#D9541A);-webkit-background-clip:text;background-clip:text;color:transparent\">매월</span> 합니다",
  "style": { "fontSize": 56, "bold": true } }
```

### 형광펜 (클릭 1에 왼쪽부터 그어짐) — 도형을 글 상자보다 앞에

```json
{ "type": "shape", "shape": "rect", "x": 412, "y": 432, "w": 196, "h": 60, "fill": "#FDE68A", "opacity": 0.7, "radius": 6, "stroke": "", "strokeWidth": 0, "html": "", "style": {}, "step": 1, "anim": "wipe" },
{ "type": "text", "role": "body", "x": 120, "y": 420, "w": 1680, "h": 80, "html": "자체점검은 매월 1회 실시합니다", "style": { "fontSize": 48, "color": "$fg" } }
```

x · w 는 낱말 자리에 맞춰 발표 화면에서 한 번 보고 고칩니다(48px 한글 한 글자 폭 ≈ 48).

### 배지 (한국어 둥근 알약, 글 안에)

```html
<span style="background:#FDEDE9;color:#C4321A;padding:2px 14px;border-radius:999px;font-weight:700">함정</span>
```

종류는 `시험 포인트` · `함정` · `정답` · `외우는 법` · `현장 사례` 다섯 가지만.

### 문항 장 (레이아웃 `quiz` 와 같은 구조, 정답 ③)

노트: `"[1번 · 소방교육] 정답 ③\n풀이: …\n함정: …\n근거: 교재 …"`

```json
{ "type": "text", "role": "text", "x": 120, "y": 40, "w": 900, "h": 40, "html": "문제풀이", "style": { "fontSize": 24, "color": "$muted", "bold": true } },
{ "type": "text", "role": "text", "x": 120, "y": 90, "w": 1680, "h": 120, "html": "1.  문항", "style": { "fontSize": 40, "bold": true, "color": "$title", "lineHeight": 1.3, "valign": "middle" } },
{ "type": "shape", "shape": "rect", "x": 120, "y": 240, "w": 1680, "h": 98, "fill": "$surface", "radius": 12 },
{ "type": "text", "role": "text", "x": 150, "y": 240, "w": 1440, "h": 98, "html": "①&nbsp;&nbsp;&nbsp;보기", "style": { "fontSize": 34, "color": "$fg", "valign": "middle" } },
"… ② y 350, ③ y 460, ④ y 570 (같은 모양) …",
{ "type": "shape", "shape": "rect", "x": 120, "y": 240, "w": 1680, "h": 98, "fill": "$bg", "radius": 12, "opacity": 0.6, "step": 1, "anim": "fade" },
"… 오답 칸마다 덮개 (① y 240, ② y 350, ④ y 570) …",
{ "type": "shape", "shape": "rect", "x": 120, "y": 460, "w": 1680, "h": 98, "fill": "none", "stroke": "$accent2", "strokeWidth": 4, "radius": 12, "step": 1, "anim": "fade" },
{ "type": "text", "role": "text", "x": 1570, "y": 460, "w": 200, "h": 98, "html": "✓ 정답", "style": { "fontSize": 28, "bold": true, "color": "$title", "align": "right", "valign": "middle" }, "step": 1, "anim": "fade" },
{ "type": "text", "role": "text", "x": 120, "y": 700, "w": 1680, "h": 220, "html": "<span style=\"background:#FDEDE9;color:#C4321A;padding:2px 14px;border-radius:999px;font-weight:700\">풀이</span>&nbsp;&nbsp;…", "style": { "fontSize": 28, "color": "$fg", "lineHeight": 1.45 }, "step": 2, "anim": "up" }
```

정답 자리를 바꾸면 테두리 · ✓ 정답의 y 와 덮개 세 개의 y 를 함께 옮깁니다. "✓ 정답" 글자는 `$title` 색입니다(클린 테마의 `accent2` 노랑은 글자로 읽히지 않음). 정답 색은 테두리가 맡습니다.

### 절 표지 (레이아웃 `chapter` 와 같은 구조)

```json
{ "type": "text", "role": "text", "x": 120, "y": 150, "w": 640, "h": 290, "html": "1", "style": { "fontSize": 240, "bold": true, "color": "$accent", "lineHeight": 1, "valign": "bottom", "letterSpacing": -6 }, "anim": "fade", "enter": true },
{ "type": "text", "role": "text", "x": 120, "y": 470, "w": 640, "h": 56, "html": "제1절", "style": { "fontSize": 36, "color": "$muted", "bold": true } },
{ "type": "text", "role": "text", "x": 120, "y": 546, "w": 760, "h": 200, "html": "절 제목", "style": { "fontSize": 80, "bold": true, "color": "$title", "lineHeight": 1.2, "valign": "top" }, "anim": "up", "enter": true },
{ "type": "text", "role": "text", "x": 120, "y": 770, "w": 760, "h": 90, "html": "다룰 내용 한 줄, 쉼표로", "style": { "fontSize": 28, "color": "$muted", "lineHeight": 1.45 } },
{ "type": "shape", "shape": "rect", "x": 120, "y": 890, "w": 80, "h": 6, "fill": "$accent", "radius": 3 },
{ "type": "image", "x": 1000, "y": 120, "w": 800, "h": 840, "src": "assets/…", "fit": "cover", "radius": 16 }
```

- `제1절` 글 상자는 **그 글만** 둡니다(구역 진행 막대의 키). 다음 절은 `제2절`, 번호 `2`.
- 큰 번호에 그라데이션을 주려면 `html` 을 위 그라데이션 span 으로 감쌉니다(절 색과 같은 계열).
- 장 전환은 지정하지 않습니다(교안 기본 fade).

## 3. 출처

- 규칙의 근거로 모은 바깥 자료(디자인 시스템 · 가독성 · PT 효과 · 학습 연구, URL 32개)는 `docs/PT-디자인-레퍼런스-2026.md` 에 있습니다. **모두 웹 검색 결과로만 확인한 것**이라 그 표시를 그대로 둡니다.
- 이 파일의 대비 값은 WCAG 2.x 상대 휘도 공식으로 직접 계산했습니다(바깥 자료에 기대지 않음).
- 도해 종류(SmartArt 분류) · 아이콘에 글자 붙이기 · 모핑 짝 이름 등 「Follow Me」 교안에서 쓴 근거는 `docs/PT-시각효과-레퍼런스.md` 5절에 있습니다.

