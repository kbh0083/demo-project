#!/bin/bash
# TDD Guard Hook — PreToolUse[Edit|Write]
# 구현 코드를 작성하려 할 때, 해당 모듈의 테스트 파일이 먼저 존재하는지 체크.
# 테스트 없이 구현 코드를 작성하려 하면 차단.
#
# 주의: Bash로 파일을 쓰는 경우(cat >, sed -i 등)는 이 훅이 볼 수 없다.
#       그래서 CLAUDE.md에서 lib/·app/ 코드는 Edit/Write로만 수정하도록 정해 두었다.

INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')

# 파일 경로가 없으면 통과
if [ -z "$FILE_PATH" ]; then
  exit 0
fi

# 패턴 판별은 전체 경로가 아니라 파일 이름으로 한다.
# (전체 경로에 *test* 를 쓰면 latest.ts, contest.ts, ~/tests/ 아래 프로젝트 등이 전부 통과해 버린다)
NAME=$(basename "$FILE_PATH")
PROJECT_ROOT=${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null || echo ".")}

# 테스트 파일 자체를 수정하는 건 허용
case "$NAME" in
  *.test.*|*.spec.*)
    exit 0
    ;;
esac
case "$FILE_PATH" in
  */__tests__/*)
    exit 0
    ;;
esac

# 설정/타입/스타일 파일은 테스트 불필요 — 허용
case "$NAME" in
  *.json|*.css|*.scss|*.md|*.yml|*.yaml|.env*|*.config.*|tailwind*|postcss*|tsconfig*|*.d.ts)
    exit 0
    ;;
esac

# types/ 폴더는 테스트 불필요 — 허용
case "$FILE_PATH" in
  */types/*|*/types.ts)
    exit 0
    ;;
esac

# lib/schema.ts는 프론트/백 공유 계약(zod 스키마 + 타입)이라 단독 테스트 대상이 아니다.
# 동작은 route.test.ts·csv.test.ts에서 간접 검증된다 (CLAUDE.md "일부러 테스트하지 않는 것").
# 분석 필드를 바꿀 때 schema·route·page를 함께 고쳐야 하므로 여기서 막히면 안 된다.
case "$FILE_PATH" in
  */lib/schema.ts)
    exit 0
    ;;
esac

# 루트 scripts/ 는 개발용 도구(스모크 테스트, 비밀값 검사 등)라 앱 코드가 아니다 — 허용.
case "$FILE_PATH" in
  "$PROJECT_ROOT"/scripts/*)
    exit 0
    ;;
esac

# Next.js 프레임워크 파일은 허용 (layout, page, loading, error, not-found, global styles)
case "$NAME" in
  layout.tsx|layout.ts|page.tsx|page.ts|loading.tsx|error.tsx|not-found.tsx|globals.css)
    exit 0
    ;;
esac

# components/ 는 presentation 레이어(비즈니스 로직 없음) — 유닛 테스트 대상 외, 허용.
# 로직은 lib/ 에 두고 거기서 TDD를 강제한다.
case "$FILE_PATH" in
  */components/*)
    exit 0
    ;;
esac

# 소스 파일이면 테스트 파일 존재 여부 확인 (.mts/.cts/.mjs/.cjs 포함)
EXTS="ts tsx js jsx mts cts mjs cjs"
case "$NAME" in
  *.ts|*.tsx|*.js|*.jsx|*.mts|*.cts|*.mjs|*.cjs)
    DIR=$(dirname "$FILE_PATH")
    BASENAME=$(echo "$NAME" | sed -E 's/\.(ts|tsx|js|jsx|mts|cts|mjs|cjs)$//')

    # 테스트 파일 후보 경로들 (확장자는 구현과 달라도 된다: x.mts ↔ x.test.ts)
    TEST_FOUND=false

    # 같은 폴더에 .test/.spec 파일
    for EXT in $EXTS; do
      if [ -f "${DIR}/${BASENAME}.test.${EXT}" ] || [ -f "${DIR}/${BASENAME}.spec.${EXT}" ]; then
        TEST_FOUND=true
        break
      fi
    done

    # __tests__ 폴더
    if [ "$TEST_FOUND" = false ]; then
      PARENT=$(dirname "$DIR")
      for EXT in $EXTS; do
        if [ -f "${PARENT}/__tests__/${BASENAME}.test.${EXT}" ] || [ -f "${DIR}/__tests__/${BASENAME}.test.${EXT}" ]; then
          TEST_FOUND=true
          break
        fi
      done
    fi

    # src/__tests__/ 루트 테스트 폴더
    if [ "$TEST_FOUND" = false ]; then
      for EXT in $EXTS; do
        if [ -f "${PROJECT_ROOT}/src/__tests__/${BASENAME}.test.${EXT}" ]; then
          TEST_FOUND=true
          break
        fi
      done
    fi

    if [ "$TEST_FOUND" = false ]; then
      cat << EOF
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "TDD GUARD: '${BASENAME}'에 대한 테스트 파일이 존재하지 않습니다. 구현 코드를 작성하기 전에 테스트를 먼저 작성하세요. (테스트 파일 예: ${BASENAME}.test.ts)"
  }
}
EOF
    fi
    ;;
esac

exit 0
