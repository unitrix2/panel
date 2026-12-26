import { files, git, maps, read, root } from "./sync-context.mjs";
import { posix, resolve } from "node:path";
import { existsSync } from "node:fs";
const args = process.argv.slice(2),
  staged = args[0] === "--staged",
  since = args[0] === "--since";
if (
  args.length &&
  !(staged && args.length === 1) &&
  !(since && args.length === 2 && !args[1].startsWith("-"))
)
  throw Error("Usage: verify-context.mjs [--staged | --since BASE]");
const prefix = "AI_CONTEXT/";
const errors = new Set(),
  pages = files().filter(
    (p) =>
      p.startsWith(prefix) && p.endsWith(".md") && existsSync(resolve(root, p)),
  );
const diff = (...rest) =>
  git("diff", "--no-renames", "--name-only", "-z", ...rest, "--")
    .split("\0")
    .filter(Boolean);
const paths = new Set(
  staged
    ? diff("--cached")
    : since
      ? diff(git("rev-parse", "--verify", args[1] + "^{commit}"), "HEAD")
      : [
          ...diff("HEAD"),
          ...git("ls-files", "-z", "--others", "--exclude-standard")
            .split("\0")
            .filter(Boolean),
        ],
);
const required =
  "START_HERE QUICK_START AGENTS CLAUDE GEMINI PROJECT_CONTEXT HANDOVER CHANGELOG history/SESSION_LOG history/TEMPLATE history/DECISIONS knowledge/ARCHITECTURE knowledge/FEATURES knowledge/USER_PREFERENCES knowledge/BUSINESS_RULES knowledge/AUTHENTICATION knowledge/DATABASE knowledge/DESIGN_SYSTEM knowledge/DEPLOYMENT knowledge/DEMAND_EXPORT planning/ROADMAP planning/PENDING_TASKS planning/KNOWN_ISSUES guides/NEW_PC_SETUP guides/TESTING guides/RECOVERY references/boards/README references/ui/README generated/API_MAP generated/PROJECT_MAP".split(
    " ",
  );
const content = read;
for (const name of required)
  if (!pages.includes(prefix + name + ".md"))
    errors.add("Missing " + name + ".md");
if (staged) {
  const missing = git(
    "ls-files",
    "--others",
    "--exclude-standard",
    "--",
    "AI_CONTEXT",
  ).trim();
  if (
    missing ||
    diff().some(
      (p) =>
        p.startsWith(prefix) ||
        /^(src|server|functions)\//.test(p) ||
        p === "package.json",
    )
  )
    errors.add(
      "Context or inventory inputs differ from the index. Review staged paths in isolation.",
    );
}
for (const page of pages) {
  const text = content(page);
  if (!text.trim()) errors.add("Empty " + page);
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const link = m[1].split("#")[0];
    if (!link || /^https?:\/\//.test(link)) continue;
    const dest = posix.normalize(posix.join(posix.dirname(page), link));
    if (!pages.includes(dest))
      errors.add("Broken link in " + page + " -> " + link);
  }
}
for (const [file, expected] of Object.entries(maps())) {
  const p = prefix + "generated/" + file;
  if (!pages.includes(p) || read(p).trimEnd() !== expected.trimEnd())
    errors.add("Regenerate " + p + " with sync-context.mjs");
}
const needed = new Set();
for (const path of paths) {
  if (
    path.startsWith(prefix) ||
    !/^(src\/|server\/|functions\/|public\/|\.github\/|wrangler\.|package(-lock)?\.json|vite\.config|tsconfig|index\.html)/.test(
      path,
    )
  )
    continue;
  for (const name of ["HANDOVER", "CHANGELOG", "history/SESSION_LOG"])
    needed.add(name);
  const topic = (n) => needed.add("knowledge/" + n);
  if (/schema\.sql|cloud\/(sync|archive)|server\/api/.test(path))
    topic("DATABASE");
  if (/central|cloud\/(Account|SignIn|rights|client)|functions\//.test(path))
    topic("AUTHENTICATION");
  if (/wrangler|\.github|vite\.config|functions\//.test(path))
    topic("DEPLOYMENT");
  if (/\.css$|Workspace|Inspector|Footer|footer|Dialogs/.test(path))
    topic("DESIGN_SYSTEM");
  if (/demand|calculator|export|Export|filename|sheets|output|pdf/i.test(path))
    topic("DEMAND_EXPORT");
  if (
    /model\.ts|engine\/(layout|edit|dimensions)|Coach|Language|catalog/.test(
      path,
    )
  )
    topic("BUSINESS_RULES");
  if (/\.tsx$/.test(path)) topic("FEATURES");
  if (/package\.json|src\/(store|main|App)\./.test(path)) topic("ARCHITECTURE");
  if (/test\.mjs/.test(path)) needed.add("guides/TESTING");
}
for (const file of needed)
  if (!paths.has(prefix + file + ".md"))
    errors.add("Update " + prefix + file + ".md");
if (errors.size) {
  for (const e of errors) console.error(e);
  process.exitCode = 1;
} else
  console.log(
    "PASS " +
      pages.length +
      " context pages, local links and generated inventories. Checked " +
      paths.size +
      " changed paths. Review accuracy manually.",
  );
