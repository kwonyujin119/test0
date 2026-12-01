#!/usr/bin/env python3
"""PreToolUse 가드 훅 (CLAUDE.md 규칙을 도구 단계에서 지킨다).

- git add -A / --all / .  → 막는다(deny). 바꾼 파일만 이름으로 스테이징.
- 과금 이미지 생성 → 사용자 확인(ask):
    * Bash 에서 OPENAI_IMAGE_ALLOW=1, OpenAI 이미지 API, Gemini 이미지 생성 호출
    * MCP gpt_generate_image · gemini_generate_image
- Higgsfield 커넥터(유료 생성) 도구 전부 → 사용자 확인(ask). 사용자가 요청할 때만 쓴다.
훅이 깨져도 작업을 막지 않도록 예외는 조용히 통과시킨다.
"""
import json
import re
import sys

HIGGSFIELD_IDS = ("df7e6d00-cd00-49cf-b476-ed3c2b94802d", "higgsfield")

GIT_ADD_ALL = re.compile(r"\bgit\s+(?:-C\s+\S+\s+)?add\s+(?:[^;&|]*\s)?(?:-A\b|--all\b|\.(?=\s|$|;|&|\|))")
PAID_IMAGE_BASH = re.compile(
    r"OPENAI_IMAGE_ALLOW=1"
    r"|api\.openai\.com/v1/images"
    r"|generativelanguage\.googleapis\.com\S*(?:image|imagen)"
    r"|tools/gemini-image/server\.py\s+--cli",
    re.I,
)


def out(decision, reason):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": decision,
        "permissionDecisionReason": reason,
    }}, ensure_ascii=False))
    sys.exit(0)


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return
    tool = data.get("tool_name", "") or ""
    inp = data.get("tool_input", {}) or {}

    if tool == "Bash":
        cmd = inp.get("command", "") or ""
        if GIT_ADD_ALL.search(cmd):
            out("deny", "CLAUDE.md: git add -A / --all / . 금지. 내가 바꾼 파일만 이름으로 스테이징하세요.")
        if PAID_IMAGE_BASH.search(cmd):
            out("ask", "과금 이미지 생성입니다. 사용자가 이 대화에서 허락했을 때만 승인하세요(장수 · 크기 · 품질 · 비용을 먼저 알림).")
        return

    low = tool.lower()
    if low.startswith("mcp__") and any(k in low for k in HIGGSFIELD_IDS):
        out("ask", "Higgsfield(유료) 도구입니다. 사용자가 직접 요청했을 때만 승인하세요.")
    if low.endswith("gpt_generate_image") or low.endswith("gemini_generate_image"):
        out("ask", "과금 이미지 생성입니다. 사용자가 이 대화에서 허락했을 때만 승인하세요(장수 · 크기 · 품질 · 비용을 먼저 알림).")


if __name__ == "__main__":
    main()
