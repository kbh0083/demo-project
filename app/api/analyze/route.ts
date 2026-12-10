import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { AnalysisSchema, ChatMessageSchema, type ChatMessage } from "@/lib/schema";

// Claude 응답에 시간이 걸릴 수 있으므로 넉넉하게
export const maxDuration = 300;

// MVP용 단순 상한 (약 2MB 텍스트). 넘으면 잘라내지 않고 에러를 돌려준다.
const MAX_CHARS = 2_000_000;

const SYSTEM_PROMPT = `당신은 온라인 커뮤니티 채팅방의 방장을 돕는 어시스턴트입니다.
채팅 로그를 읽고 다음을 작성하세요.
- summary: 이 기간 동안 채팅방에서 무슨 일이 있었는지 3~5문장으로 요약
- topics: 주요 대화 주제와 한 줄 설명
- actionItems: 방장이 직접 처리해야 할 일. 답변되지 않은 질문, 멤버의 요청이나 건의, 문제/버그 제보, 갈등이나 규칙 위반, 결정이 필요한 사항을 중심으로 뽑으세요. 이미 해결된 건은 제외하세요.
  priority는 긴급하거나 여러 명에게 영향이 크면 high, 보통이면 medium, 여유가 있으면 low.
모든 내용은 한국어로 작성하세요.`;

const client = new Anthropic();

export async function POST(request: Request) {
  let messages: ChatMessage[];
  try {
    const body = await request.json();
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      return Response.json({ error: "메시지가 비어 있습니다." }, { status: 400 });
    }
    const parsed = z.array(ChatMessageSchema).safeParse(body.messages);
    if (!parsed.success) {
      return Response.json(
        { error: "메시지 형식이 올바르지 않습니다. 각 메시지에 date, user, message가 문자열로 있어야 합니다." },
        { status: 400 },
      );
    }
    messages = parsed.data;
  } catch {
    return Response.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
  }

  const transcript = messages
    .map((m) => `[${m.date}] ${m.user}: ${m.message}`)
    .join("\n");

  if (transcript.length > MAX_CHARS) {
    return Response.json(
      { error: "채팅 로그가 너무 깁니다. 기간을 나눠서 업로드해 주세요." },
      { status: 413 },
    );
  }

  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "medium",
        format: betaZodOutputFormat(AnalysisSchema),
      },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `다음은 채팅방 로그입니다 (총 ${messages.length}개 메시지).\n\n<chat_log>\n${transcript}\n</chat_log>`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      return Response.json(
        { error: "이 채팅 로그는 분석할 수 없습니다 (모델이 요청을 거절했습니다)." },
        { status: 422 },
      );
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      return Response.json(
        { error: "분석 결과를 만들지 못했습니다. 다시 시도해 주세요." },
        { status: 502 },
      );
    }

    return Response.json({ analysis: response.parsed_output });
  } catch (err) {
    if (err instanceof Anthropic.CredentialsError || err instanceof Anthropic.AuthenticationError) {
      return Response.json(
        { error: "Claude API 인증 실패: ANTHROPIC_API_KEY 또는 ant auth login을 확인하세요." },
        { status: 500 },
      );
    }
    if (err instanceof Anthropic.RateLimitError) {
      return Response.json(
        { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
        { status: 429 },
      );
    }
    if (err instanceof Anthropic.APIError) {
      console.error("Claude API error:", err.status, err.message);
      return Response.json(
        { error: `Claude API 오류 (${err.status ?? "연결 실패"})` },
        { status: 502 },
      );
    }
    console.error(err);
    return Response.json({ error: "알 수 없는 서버 오류" }, { status: 500 });
  }
}
