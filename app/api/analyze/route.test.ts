import * as SDK from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Analysis } from "@/lib/schema";

// Claude API를 실제로 호출하지 않도록 SDK 클라이언트만 가짜로 바꾼다.
// 에러 클래스는 진짜를 그대로 써서 route.ts의 instanceof 분기를 검증한다.
const { parse } = vi.hoisted(() => ({ parse: vi.fn() }));

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class FakeAnthropic {
    beta = { messages: { parse } };
    static CredentialsError = actual.CredentialsError;
    static AuthenticationError = actual.AuthenticationError;
    static RateLimitError = actual.RateLimitError;
    static APIError = actual.APIError;
  }
  return { ...actual, default: FakeAnthropic };
});

const { POST } = await import("./route");

const ANALYSIS: Analysis = {
  summary: "요약",
  topics: [{ title: "모임", description: "정기 모임 날짜 논의" }],
  actionItems: [
    { task: "모임 날짜 공지", priority: "high", relatedUsers: ["서연"], evidence: "날짜 문의" },
  ],
};

const MESSAGES = [
  { date: "2026-12-01 09:02", user: "민지", message: "좋은 아침" },
  { date: "2026-12-01 09:05", user: "준호", message: "안녕하세요" },
];

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  parse.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/analyze 요청 검증", () => {
  it.each([
    ["JSON이 아닌 본문", "not json", "잘못된 요청 형식입니다."],
    ["messages 없음", {}, "메시지가 비어 있습니다."],
    ["빈 배열", { messages: [] }, "메시지가 비어 있습니다."],
    ["배열이 아님", { messages: "hi" }, "메시지가 비어 있습니다."],
  ])("%s → 400", async (_, body, error) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(parse).not.toHaveBeenCalled();
  });

  // 원소 형식이 틀린 배열은 Claude로 보내기 전에 막아야 한다.
  it.each([
    ["숫자 배열", [1, 2]],
    ["필드 누락", [{ user: "a" }]],
    ["필드 타입 오류", [{ date: "d", user: "a", message: 123 }]],
  ])("원소 형식 오류(%s) → 400, Claude 호출 없음", async (_, messages) => {
    const res = await post({ messages });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toEqual(expect.any(String));
    expect(parse).not.toHaveBeenCalled();
  });

  it("transcript가 2,000,000자를 넘으면 413", async () => {
    const res = await post({ messages: [{ date: "d", user: "u", message: "가".repeat(2_000_000) }] });
    expect(res.status).toBe(413);
    expect(parse).not.toHaveBeenCalled();
  });

  it("transcript가 2,000,000자 이하면 통과", async () => {
    parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: ANALYSIS });
    // "[d] u: " = 7자
    const res = await post({ messages: [{ date: "d", user: "u", message: "가".repeat(2_000_000 - 7) }] });
    expect(res.status).toBe(200);
  });
});

describe("POST /api/analyze Claude 호출", () => {
  it("transcript를 [date] user: message 줄로 만들어 <chat_log>로 감싼다", async () => {
    parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: ANALYSIS });
    await post({ messages: MESSAGES });

    const content: string = parse.mock.calls[0][0].messages[0].content;
    expect(content).toContain("총 2개 메시지");
    expect(content).toContain(
      "<chat_log>\n[2026-12-01 09:02] 민지: 좋은 아침\n[2026-12-01 09:05] 준호: 안녕하세요\n</chat_log>",
    );
  });

  it("성공하면 200과 { analysis }를 돌려준다", async () => {
    parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: ANALYSIS });
    const res = await post({ messages: MESSAGES });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ analysis: ANALYSIS });
  });
});

// app/api/CLAUDE.md의 에러 매핑 표와 1:1로 대응한다.
describe("POST /api/analyze 에러 매핑", () => {
  it.each([
    ["refusal", { stop_reason: "refusal", parsed_output: null }, 422],
    ["max_tokens", { stop_reason: "max_tokens", parsed_output: null }, 502],
    ["parsed_output 없음", { stop_reason: "end_turn", parsed_output: null }, 502],
  ])("응답 %s → %i", async (_, response, status) => {
    parse.mockResolvedValue(response);
    const res = await post({ messages: MESSAGES });
    expect(res.status).toBe(status);
    expect((await res.json()).error).toEqual(expect.any(String));
  });

  it.each([
    ["CredentialsError", () => new SDK.CredentialsError("no key"), 500],
    ["AuthenticationError", () => new SDK.AuthenticationError(401, {}, "bad key", new Headers()), 500],
    ["RateLimitError", () => new SDK.RateLimitError(429, {}, "slow down", new Headers()), 429],
    ["기타 APIError", () => new SDK.InternalServerError(500, {}, "boom", new Headers()), 502],
    ["연결 실패", () => new SDK.APIConnectionError({ message: "offline" }), 502],
    ["알 수 없는 예외", () => new Error("???"), 500],
  ])("%s → %i", async (_, makeError, status) => {
    parse.mockRejectedValue(makeError());
    const res = await post({ messages: MESSAGES });
    expect(res.status).toBe(status);
    expect((await res.json()).error).toEqual(expect.any(String));
  });

  it("연결 실패 시 상태 코드 대신 '연결 실패'를 표시한다", async () => {
    parse.mockRejectedValue(new SDK.APIConnectionError({ message: "offline" }));
    const res = await post({ messages: MESSAGES });
    expect(await res.json()).toEqual({ error: "Claude API 오류 (연결 실패)" });
  });
});
