# 0006. `next dev`가 만드는 `/AGENTS.md`는 커밋하지 않음

- 상태: 채택 · 날짜: 2026-12-10
- 근거: 커밋 `4d6c53b`, `.gitignore`

## 결정

루트 `AGENTS.md`를 `.gitignore`에 넣는다. 에이전트용 규칙은 `CLAUDE.md`(와 모듈별 `CLAUDE.md`)에 둔다.

## 이유

`next dev`가 실행될 때마다 Next.js 에이전트 규칙 블록을 `AGENTS.md`에 다시 써 넣는다. 지워도 다시 생긴다.

## 결과

- 그 블록의 요지("학습 데이터와 다른 Next.js다, `node_modules/next/dist/docs/`를 읽어라")는 `CLAUDE.md`의 "Next.js 16 주의사항"에도 있다.
- 블록 자체는 커밋해서 작업 트리를 깨끗하게 유지하라고 안내하지만, 이 저장소는 무시하는 쪽을 택했다. 다시 정하려면 이 기록을 고친다.
- 로컬에만 있는 파일이라 채점 도구 등이 셀 수 있다 (ai-readiness 채점에서 context 파일로 잡힘).
