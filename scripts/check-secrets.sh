#!/bin/bash
# 커밋될 수 있는 파일에 비밀값(.env의 키·사내 엔드포인트, sk- 형태 토큰)이 들어 있는지 검사한다.
# 값 자체는 절대 출력하지 않고 "파일: 항목 이름"만 보여 준다.
#
#   scripts/check-secrets.sh          # 직접 실행: 발견 시 exit 1
#   scripts/check-secrets.sh --hook   # Claude PreToolUse[Bash] 훅: `git commit` 명령일 때만 검사, 발견 시 deny
#
# 검사 대상: HEAD 대비 변경된 파일(staged + unstaged) + untracked 파일(.gitignore 제외).
# `git add -A && git commit`처럼 한 명령으로 실행되면 훅 시점에는 아직 stage 전이므로 작업 트리 전체를 본다.
set -u

HOOK=0
if [ "${1:-}" = "--hook" ]; then
  HOOK=1
  CMD=$(jq -r '.tool_input.command // empty')
  case "$CMD" in
    *"git commit"*) ;;
    *) exit 0 ;;
  esac
fi

ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$ROOT" || exit 0

TMP=$(mktemp -d)
chmod 700 "$TMP"
trap 'rm -rf "$TMP"' EXIT

# 1) 검사할 비밀값 목록: 항목 이름마다 값 파일 하나 (값은 argv/stdout에 노출하지 않는다)
N=0
add_literal() { # $1=이름 $2=값
  N=$((N + 1))
  printf '%s' "$1" > "$TMP/name.$N"
  printf '%s\n' "$2" > "$TMP/lit.$N"
}
if [ -f .env ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in ''|\#*) continue ;; esac
    key=${line%%=*}
    val=${line#*=}
    val=${val%\"}; val=${val#\"}; val=${val%\'}; val=${val#\'}
    [ -z "$val" ] && continue
    case "$key" in
      *KEY*|*SECRET*|*TOKEN*|*PASSWORD*)
        [ ${#val} -ge 8 ] && add_literal ".env:$key" "$val"
        ;;
      *_URL)
        host=$(printf '%s' "$val" | sed -E 's#^[a-zA-Z]+://##; s#[/:?].*$##')
        case "$host" in ''|localhost|127.0.0.1|*anthropic.com) ;; *) add_literal ".env:$key(host)" "$host" ;; esac
        ;;
    esac
  done < .env
fi

# 2) 검사할 파일 목록
FILES="$TMP/files"
{
  git diff HEAD --name-only -z --diff-filter=d 2>/dev/null
  git ls-files --others --exclude-standard -z
} > "$FILES"

FOUND="$TMP/found"
: > "$FOUND"
while IFS= read -r -d '' f; do
  [ -f "$f" ] || continue
  i=1
  while [ $i -le $N ]; do
    if grep -qIF -f "$TMP/lit.$i" -- "$f"; then
      echo "$f: $(cat "$TMP/name.$i")" >> "$FOUND"
    fi
    i=$((i + 1))
  done
  if grep -qIE 'sk-ant-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{20,}' -- "$f"; then
    echo "$f: sk- 형태의 API 키 패턴" >> "$FOUND"
  fi
done < "$FILES"

if [ ! -s "$FOUND" ]; then
  [ $HOOK -eq 0 ] && echo "비밀값 없음 (검사 항목 ${N}개 + sk- 패턴)"
  exit 0
fi

LIST=$(sort -u "$FOUND")
if [ $HOOK -eq 1 ]; then
  jq -n --arg r "SECRET GUARD: 커밋 대상이 될 수 있는 파일에 비밀값이 있습니다. 값을 제거하거나 .gitignore에 추가한 뒤 다시 시도하세요.
$LIST" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  exit 0
fi
echo "비밀값 발견 (값은 표시하지 않음):"
echo "$LIST"
exit 1
