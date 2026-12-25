import { build } from "esbuild";
import { createClient } from "@libsql/client";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
mkdirSync(".wrangler", { recursive: true });
await build({
  entryPoints: ["server/api.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  loader: { ".sql": "text" },
  outfile: ".wrangler/test.mjs",
});
const { api, init } = await import("../.wrangler/test.mjs");
const db = createClient({ url: "file::memory:" });
await init(db);
const env = { SETUP_KEY: randomUUID() };
const origin = "http://127.0.0.1:8787";
let cookie = "";
async function call(action, b = {}, status = 200) {
  const res = await api(
    new Request(origin + "/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json", origin, cookie: cookie },
      body: JSON.stringify(b),
    }),
    env,
    db,
  );
  const data = await res.json();
  assert.equal(
    res.status,
    status,
    action + " " + JSON.stringify(data).slice(0, 120),
  );
  if (res.headers.has("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  return data;
}
const account = {
  username: "admin",
  password: "a".repeat(64),
  email: "fake@example.test",
  depot: "CNB",
};
await call("setup", { ...account, temporary: "1234", key: "wrong" }, 403);
await call("setup", { ...account, temporary: "1234", key: env.SETUP_KEY });
await call("login", account);
const owner = cookie;
await call("create", { ...account, username: "other", depot: "JHS" });
const data = await call("session");
await call("settings", {
  revision: 1,
  settings: { ...data.settings, policy: "B", register: true },
});
await build({
  entryPoints: ["src/model.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  outfile: ".wrangler/model.mjs",
});
const { sample } = await import("../.wrangler/model.mjs");
const project = sample();
project.demand = {
  firm: "firm-1",
  depot: "CNB",
  date: "01-01-2026",
  ref: "",
  include: true,
};
project.routes[0][7] = "x".repeat(330000);
const saved = await call("save", {
  name: "test",
  kind: "project",
  route: "04167",
  data: { p: project, mode: 1, test: "x".repeat(330000) },
});
assert.equal((await call("read", saved)).p.routes[0][7].length, 330000);
cookie = "";
await call("permit", {}, 401);
await call("list", {}, 401);
await call("register", { ...account, username: "waiting" });
await call("login", { ...account, username: "waiting" }, 403);
await call("login", { ...account, username: "other" });
assert.equal((await call("list")).length, 0);
await call(
  "save",
  { name: "forged", kind: "project", data: { p: project } },
  403,
);
await call("read", saved, 404);
await call("users", {}, 403);
await call("settings", {}, 403);
cookie = owner;
assert.equal((await call("list")).length, 1);
console.log(
  "PASS setup, registration, session, export policy, cross-depot isolation and chunk roundtrip",
);
db.close();
