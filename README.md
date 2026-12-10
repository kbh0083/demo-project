# demo-project

바이브 코딩 실습용 데모 프로젝트입니다.

## 시작하기

```bash
git clone https://github.com/kbh0083/demo-project.git
cd demo-project
```

## 채팅방 분석기 (MVP)

채팅 CSV를 올리면 Claude가 요약, 주요 주제, 방장용 액션 아이템을 만들어 줍니다.

```bash
npm install
cp .env.example .env         # ANTHROPIC_API_KEY 입력 (또는 `ant auth login`)
npm run dev                  # http://localhost:3000
```

CSV 형식: `date,user,message` 헤더 필요. 예시는 `sample/chat.csv`.
