# `app/` — 화면과 API 라우트

## 역할 (Purpose)

- `page.tsx`: 클라이언트 컴포넌트. CSV 업로드 → `lib/csv.ts`로 파싱 → `/api/analyze` 호출 → 결과 카드 렌더링.
- `layout.tsx`: `lang="ko"`, 페이지 메타데이터, 폰트.
- `api/`: 서버 라우트. 요청 형식·모델 설정·에러 매핑은 [api/CLAUDE.md](api/CLAUDE.md).

## 흔한 수정 (How to)

분석 결과 필드를 추가하거나 바꿀 때 (순서대로):

1. `lib/schema.ts`의 `AnalysisSchema` (`.describe()` 문구도 모델 지시다)
2. `app/api/analyze/route.ts`의 `SYSTEM_PROMPT`
3. `app/page.tsx`의 카드 렌더링
4. 검증:

```bash
npm run check   # 이름을 바꾸거나 지운 필드는 타입 에러로 잡힌다 (새 필드의 렌더링 누락은 못 잡음)
npm run dev     # sample/chat.csv 업로드해 새 필드가 화면에 나오는지 확인 (UI는 단위 테스트 없음)
```

## 주의 (Gotcha)

- `page.tsx`는 `"use client"`다. `@anthropic-ai/sdk`나 API 키를 쓰는 코드는 `api/` 아래에만 둔다.
- `PRIORITY_STYLE`의 키는 `AnalysisSchema`의 `priority` enum과 맞아야 한다. 타입이 `Record<string, string>`이라 값을 추가해도 타입 에러가 나지 않고 스타일만 빠진다.
- API의 `error` 문자열은 그대로 화면에 나온다. 그래서 라우트의 에러 메시지는 한국어로 쓴다.
- `page.tsx`·`layout.tsx`는 TDD 가드 예외지만 `api/analyze/route.ts`는 `route.test.ts`가 있어야 편집할 수 있다.

## 의존 (Depends on)

- `lib/csv.ts`: `parseChatCsv`, `countByUser` (page.tsx)
- `lib/schema.ts`: `Analysis`·`ChatMessage` 타입(page.tsx), `AnalysisSchema`·`ChatMessageSchema`(route.ts)
- 전체 흐름: [architecture.md](../architecture.md) · lib 규칙: [lib/CLAUDE.md](../lib/CLAUDE.md)
