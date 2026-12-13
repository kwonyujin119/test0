# A4 학습지 교안 (worksheet)

400번대 교안(영어 학습지 등)은 발표용 장이 아니라 **A4 종이 학습지**로 만든다(사용자 지시, 2026-12-13).
화면: `worksheet.html?deck=<교안 이름>` — 발표(`present.html`)로 열어도 자동으로 이 화면으로 간다.
편집기(`editor.html`)는 표지 장만 보여 주고 위에 「학습지로 열기」 띠를 띄운다. 문항은 JSON 의 `worksheet` 를 고친다.

## 교안 JSON

```json
{ "title": "402. …", "format": "a4", "slides": [ 표지 1장 ],
  "worksheet": { "kicker": "Grammar · Unit 1", "title": "…", "subtitle": "…", "minutes": 25, "note": "…", "blocks": [ … ] } }
```

- `slides` 는 교안 목록 미리보기 · 예전 발표용으로 남긴다(`present.html?raw=1&deck=…` 로 발표). 새 교안은 표지 1장이면 된다. 401 · 402 는 원래 PT 장을 그대로 남겼다.
- `worksheet` 내용이 바뀌면 이 기기에 저장된 답(`localStorage['wsheet:'+교안 이름]`)은 지워진다(문항 번호가 달라질 수 있으므로).

## blocks

| t | 필드 | 설명 |
|---|---|---|
| `h` | `title`, `small`, `desc`, `pb` | 소제목(옆 작은 글 · 아래 설명) |
| `box` | `tone`(tip · warn · note), `title`, `html` | 설명 상자 |
| `table` | `rows`(첫 줄 = 머리, `head:false` 면 머리 없음), `cols`(% 숫자 배열) | 표 |
| `qs` | `kind`(fill · mc · fix), `title`, `small`, `part`, `desc`, `pb`, `items` | 문항 묶음. `pb:true` 면 앞에서 쪽을 넘긴다. `part` 가 없으면 `title` 이 영역 이름 |
| `pagebreak` | — | 인쇄 쪽 넘김 |

글(`html`, `q`, `desc`, `exp`, 표 칸)에 쓸 수 있는 태그: `b i u s br small span`(style 은 color · font-weight · text-decoration · background-color 만). 나머지는 글자로 보인다.

## 문항(items)

| 필드 | kind | 설명 |
|---|---|---|
| `q` | 모두 | 문제. fill 은 `___` 자리에 빈칸이 생긴다 |
| `hint` | fill | 괄호 속 동사 등 |
| `answers` | fill · fix | 맞는 답 목록. 대소문자 · 끝 마침표 · 쉼표 · 축약형(`'d`=had/would, `n't`, `'ve` …)은 같게 본다 |
| `opts`, `ans` | mc | 보기 4개, 정답 번호(0부터) |
| `exp` | 모두 | 풀이(채점 뒤 틀린 문항에 보임) |
| `trap` | 모두 | 걸려든 함정 이름(결과 복사에 들어감) |

번호는 학습지 전체에서 자동으로 매긴다(`n` 을 적어도 무시).

## 학습 흐름

풀기 → [채점] → 틀린 문항 풀이 확인 → [결과 복사]로 Claude 에게 붙여 넣기 → Claude 가 약점 분석 후 다음 번호 학습지를 만든다.
「틀린 N문항만 다시 풀기」, 「확실하지 않음」 표시, 「정답지 포함 인쇄」(A4 PDF)를 지원한다.
만드는 스크립트 예: 401 · 402 는 `worksheet` 데이터를 파이썬으로 써서 넣었다(교재 문장을 옮기지 않고 같은 수준으로 새로 쓴다).

## 단어장(glossary) — 낱말 · 숙어 뜻 창

학습지 종이 위 영어 낱말을 누르면 작은 뜻 창이 뜬다(`app/ws-dict.js`). 뜻은 `worksheet.glossary` 에서 찾는다. **새 400번대 학습지를 만들 때 단어장도 함께 넣는다.**

```json
"worksheet": { …, "glossary": { "used to": "~하곤 했다(지금은 안 함) — used to + 동사원형", "exhausted": "기진맥진한, 몹시 지친" } }
```

- 열쇠는 낱말 또는 숙어(여러 낱말, 소문자로 비교). 값은 학습지 문장에서 쓰인 뜻 한 줄(한국어). 숙어는 점선 밑줄로 표시된다.
- 활용형(-s · -ed · -ing · -er · -est)은 기본형으로도 찾는다. 불규칙 활용(built · knew · left …)은 따로 적는다.
- **시제 · 수동 형태 자체를 풀어 주는 항목(had left = 이미 떠났었다 등)은 넣지 않는다** — 문법 시험의 답이 된다. 채점 전에는 답 보기(①~④) 안의 숙어 뜻을 띄우지 않는다.
- 단어장은 학습지 버전(VER)에서 빠지므로 고쳐도 학습자의 답 · 필기가 지워지지 않는다.
- 단어장에 없는 낱말: Claude API 키가 있는 기기는 [Claude 에게 뜻 묻기](누를 때만 요금, 이 기기에 저장), 없으면 네이버 사전 링크.
