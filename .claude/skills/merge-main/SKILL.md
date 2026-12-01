---
name: merge-main
description: 이 저장소에서 변경을 마친 뒤 PR 없이 main 에 병합 · 푸시하고 GitHub Pages 배포 성공을 확인하는 절차. 작업 시작(최신 main 에서 worktree 만들기)과 끝(병합 · 배포 확인) 모두에 쓴다. 교안 · 문서 · 코드 변경을 main 에 올릴 때, "병합해", "올려", "배포해" 요청에 쓴다.
---

# merge-main

CLAUDE.md 「변경은 PR 없이 바로 main 에 병합한다」를 스크립트로 묶은 것입니다. 저장소 최상위에서 실행합니다.

## 순서

1. **시작** — 최신 `main` 에서 작업 브랜치를 따로 만든 worktree 로 연다(다른 세션과 폴더를 같이 쓰므로).
   ```bash
   bash .claude/skills/merge-main/merge-main.sh start claude/<작업이름>
   ```
   이후 작업은 출력된 폴더(`../wt-<작업이름>`)에서 한다.
2. **커밋** — 내가 바꾼 파일만 이름으로 스테이징한다. `git add -A` · `git add .` 은 훅이 막는다.
   ```bash
   git add "decks/12. 제목.json" assets/...
   git commit -m "..."
   ```
3. **병합 · 푸시 · 배포 확인** — worktree 폴더 안에서:
   ```bash
   bash .claude/skills/merge-main/merge-main.sh merge claude/<작업이름>
   ```
   최신 `origin/main` 에 `--no-ff` 로 병합해 `main` 으로 푸시하고(네트워크 오류는 4번까지 다시 시도), `Deploy to GitHub Pages` 결과를 최대 5분 기다린다.
4. **보고** — 출력의 「배포 성공 / 배포 실패」와 링크를 사용자에게 그대로 알린다.

## 멈추고 사용자에게 묻는 경우

- 스크립트가 **충돌(종료 코드 2)** 로 멈췄고, 사용자의 내용을 고르거나 버려야 할 때.
- 기존 교안 파일을 **지우거나 이름을 바꾸는** 커밋이 들어 있을 때(병합 전에 묻는다).
- 에이전트를 쓴 작업인데 최종 결정 에이전트의 "병합 / 고친 뒤 병합"이 아직 없을 때.

## 참고

- 배포 결과만 다시 볼 때: `bash .claude/skills/merge-main/merge-main.sh check`
- 이 스크립트는 `gh` 가 없으면 배포 확인 대신 Actions 링크만 출력한다. 사용자에게 `gh` 설치나 로그인을 부탁하지 않는다.
