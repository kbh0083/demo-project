# 결정 기록 (ADR)

코드만 봐서는 알 수 없는 "왜 이렇게 했나"를 남긴다. 각 기록의 이유는 적어 둔 근거(커밋, 코드 주석, 문서)에서 확인한 것만 쓴다.

| # | 결정 | 날짜 |
|---|---|---|
| [0001](0001-shared-schema.md) | 분석 결과 형식을 `lib/schema.ts` 하나로 공유 | 2026-12-10 |
| [0002](0002-unit-test-scope.md) | 결정적인 로직만 단위 테스트, Claude 호출은 mock | 2026-12-10 |
| [0003](0003-tdd-guard-hook.md) | TDD 가드 훅, `lib/`·`app/` 코드는 Edit/Write로만 수정 | 2026-12-10 |
| [0004](0004-csv-error-handling.md) | 깨진 CSV: 따옴표 오류는 파일 전체 에러, 필드 수 불일치는 행 제외 | 2026-12-10 |
| [0005](0005-npm-scripts-for-checks.md) | 반복되는 확인 작업은 즉석 스크립트 대신 npm 스크립트로 | 2026-12-10 |
| [0006](0006-agents-md-gitignored.md) | `next dev`가 만드는 `/AGENTS.md`는 커밋하지 않음 | 2026-12-10 |

## 이유가 기록되지 않은 결정 (확인 필요)

아래는 무엇을 하는지는 문서에 있지만 왜인지는 남아 있지 않다. 이유를 아는 사람이 ADR로 옮긴다.

- CSV를 서버가 아니라 브라우저에서 파싱한다 ([architecture.md](../../architecture.md) 1번).
- transcript가 `MAX_CHARS`를 넘으면 잘라내지 않고 413을 돌려준다 ([app/api/CLAUDE.md](../../app/api/CLAUDE.md)).
- 모델 `claude-opus-5-5`, `effort: "medium"`, server-side fallback 베타를 쓴다 ([app/api/CLAUDE.md](../../app/api/CLAUDE.md)).

## 새 기록 쓰기

`NNNN-짧은-이름.md`로 만들고 위 표에 한 줄 추가한다. 형식은 기존 파일을 따른다: 상태·날짜·근거, 결정, 이유, 결과.
