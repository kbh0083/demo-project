# 0005. 반복되는 확인 작업은 즉석 스크립트 대신 npm 스크립트로

- 상태: 채택 · 날짜: 2026-12-10
- 근거: 커밋 `4d6c53b`

## 결정

검증(`npm run check`), dev 서버 기동·응답 확인·종료(`npm run smoke`), 커밋 전 비밀값 검사(`npm run secrets` + 훅)를 저장소의 스크립트로 둔다.

## 이유

지난 세션 회고에서 일회성 스크립트를 즉석에서 짜고 되돌리는 작업이 반복됐다 (`4d6c53b`: "반복된 일회성 스크립트·되돌림 작업을 도구로 만든다").

## 결과

- dev 서버나 실제 API 확인용 스크립트를 즉석에서 짜지 않는다 ([CLAUDE.md](../../CLAUDE.md)).
- `scripts/smoke.mjs`가 `lib/csv.ts`를 직접 import하므로 csv.ts는 Node type stripping 제약을 따른다 ([architecture.md](../../architecture.md)).
- 실제 Claude 호출은 `--live`를 줄 때만 한다 (비용 발생).
