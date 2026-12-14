// context 문서(git이 추적하는 *.md)에 적힌 경로가 실제로 있는지 검사한다.
//   npm run check:refs   (npm run check에 포함)
//
// 검사 대상: 마크다운 상대 링크 [..](경로), 백틱 안의 `폴더/파일.확장자` 또는 `폴더/` 토큰.
// 코드 블록, URL·라우트(/로 시작), 글롭(*), 별칭·패키지(@로 시작), 공백이 든 명령,
// `date/user/message`·`.ts/.tsx` 같은 낱말 목록은 보지 않는다.
// 문서가 있는 폴더부터 루트까지 올라가며 찾는다. 없어도 .gitignore 대상(.next/ 같은 생성물)이면 통과.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const root = git("rev-parse", "--show-toplevel").trim();

// 커밋 전 새 문서도 보도록 untracked(무시되지 않은 것)까지 포함한다.
// .claude/skills/는 외부에서 가져온 스킬이라 예시 경로(acme-web 등)가 일부러 들어 있다.
const docs = git("-C", root, "ls-files", "--cached", "--others", "--exclude-standard", "*.md")
  .split("\n")
  .filter((f) => f && !f.startsWith(".claude/skills/"));

const LINK = /\]\(([^)\s]+)\)/g;
const CODE = /`([^`\s]+)`/g;
// `폴더/…/파일.확장자` 또는 두 단계 이상의 `폴더/폴더/`. `components/` 같은 한 단계 폴더 이름은 패턴으로 보고 뺀다.
const PATH_LIKE = /^[\w.-]+((\/[\w.-]+)+\/|(\/[\w.-]+)*\/[\w.-]*\.\w+)$/;
const ALL_DOTTED = /^(\.\w+\/?)+$/;

function exists(doc, ref) {
  for (let dir = dirname(doc); ; dir = dirname(dir)) {
    if (existsSync(join(root, dir, ref))) return true;
    if (dir === ".") return false;
  }
}

function ignored(doc, ref) {
  try {
    execFileSync("git", ["-C", root, "check-ignore", "-q", join(dirname(doc), ref)], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const broken = [];
for (const doc of docs) {
  const text = readFileSync(join(root, doc), "utf8").replace(/```[\s\S]*?```/g, "");
  const refs = new Set();
  for (const [, target] of text.matchAll(LINK)) {
    if (!/^([a-z]+:|#)/i.test(target)) refs.add(target.split("#")[0]);
  }
  for (const [, token] of text.matchAll(CODE)) {
    if (PATH_LIKE.test(token) && !ALL_DOTTED.test(token)) refs.add(token);
  }
  for (const ref of refs) {
    if (ref && !exists(doc, ref) && !ignored(doc, ref)) broken.push(`${doc}: ${ref}`);
  }
}

if (broken.length > 0) {
  console.error(`context 문서에 없는 경로 ${broken.length}개:`);
  for (const b of broken) console.error(`  ${b}`);
  process.exit(1);
}
console.log(`context 문서 ${docs.length}개의 경로 확인 완료`);
