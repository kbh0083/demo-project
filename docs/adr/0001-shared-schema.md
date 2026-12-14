# 0001. 분석 결과 형식을 `lib/schema.ts` 하나로 공유

- 상태: 채택 · 날짜: 2026-12-10
- 근거: 커밋 `226bfd6`("lib/schema.ts: shared result schema"), `app/api/analyze/route.ts`, `app/page.tsx`

## 결정

zod 스키마 `AnalysisSchema` 하나를 Claude 구조화 출력 형식(`betaZodOutputFormat(AnalysisSchema)`)과 UI 타입(`Analysis`)으로 함께 쓴다. 요청 본문 검증도 같은 파일의 `ChatMessageSchema`로 한다.

## 이유

(커밋에 이유가 적혀 있지 않아 코드 구조에서 읽은 것이다.) 모델이 돌려주는 형식과 화면이 기대하는 형식이 한 정의에서 나오므로 둘이 어긋날 수 없다. 필드 이름을 바꾸거나 지우면 `page.tsx`에서 타입 에러가 난다. 단, 새 필드를 렌더링하지 않은 것은 잡히지 않는다.

## 결과

- 필드를 바꿀 때 스키마·`SYSTEM_PROMPT`·`page.tsx`를 함께 고쳐야 한다 (순서: [app/CLAUDE.md](../../app/CLAUDE.md)).
- `.describe()` 문구가 모델 지시가 되므로, 스키마 수정은 프롬프트 수정이기도 하다.
- 스키마는 단독 테스트 대상이 아니다. TDD 가드에서 예외로 두고 `route.test.ts`·`csv.test.ts`로 간접 검증한다 (`.claude/hooks/tdd-guard.sh` 주석).
