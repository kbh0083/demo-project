# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

바이브 코딩 실습용 데모. 채팅 CSV(`date,user,message`)를 업로드하면 Claude가 요약·주요 주제·방장용 액션 아이템을 생성하는 Next.js 앱(채팅방 분석기 MVP).

## 명령어

```bash
npm install
cp .env.example .env   # ANTHROPIC_API_KEY 입력 (또는 `ant auth login`)
npm run dev            # http://localhost:3000
npm run build
npm run lint           # eslint (flat config, eslint-config-next)
npx tsc --noEmit       # 타입 체크 (별도 스크립트 없음)
npm test               # vitest (단일 파일: npx vitest run lib/csv.test.ts)
```

## 테스트

Vitest(node 환경)로 **결정적인 로직만** 단위 테스트한다. 테스트 파일은 대상 옆에 `*.test.ts`로 둔다.

- `lib/csv.test.ts`: CSV 파싱·헤더 정규화·깨진 행 처리, 참여자 집계. `sample/*.csv`를 fixture로 쓴다 (`sample/sample-chat.csv`는 대문자 헤더 `Date,User,Message`).
- `app/api/analyze/route.test.ts`: 요청 검증과 에러 매핑. `@anthropic-ai/sdk`를 `vi.mock`으로 가짜로 바꾸므로 API 키 없이 돌고 비용이 들지 않는다. `app/api/CLAUDE.md`의 에러 매핑 표와 1:1로 대응하므로 표를 바꾸면 테스트도 함께 바꾼다.

일부러 테스트하지 않는 것: UI 마크업·스타일(수동 확인), Claude 출력 품질(매번 달라서 단위 테스트가 아니라 eval 영역), 모델명 같은 설정값. 화면 동작은 `npm run dev`에서 `sample/chat.csv`를 업로드해 확인한다.

## Next.js 16 주의사항

- 설치된 버전은 Next.js 16.5.1 / React 19.3이며, 학습 데이터와 API·규칙·파일 구조가 다를 수 있다. 코드를 작성하기 전에 `node_modules/next/dist/docs/`의 관련 가이드를 읽고 deprecation 안내를 따른다.
- `next.config.ts`에서 `cacheComponents`, `partialPrefetching`이 켜져 있고, Tailwind v4는 PostCSS가 아니라 turbopack 로더(`@tailwindcss/turbopack`)로 처리된다.
- `next dev`는 `AGENTS.md`에 Next.js 에이전트 규칙 블록을 자동으로 다시 써 넣는다. 이 블록을 diff에서 지워도 다시 생긴다.
- `LayoutProps<"/">` 같은 전역 타입은 Next가 생성하는 타입(`.next/types`)에서 온다.

## 아키텍처

데이터 흐름, 파일별 역할, 프론트/백 공유 계약(`lib/schema.ts`)은 `architecture.md`에 정리되어 있다.

@architecture.md
