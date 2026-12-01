#!/usr/bin/env bash
# merge-main: CLAUDE.md 「변경은 PR 없이 바로 main 에 병합한다」 절차를 같은 순서로 실행한다.
#   start <브랜치> [폴더]  최신 origin/main 에서 작업 브랜치를 새 worktree 로 만든다(기본 폴더 ../wt-<브랜치 끝 이름>)
#   merge <브랜치>         최신 origin/main 에 --no-ff 로 병합해 main 으로 푸시하고, Pages 배포 결과를 기다린다
#   check [커밋]           Deploy to GitHub Pages 결과만 다시 본다(기본: origin/main)
# 커밋(스테이징)은 이 스크립트가 하지 않는다. 바꾼 파일만 골라 git add 한다(git add -A 금지).
set -euo pipefail

REPO="kwonyujin119/test0"
cmd="${1:-}"; shift || true

push_main() {
  local i
  for i in 1 2 3 4; do
    if git push -q origin HEAD:main; then return 0; fi
    echo "푸시 실패, $((2**i))초 뒤 다시 시도 ($i/4)" >&2; sleep $((2**i))
  done
  return 1
}

check_pages() {
  local sha="$1" i out
  if ! command -v gh >/dev/null 2>&1; then
    echo "gh 가 없어 배포 결과를 확인하지 못함: https://github.com/$REPO/actions"; return 0
  fi
  for i in $(seq 1 20); do
    out=$(gh api "repos/$REPO/actions/runs?head_sha=$sha&per_page=10" \
      --jq '.workflow_runs[]|select(.name=="Deploy to GitHub Pages")|.status+" "+(.conclusion//"")+" "+.html_url' 2>/dev/null | head -1 || true)
    case "$out" in
      completed\ success*) echo "배포 성공: $out"; return 0 ;;
      completed*)          echo "배포 실패: $out"; return 1 ;;
    esac
    sleep 15
  done
  echo "배포가 5분 안에 끝나지 않음: ${out:-실행 기록 없음}"; return 1
}

case "$cmd" in
  start)
    br="${1:?브랜치 이름}"; dir="${2:-../wt-${br##*/}}"
    git fetch -q origin main
    git worktree add -q -b "$br" "$dir" origin/main
    echo "worktree 준비됨: $dir (브랜치 $br, 기준 $(git rev-parse --short origin/main))"
    ;;
  merge)
    br="${1:?브랜치 이름}"
    if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
      echo "커밋하지 않은 변경이 있음. 먼저 커밋하세요." >&2; git status --short >&2; exit 1
    fi
    git fetch -q origin main
    ahead=$(git rev-list --count "origin/main..$br")
    [ "$ahead" -gt 0 ] || { echo "$br 에 main 보다 앞선 커밋이 없음" >&2; exit 1; }
    git checkout -q --detach origin/main
    if ! git merge -q --no-ff "$br" -m "Merge ${br##*/}: $(git log -1 --format=%s "$br")"; then
      echo "충돌: 사용자 내용을 고르거나 버려야 하면 병합 전에 사용자에게 묻는다(CLAUDE.md 예외)." >&2
      git merge --abort; git checkout -q "$br"; exit 2
    fi
    push_main
    sha=$(git rev-parse HEAD)
    echo "main 푸시: $(git log --oneline -1)"
    git checkout -q "$br"
    check_pages "$sha"
    ;;
  check)
    git fetch -q origin main
    check_pages "$(git rev-parse "${1:-origin/main}")"
    ;;
  *)
    sed -n '2,6p' "$0"; exit 1 ;;
esac
