import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { countByUser, parseChatCsv } from "@/lib/csv";

const sample = (name: string) => readFileSync(join(__dirname, "..", "sample", name), "utf8");

// 성공 결과만 꺼낸다 (에러면 테스트 실패)
function ok(text: string) {
  const result = parseChatCsv(text);
  if ("error" in result) throw new Error(`예상치 못한 에러: ${result.error}`);
  return result;
}

describe("parseChatCsv", () => {
  it("sample/chat.csv를 파싱한다", () => {
    const { messages, skipped } = ok(sample("chat.csv"));
    expect(messages).toHaveLength(38);
    expect(skipped).toBe(0);
    expect(messages[0]).toEqual({
      date: "2026-12-01 09:02",
      user: "민지",
      message: "다들 좋은 아침이에요!",
    });
  });

  it("대문자 헤더(Date,User,Message)를 정규화한다", () => {
    const { messages } = ok(sample("sample-chat.csv"));
    expect(messages).toHaveLength(12);
    expect(messages[0].user).toBe("minji");
  });

  it("헤더의 앞뒤 공백을 무시한다", () => {
    const { messages } = ok(" date , USER ,Message\n2026-12-01,a,안녕");
    expect(messages).toEqual([{ date: "2026-12-01", user: "a", message: "안녕" }]);
  });

  it("필요한 컬럼이 없으면 누락된 컬럼 이름으로 에러를 낸다", () => {
    expect(parseChatCsv("date,name,text\n2026-12-01,a,hi")).toEqual({
      error: "CSV에 필요한 컬럼이 없습니다: user, message (필요: date, user, message)",
    });
  });

  it("메시지가 비어 있는 행은 버린다", () => {
    const { messages } = ok("date,user,message\n2026-12-01,a,hi\n2026-12-01,b,   \n2026-12-01,c,bye");
    expect(messages.map((m) => m.user)).toEqual(["a", "c"]);
  });

  it("남는 메시지가 없으면 에러를 낸다", () => {
    expect(parseChatCsv("date,user,message\n2026-12-01,a,")).toEqual({
      error: "메시지가 한 줄도 없습니다.",
    });
  });

  it("따옴표로 감싼 메시지 안의 쉼표는 그대로 유지한다", () => {
    const { messages } = ok('date,user,message\n2026-12-01,a,"네, 좋아요"');
    expect(messages[0].message).toBe("네, 좋아요");
  });

  // 형식이 깨진 행은 조용히 잘린 채 섞이면 안 된다. 제외하고 개수를 알려 준다.
  it("필드가 너무 많은 행(따옴표 없는 쉼표)은 제외하고 skipped로 센다", () => {
    const { messages, skipped } = ok(
      "date,user,message\n2026-12-01,a,hi\n2026-12-01,b,네, 좋아요\n2026-12-01,c,bye",
    );
    expect(messages.map((m) => m.user)).toEqual(["a", "c"]);
    expect(skipped).toBe(1);
  });

  it("필드가 모자란 행은 제외하고 skipped로 센다", () => {
    const { messages, skipped } = ok("date,user,message\n2026-12-01,a,hi\n2026-12-01,b\n2026-12-01,c,bye");
    expect(messages.map((m) => m.user)).toEqual(["a", "c"]);
    expect(skipped).toBe(1);
  });

  // 닫히지 않은 따옴표는 뒤의 모든 줄을 삼키므로, 한 행만 건너뛰는 것으로는 손실을 숨기게 된다.
  it("닫히지 않은 따옴표가 있으면 파일 전체를 에러로 처리한다", () => {
    const result = parseChatCsv(
      'date,user,message\n2026-12-01,a,hi\n2026-12-01,b,"끝나지 않은 인용\n2026-12-01,c,bye\n2026-12-01,d,ok',
    );
    expect(result).toEqual({ error: expect.stringContaining("닫히지 않은 따옴표") });
  });
});

describe("countByUser", () => {
  it("참여자별 메시지 수를 많은 순으로 센다", () => {
    const m = (user: string) => ({ date: "", user, message: "x" });
    expect(countByUser([m("a"), m("b"), m("b"), m("c"), m("b"), m("c")])).toEqual([
      ["b", 3],
      ["c", 2],
      ["a", 1],
    ]);
  });

  it("빈 배열이면 빈 결과를 낸다", () => {
    expect(countByUser([])).toEqual([]);
  });
});
