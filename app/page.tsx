"use client";

import { useMemo, useState } from "react";
import Papa from "papaparse";
import type { Analysis, ChatMessage } from "@/lib/schema";

const PRIORITY_STYLE: Record<string, string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-zinc-100 text-zinc-600",
};

export default function Home() {
  const [fileName, setFileName] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 참여자별 메시지 수 (브라우저에서 계산)
  const userCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of messages) counts.set(m.user, (counts.get(m.user) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [messages]);

  function handleFile(file: File) {
    setFileName(file.name);
    setAnalysis(null);
    setError("");
    setMessages([]);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (result) => {
        const fields = result.meta.fields ?? [];
        const missing = ["date", "user", "message"].filter((f) => !fields.includes(f));
        if (missing.length > 0) {
          setError(`CSV에 필요한 컬럼이 없습니다: ${missing.join(", ")} (필요: date, user, message)`);
          return;
        }
        const rows = result.data
          .filter((r) => r.message?.trim())
          .map((r) => ({ date: r.date ?? "", user: r.user ?? "", message: r.message }));
        if (rows.length === 0) {
          setError("메시지가 한 줄도 없습니다.");
          return;
        }
        setMessages(rows);
      },
      error: (err) => setError(`CSV 파싱 실패: ${err.message}`),
    });
  }

  async function analyze() {
    setLoading(true);
    setError("");
    setAnalysis(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "분석 실패");
      setAnalysis(data.analysis);
    } catch (e) {
      setError(e instanceof Error ? e.message : "분석 실패");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">채팅방 분석기</h1>
        <p className="text-sm text-zinc-500 mt-1">
          채팅 CSV(<code>date,user,message</code>)를 올리면 요약과 방장용 액션 아이템을 만들어 드립니다.
        </p>
      </header>

      <section className="rounded-xl border border-zinc-200 p-5 space-y-4">
        <label className="block">
          <span className="sr-only">CSV 파일 선택</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-4 file:py-2 file:text-white hover:file:bg-zinc-700"
          />
        </label>

        {messages.length > 0 && (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-zinc-600">
              <b>{fileName}</b> · 메시지 {messages.length}개 · 참여자 {userCounts.length}명
            </p>
            <button
              onClick={analyze}
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {loading ? "분석 중… (최대 1~2분)" : "분석하기"}
            </button>
          </div>
        )}

        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </section>

      {analysis && (
        <>
          <Card title="요약">
            <p className="leading-7 whitespace-pre-line">{analysis.summary}</p>
          </Card>

          <Card title={`액션 아이템 (${analysis.actionItems.length})`}>
            <ul className="space-y-3">
              {analysis.actionItems.map((item, i) => (
                <li key={i} className="rounded-lg border border-zinc-200 p-3">
                  <div className="flex items-start gap-2">
                    <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${PRIORITY_STYLE[item.priority]}`}>
                      {item.priority}
                    </span>
                    <p className="font-medium">{item.task}</p>
                  </div>
                  {item.relatedUsers.length > 0 && (
                    <p className="mt-1 text-xs text-zinc-500">관련: {item.relatedUsers.join(", ")}</p>
                  )}
                  <p className="mt-1 text-sm text-zinc-600">근거: {item.evidence}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="주요 주제">
            <ul className="space-y-2">
              {analysis.topics.map((t, i) => (
                <li key={i}>
                  <b>{t.title}</b> — <span className="text-zinc-600">{t.description}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="참여자별 메시지 수">
            <ul className="grid grid-cols-2 gap-1 text-sm">
              {userCounts.map(([user, count]) => (
                <li key={user} className="flex justify-between border-b border-zinc-100 py-1">
                  <span>{user}</span>
                  <span className="text-zinc-500">{count}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </main>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-200 p-5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
