# `lib/` — 순수 로직과 공유 계약

## 역할 (Purpose)

- `csv.ts`: CSV 파싱(`parseChatCsv`)과 참여자 집계(`countByUser`). 브라우저와 `scripts/smoke.mjs` 양쪽에서 실행된다.
- `schema.ts`: 프론트·백 공유 계약. 상세 규칙은 [architecture.md](../architecture.md)의 3번 항목.

## 흔한 수정 (How to)

CSV 파싱 규칙을 바꿀 때:

1. `lib/csv.test.ts`에 실패하는 테스트를 먼저 추가한다 (fixture는 `sample/*.csv`).
2. `lib/csv.ts`를 고친다.
3. 검증:

```bash
npx vitest run lib/csv.test.ts
npm run smoke   # smoke.mjs가 csv.ts를 직접 import하므로 type stripping 호환성도 함께 확인된다
```

스키마 필드를 바꿀 때는 [app/CLAUDE.md](../app/CLAUDE.md)의 순서를 따른다.

## 주의 (Gotcha)

- `csv.ts`는 Node type stripping으로도 실행된다. `enum`·`namespace` 금지, 런타임 import는 상대 경로 (자세한 이유: [architecture.md](../architecture.md)).
- React·Next를 import하지 않는다. 순수 함수여야 node 환경 Vitest와 smoke에서 돈다.
- 에러 문자열(`{ error }`)은 `page.tsx`가 그대로 보여 주므로 한국어로 쓴다.
- `schema.ts`는 TDD 가드 예외라 테스트 없이 편집된다. 동작은 `route.test.ts`·`csv.test.ts`에서 간접 검증된다.

## 의존 (Depends on)

- `csv.ts` → `schema.ts`(타입만), `papaparse`
- 사용처: `app/page.tsx`(csv·schema), `app/api/analyze/route.ts`(schema), `scripts/smoke.mjs`(csv)
