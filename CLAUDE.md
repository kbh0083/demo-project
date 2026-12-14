# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

바이브 코딩 실습용 데모. 채팅 CSV(`date,user,message`)를 업로드하면 Claude가 요약·주요 주제·방장용 액션 아이템을 생성하는 Next.js 앱(채팅방 분석기 MVP).

## 명령어

Node 24 이상 필요 (`smoke.mjs`가 `lib/csv.ts`를 type stripping으로 직접 import).

```bash
npm install
cp .env.example .env   # ANTHROPIC_API_KEY 입력 (또는 `ant auth login`)
npm run dev            # http://localhost:3000
npm run build
npm run lint           # eslint (flat config, eslint-config-next)
npm run typecheck      # next typegen(.next/types·next-env.d.ts 생성) → tsc --noEmit
npm test               # vitest (단일 파일: npx vitest run lib/csv.test.ts)
npm run check          # typecheck + lint + test + check:refs 한 번에. 코드 변경 후 검증은 이걸로 (CI도 같은 명령)
npm run check:refs     # *.md에 적힌 경로가 실제로 있는지 검사. 문서에서 파일을 옮기거나 지운 뒤에도 돌린다
npm run smoke          # 빈 포트에 next dev 기동 → GET / 200, 빈 요청 400 확인 → 서버 종료 (무료)
npm run smoke -- --live [csv]  # + 실제 Claude 호출 후 결과 출력 (기본 sample/chat.csv, API 비용 발생)
npm run secrets        # 커밋될 수 있는 파일에 .env 비밀값·sk- 키가 있는지 검사 (값은 출력 안 함)
```

dev 서버 기동·대기·종료나 실제 API 확인용 스크립트를 즉석에서 짜지 말고 `npm run smoke`를 쓴다.

## Claude 훅 (`.claude/settings.json`)

- `tdd-guard.sh` (Edit/Write): JS/TS 구현 파일(`.ts/.tsx/.js/.jsx/.mts/.cts/.mjs/.cjs`)은 같은 이름의 `*.test.*`/`*.spec.*`(또는 `__tests__/`)가 있어야 편집할 수 있다. 예외: `page.tsx`/`layout.tsx` 등 Next 프레임워크 파일, `components/`, 설정 파일, `*.d.ts`, `lib/schema.ts`(공유 계약), 루트 `scripts/`(개발 도구).
  - **`lib/`·`app/` 아래 코드는 반드시 Edit/Write 도구로 수정한다.** 훅은 Bash로 쓰는 파일(`cat >`, `sed -i`, `python` 등)을 볼 수 없으므로, Bash로 고치면 가드를 우회하게 된다.
  - 차단되면 우회하지 말고 테스트 파일을 먼저 만든다.
- `scripts/check-secrets.sh --hook` (Bash): `git commit`이 들어간 명령이면 비밀값을 검사하고, 발견하면 커밋을 차단한다.
- 두 훅 모두 `jq`로 입력을 읽는다. `jq`가 없으면 경고 없이 전부 통과한다(TDD 가드도, 커밋 전 비밀값 검사도 꺼짐).

## 테스트

Vitest(node 환경)로 **결정적인 로직만** 단위 테스트한다. 테스트 파일은 대상 옆에 `*.test.ts`로 둔다.

- `lib/csv.test.ts`: CSV 파싱·헤더 정규화·깨진 행 처리, 참여자 집계. `sample/*.csv`를 fixture로 쓴다 (`sample/sample-chat.csv`는 대문자 헤더 `Date,User,Message`).
- `app/api/analyze/route.test.ts`: 요청 검증과 에러 매핑. `@anthropic-ai/sdk`를 `vi.mock`으로 가짜로 바꾸므로 API 키 없이 돌고 비용이 들지 않는다. `app/api/CLAUDE.md`의 에러 매핑 표와 1:1로 대응하므로 표를 바꾸면 테스트도 함께 바꾼다.

일부러 테스트하지 않는 것: UI 마크업·스타일(수동 확인), Claude 출력 품질(매번 달라서 단위 테스트가 아니라 eval 영역), 모델명 같은 설정값. 서버·API 동작은 `npm run smoke`(필요하면 `--live`)로 확인하고, 화면 동작은 `npm run dev`에서 `sample/chat.csv`를 업로드해 확인한다.

## Next.js 16 주의사항

- 설치된 버전은 Next.js 16.5.1 / React 19.3이며, 학습 데이터와 API·규칙·파일 구조가 다를 수 있다. 코드를 작성하기 전에 `node_modules/next/dist/docs/`의 관련 가이드를 읽고 deprecation 안내를 따른다.
- `next.config.ts`에서 `cacheComponents`, `partialPrefetching`이 켜져 있고, Tailwind v4는 PostCSS가 아니라 turbopack 로더(`@tailwindcss/turbopack`)로 처리된다.
- `next dev`는 `AGENTS.md`에 Next.js 에이전트 규칙 블록을 자동으로 다시 써 넣는다. 그래서 `/AGENTS.md`는 `.gitignore`에 넣어 두었다. 생겨도 무시하면 된다.
- `LayoutProps<"/">` 같은 전역 타입은 Next가 생성하는 타입(`.next/types`)에서 온다.

## 아키텍처

데이터 흐름, 파일별 역할, 프론트/백 공유 계약(`lib/schema.ts`)은 `architecture.md`에 정리되어 있다.

@architecture.md
