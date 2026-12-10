// E2E 스모크 테스트: next dev를 빈 포트에 띄우고 → 페이지/API를 호출하고 → 서버를 정리한다.
//
//   npm run smoke                                   # 무료 검사만 (GET / → 200, 빈 요청 → 400)
//   npm run smoke -- --live                         # + sample/chat.csv로 실제 Claude 호출 (API 비용 발생)
//   npm run smoke -- --live sample/sample-chat.csv  # + 지정한 CSV로 실제 호출
//
// CSV 파싱은 앱과 같은 lib/csv.ts를 그대로 쓴다 (Node 24 type stripping).
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { parseChatCsv } from "../lib/csv.ts";

const args = process.argv.slice(2);
const liveIdx = args.indexOf("--live");
const live = liveIdx !== -1;
const csvPath = live && args[liveIdx + 1] && !args[liveIdx + 1].startsWith("--") ? args[liveIdx + 1] : "sample/chat.csv";

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

const port = await freePort();
const base = `http://localhost:${port}`;
let log = "";
const server = spawn("node_modules/.bin/next", ["dev", "--port", String(port)], {
  detached: true, // 프로세스 그룹째로 종료하기 위해
  stdio: ["ignore", "pipe", "pipe"],
});
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));

// 프로세스 그룹에 SIGTERM → 종료될 때까지 대기, 5초 넘으면 SIGKILL. 스크립트가 끝나면 서버도 확실히 내려가 있게 한다.
async function stop() {
  const kill = (sig) => {
    try {
      process.kill(-server.pid, sig);
    } catch {}
  };
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = new Promise((r) => server.once("exit", r));
  kill("SIGTERM");
  const timedOut = await Promise.race([exited.then(() => false), new Promise((r) => setTimeout(() => r(true), 5000))]);
  if (timedOut) {
    kill("SIGKILL");
    await exited;
  }
}
process.on("SIGINT", async () => {
  await stop();
  process.exit(130);
});

let failed = false;
function check(name, ok, detail = "") {
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed = true;
}

async function waitReady(timeoutMs = 60_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (server.exitCode !== null) throw new Error(`next dev가 종료됨 (code ${server.exitCode})`);
    try {
      await fetch(base, { signal: AbortSignal.timeout(2000) });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`${timeoutMs / 1000}초 안에 서버가 응답하지 않음`);
}

async function postAnalyze(body) {
  const res = await fetch(`${base}/api/analyze`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

try {
  console.log(`next dev 시작: ${base}`);
  await waitReady();

  const page = await fetch(base);
  check("GET /", page.status === 200, `HTTP ${page.status}`);

  const empty = await postAnalyze({ messages: [] });
  check("POST /api/analyze 빈 messages → 400", empty.status === 400 && typeof empty.json?.error === "string", `HTTP ${empty.status}`);

  if (live) {
    const parsed = parseChatCsv(readFileSync(csvPath, "utf8"));
    if ("error" in parsed) {
      check(`CSV 파싱 ${csvPath}`, false, parsed.error);
    } else {
      console.log(`CSV ${csvPath}: 메시지 ${parsed.messages.length}개, 제외된 행 ${parsed.skipped}개 → 실제 Claude 호출 중...`);
      const t0 = Date.now();
      const { status, json } = await postAnalyze({ messages: parsed.messages });
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      const a = json?.analysis;
      check("POST /api/analyze (live)", status === 200 && !!a, `HTTP ${status}, ${sec}s${json?.error ? `, error: ${json.error}` : ""}`);
      if (a) {
        console.log(`\n[요약]\n${a.summary}\n\n[주제 ${a.topics.length}개]`);
        for (const t of a.topics) console.log(`- ${t.title}: ${t.description}`);
        console.log(`\n[액션 아이템 ${a.actionItems.length}개]`);
        for (const x of a.actionItems) console.log(`- [${x.priority}] ${x.task}${x.relatedUsers.length ? ` (${x.relatedUsers.join(", ")})` : ""}`);
      }
    }
  }
} catch (e) {
  check("실행 중 오류", false, e.message);
} finally {
  await stop();
}

if (failed) {
  console.log("\n--- next dev 로그 (마지막 40줄) ---\n" + log.trim().split("\n").slice(-40).join("\n"));
  process.exit(1);
}
console.log("\n스모크 테스트 통과");
