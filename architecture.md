# 아키텍처

데이터 흐름은 브라우저 → 단일 API 라우트 → Claude API 한 번 호출이다.

```mermaid
flowchart LR
  csvFile[(CSV 파일)] --> page["app/page.tsx<br/>(브라우저)"]
  page -- "parseChatCsv · countByUser" --> csv[lib/csv.ts]
  page -- "POST { messages }" --> route[app/api/analyze/route.ts]
  route -- "구조화 출력 요청" --> claude((Claude API))
  route -- "{ analysis } | { error }" --> page
  page -. "import type" .-> schema[lib/schema.ts]
  route -- "AnalysisSchema · ChatMessageSchema" --> schema
  csv -. "import type" .-> schema
  smoke[scripts/smoke.mjs] -- "type stripping으로 직접 import" --> csv
```

실선은 런타임 호출·import, 점선은 타입만 쓰는 import다.

1. **`app/page.tsx`** (클라이언트 컴포넌트): CSV를 **브라우저에서** 읽어 `lib/csv.ts`로 파싱하고, 파싱된 `ChatMessage[]`를 JSON으로 `/api/analyze`에 POST한다. 참여자별 메시지 수도 클라이언트에서 계산한다(Claude를 거치지 않음).
   - **`lib/csv.ts`**: `parseChatCsv`(papaparse)는 헤더를 trim + 소문자화하고 `date/user/message` 컬럼 누락을 검사하며, 빈 메시지 행은 버린다. 필드 수가 맞지 않는 행은 제외하고 `skipped`로 개수를 돌려주며(UI에 안내 표시), 닫히지 않은 따옴표가 있으면 파일 전체를 에러로 처리한다. `countByUser`는 참여자별 메시지 수를 센다. React에 의존하지 않는 순수 함수라 단위 테스트 대상이다.
     - `scripts/smoke.mjs`가 이 파일을 Node 24 type stripping으로 직접 import한다. 그래서 타입만 지우면 실행되는 문법만 쓰고(`enum`·`namespace` 금지), `@/` 별칭은 `import type`에만 쓴다(런타임 import는 상대 경로).
2. **`app/api/analyze/route.ts`**: transcript를 만들어 Claude에 구조화 출력을 요청하고, 결과를 `{ analysis }` 또는 `{ error }`로 돌려준다. 요청 형식, 모델 설정, 에러 매핑, 환경 변수 등 API 관련 세부 사항은 **`app/api/CLAUDE.md`**에 정리되어 있다. API 라우트를 수정하기 전에 먼저 읽는다.
3. **`lib/schema.ts`**: 프론트와 백이 공유하는 단일 계약. `AnalysisSchema`(zod v4)가 Claude 출력 형식이자 UI 타입(`Analysis`)이다. 분석 결과 필드를 바꿀 때는 이 스키마, `route.ts`의 `SYSTEM_PROMPT`, `page.tsx`의 렌더링을 함께 수정해야 한다. 스키마의 `.describe()` 문구도 모델에 전달되는 지시의 일부다. `ChatMessageSchema`는 CSV 한 행의 형식이자, API 라우트가 요청 본문을 검증할 때 쓰는 스키마다.

- 경로 별칭: `@/*` → 레포 루트.
- 모든 사용자 노출 문구와 모델 출력은 한국어다.
- `.env.example`의 `DATABASE_URL` 등은 아직 사용되지 않는다. (API 키 관련 환경 변수는 `app/api/CLAUDE.md` 참고)
