# 0002. 결정적인 로직만 단위 테스트, Claude 호출은 mock

- 상태: 채택 · 날짜: 2026-12-10
- 근거: 커밋 `6323be5`(Vitest 도입), [CLAUDE.md](../../CLAUDE.md) "테스트" 절

## 결정

Vitest(node 환경)로 CSV 파싱·집계(`lib/csv.test.ts`)와 API 라우트의 요청 검증·에러 매핑(`app/api/analyze/route.test.ts`)만 테스트한다. 라우트 테스트는 `@anthropic-ai/sdk`를 `vi.mock`으로 바꾼다.

## 이유

- Claude 출력 품질은 매번 달라서 단위 테스트로 고정할 수 없다. 이것은 eval의 영역이다.
- SDK를 mock하면 API 키 없이, 비용 없이 테스트가 돈다.

## 결과

- UI 마크업·스타일, 모델명 같은 설정값은 테스트하지 않는다. 화면은 `npm run dev`로, 서버 동작은 `npm run smoke`로 확인한다.
- 에러 매핑 표([app/api/CLAUDE.md](../../app/api/CLAUDE.md))와 테스트가 1:1이므로 표를 바꾸면 테스트도 바꾼다.
