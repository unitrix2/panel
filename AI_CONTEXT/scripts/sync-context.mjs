// Node 22. Read source as text only. No network or package install required.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const git = (...args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  }).trimEnd();
export const read = (p) =>
  readFileSync(resolve(root, p), "utf8").replaceAll("\r\n", "\n");
export const files = () =>
  git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    .split("\0")
    .filter(Boolean);
const code = (s) => "\x60" + s + "\x60";
const title =
  "# Generated inventory\n\nRegenerate with " +
  code("node AI_CONTEXT/scripts/sync-context.mjs") +
  ". Do not edit by hand. Only reviewed source paths and identifiers belong here.\n";
export function maps() {
  const list = files().filter(
    (p) =>
      existsSync(resolve(root, p)) &&
      /^(src|functions|server)\/[\w./\[\]-]+\.(tsx?|m?js|css|sql|html|json)$/.test(
        p,
      ),
  );
  const pkg = JSON.parse(read("package.json"));
  const backend = read("server/api.ts");
  const endpoints = new Map();
  for (const m of backend.matchAll(
    /\bpath\s*===\s*["']([\w-]+)["']|(\[[\s\w"',-]+\])\.includes\(path\)/g,
  )) {
    const names = m[1]
      ? [m[1]]
      : [...m[2].matchAll(/["']([\w-]+)["']/g)].map((x) => x[1]);
    for (const name of names)
      if (!endpoints.has(name))
        endpoints.set(name, backend.slice(0, m.index).split("\n").length);
  }
  const tables = [
    ...read("server/schema.sql").matchAll(
      /CREATE TABLE IF NOT EXISTS\s+(rs_\w+)/gi,
    ),
  ].map((m) => m[1]);
  const patterns = [
    ...read("src/features/PanelFooter.tsx").matchAll(
      /^\s*\["([\w-]+)",\s*"([\w -]+)",/gm,
    ),
  ].map((m) => m[2] + " (" + code(m[1]) + ")");
  if (
    !patterns.length ||
    !tables.includes("rs_heads") ||
    !endpoints.has("save") ||
    !endpoints.has("sso")
  )
    throw Error("Inventory parser needs review after source changes.");
  const sections = [];
  const section = (name, items) =>
    sections.push(
      "## " + name + "\n\n" + items.map((x) => "- " + x).join("\n"),
    );
  section("Source files", list.sort().map(code));
  section("Panel designs", patterns);
  for (const k of ["dependencies", "devDependencies"])
    section(
      k,
      Object.keys(pkg[k])
        .sort()
        .map((n) => code(n) + " " + code(pkg[k][n])),
    );
  section(
    "Documented application milestones",
    [
      ...read("AI_CONTEXT/CHANGELOG.md").matchAll(
        /^\| ([a-f0-9]{7,40})(?=,| )/gm,
      ),
    ]
      .slice(0, 8)
      .map((m) => m[1])
      .map(
        (h) =>
          "[" + h + "](https://github.com/unitrix2/panel/commit/" + h + ")",
      ),
  );
  const api = [...endpoints]
    .sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(
      ([name, n]) =>
        "- " + code("POST /api/" + name) + " · server/api.ts line " + n,
    )
    .join("\n");
  return {
    "PROJECT_MAP.md": title + "\n" + sections.join("\n\n") + "\n",
    "API_MAP.md":
      title +
      "\n## Worker routes\n\nStatic scan of path comparisons in server/api.ts. Line numbers indicate first mention. Check handler permissions in source.\n\n" +
      api +
      "\n\n## Tables\n\n" +
      tables.map((t) => "- " + code(t)).join("\n") +
      "\n",
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const dir = resolve(root, "AI_CONTEXT/generated");
  mkdirSync(dir, { recursive: true });
  console.log(
    "Recent application commits to review before updating CHANGELOG.md",
  );
  console.log(
    git(
      "log",
      "-8",
      "--format=%h",
      "--",
      "src",
      "server",
      "functions",
      "package.json",
      "wrangler.jsonc",
      "wrangler.worker.jsonc",
    ),
  );
  for (const [file, text] of Object.entries(maps())) {
    writeFileSync(resolve(dir, file), text, "utf8");
    console.log("Updated AI_CONTEXT/generated/" + file);
  }
}
