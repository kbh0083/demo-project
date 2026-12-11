import Papa from "papaparse";
import type { ChatMessage } from "@/lib/schema";

const REQUIRED_COLUMNS = ["date", "user", "message"] as const;

export type ParseResult =
  | { messages: ChatMessage[]; skipped: number }
  | { error: string };

// 채팅 CSV 텍스트를 ChatMessage[]로 변환한다 (브라우저에서 실행)
export function parseChatCsv(text: string): ParseResult {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  const fields = result.meta.fields ?? [];
  const missing = REQUIRED_COLUMNS.filter((f) => !fields.includes(f));
  if (missing.length > 0) {
    return {
      error: `CSV에 필요한 컬럼이 없습니다: ${missing.join(", ")} (필요: date, user, message)`,
    };
  }

  // 닫히지 않은 따옴표는 그 뒤의 모든 줄을 한 메시지로 삼켜 버리므로 행 단위로 건너뛸 수 없다.
  if (result.errors.some((e) => e.type === "Quotes")) {
    return { error: "CSV에 닫히지 않은 따옴표(\")가 있습니다. 파일을 확인해 주세요." };
  }

  // 필드 수가 맞지 않는 행은 값이 잘리거나 밀려 있으므로 제외한다. (e.row = result.data 인덱스)
  const badRows = new Set(
    result.errors.filter((e) => e.type === "FieldMismatch" && e.row != null).map((e) => e.row),
  );

  const messages = result.data
    .filter((r, i) => !badRows.has(i) && r.message?.trim())
    .map((r) => ({ date: r.date ?? "", user: r.user ?? "", message: r.message }));
  if (messages.length === 0) {
    return { error: "메시지가 한 줄도 없습니다." };
  }
  return { messages, skipped: badRows.size };
}

// 참여자별 메시지 수, 많은 순
export function countByUser(messages: ChatMessage[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const m of messages) counts.set(m.user, (counts.get(m.user) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}
