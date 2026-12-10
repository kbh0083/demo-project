import { z } from "zod";

// CSV 한 줄 = 채팅 메시지 하나 (컬럼: date, user, message)
export type ChatMessage = {
  date: string;
  user: string;
  message: string;
};

// Claude가 반환할 분석 결과 형식 (프론트/백 공유)
export const AnalysisSchema = z.object({
  summary: z.string().describe("채팅방 전체 대화 요약 (3~5문장)"),
  topics: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().describe("한 줄 설명"),
      }),
    )
    .describe("주요 대화 주제"),
  actionItems: z
    .array(
      z.object({
        task: z.string().describe("방장이 해야 할 일"),
        priority: z.enum(["high", "medium", "low"]),
        relatedUsers: z.array(z.string()).describe("관련된 참여자 이름"),
        evidence: z.string().describe("근거가 된 메시지 요약 또는 인용"),
      }),
    )
    .describe("방장을 위한 액션 아이템"),
});

export type Analysis = z.infer<typeof AnalysisSchema>;
