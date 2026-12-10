# API 라우트 (`app/api/`)

현재 라우트는 `analyze/route.ts`(`POST /api/analyze`) 하나다.

## 요청 → Claude 호출

- 요청 본문: `{ messages: ChatMessage[] }` (`ChatMessage`는 `@/lib/schema`). 배열이 아니거나 비어 있으면 400, 원소가 `ChatMessageSchema`(date/user/message 모두 문자열)에 맞지 않아도 400을 반환한다.
- 메시지를 `[date] user: message` 줄로 합친 transcript를 `<chat_log>` 태그로 감싸 user 메시지로 보낸다.
- transcript가 `MAX_CHARS`(2,000,000자)를 넘으면 잘라내지 않고 413을 반환한다.
- 호출: `client.beta.messages.parse` + `betaZodOutputFormat(AnalysisSchema)`로 구조화 출력(`response.parsed_output`)을 받는다.
  - 모델 `claude-opus-5-5`, `max_tokens: 16000`, `output_config.effort: "medium"`
  - server-side fallback 베타: `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`
- `maxDuration = 300` (응답이 오래 걸릴 수 있음).
- `SYSTEM_PROMPT`가 summary/topics/actionItems 작성 기준과 한국어 출력을 지시한다. `AnalysisSchema`의 `.describe()` 문구도 모델에 전달되므로, 출력 필드를 바꿀 때는 스키마와 프롬프트를 함께 수정한다.

## 에러 매핑

클라이언트(`app/page.tsx`)는 응답의 `error` 필드를 그대로 사용자에게 보여 주므로, 에러 메시지는 한국어로 작성하고 `{ error: string }` 형태를 유지한다.

| 상황 | 상태 코드 |
| --- | --- |
| 잘못된 JSON / 빈 메시지 / 원소 형식 오류 | 400 |
| transcript 길이 초과 | 413 |
| `stop_reason === "refusal"` | 422 |
| `stop_reason === "max_tokens"` 또는 `parsed_output` 없음 | 502 |
| `CredentialsError` / `AuthenticationError` | 500 |
| `RateLimitError` | 429 |
| 기타 `APIError` | 502 |
| 알 수 없는 예외 | 500 |

성공 시 응답은 `{ analysis: Analysis }`다.

이 표는 `analyze/route.test.ts`의 에러 매핑 테스트와 1:1로 대응한다. 분기를 추가하거나 바꾸면 테스트도 함께 수정한다.

## 환경 변수

- `ANTHROPIC_API_KEY`: 필수 (또는 `ant auth login`). `new Anthropic()`이 인자 없이 환경에서 읽는다.
- `ANTHROPIC_BASE_URL`: 선택. SDK가 자동으로 읽는다.
