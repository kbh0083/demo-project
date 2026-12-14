# 0003. TDD 가드 훅, `lib/`·`app/` 코드는 Edit/Write로만 수정

- 상태: 채택 · 날짜: 2026-12-10 (예외 조정 2026-12-10)
- 근거: 커밋 `6323be5`, `4d6c53b`, `.claude/hooks/tdd-guard.sh` 주석

## 결정

Claude Code의 PreToolUse 훅이 테스트 파일이 없는 JS/TS 구현 파일의 편집을 막는다. `lib/`·`app/` 코드는 Bash가 아니라 Edit/Write 도구로만 고친다.

## 이유

- 에이전트가 테스트 없이 구현만 바꾸는 것을 막는다 (`6323be5`: "테스트 없는 소스 수정 차단").
- 훅은 Edit/Write 입력만 본다. Bash로 쓰는 파일(`cat >`, `sed -i`)은 보이지 않으므로 도구를 제한해야 가드가 의미가 있다.
- 테스트 여부는 전체 경로가 아니라 파일 이름으로 판정한다. 경로에 `test`가 들어간 `latest.ts`, `contest.ts` 등이 통과해 버렸기 때문이다 (`4d6c53b`).

## 결과

- 막히면 우회하지 말고 테스트 파일을 먼저 만든다.
- 예외: Next 프레임워크 파일, `components/`, 설정 파일, `*.d.ts`, `lib/schema.ts`([0001](0001-shared-schema.md)), 루트 `scripts/`.
- 훅은 `jq`로 입력을 읽는다. `jq`가 없으면 경고 없이 전부 통과한다.
