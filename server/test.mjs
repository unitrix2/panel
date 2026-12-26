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
const env = {
  SSO_OWNER_IDS: "OWNER1,OWNER2",
  SETUP_KEY: randomUUID(),
  PDF_KEY: randomUUID().replaceAll("-", "").repeat(2),
  PDF_INITIAL: randomUUID(),
};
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
const item = {
  name: "Diamond test",
  style: { decoration: "diamond", footerOptions: { diamond: { dw: 120 } } },
};
await call("footerPreset", { item });
assert.deepEqual((await call("session")).footers, [item]);

const { pbkdf2Sync } = await import("node:crypto");
const localPass = randomUUID();
const unique = {
  username: "unique",
  email: "unique@example.test",
  depot: "CNB",
  password: pbkdf2Sync(
    localPass,
    "RailStudio:v1:unique",
    600000,
    32,
    "sha256",
  ).toString("hex"),
};
await call("create", unique);
await call("login", {
  username: unique.email.toUpperCase(),
  password: localPass,
});
assert.equal((await call("session")).me.username, "unique");
await call("login", { username: unique.email, password: "wrong" }, 401);
assert.deepEqual((await call("session")).footers, []);
const entries = [{ kind: "station", english: "TEST", hindi: "टेस्ट" }];
await call("dictionary", { action: "publish", entries }, 403);
const [pending] = await call("dictionary", { action: "learn", entries });
assert.equal(pending.pending, 1);
cookie = owner;
assert.ok(
  (
    await call("dictionary", {
      action: "approve",
      entries,
      scope: pending.scope,
      updated: pending.updated,
    })
  ).some((e) => e.scope === "global"),
);
await call("footerPreset", { item, remove: true });
assert.deepEqual((await call("session")).footers, []);
console.log("PASS cloud footer save, isolation and removal");
await call("google", { credential: "bad" }, 403);
console.log("PASS email login, incorrect password and disabled Google");

const { jsPDF } = await import("jspdf");
const doc = new jsPDF();
doc.text("RailStudio", 10, 10);
const bytes = doc.output("arraybuffer");
async function lock() {
  const res = await api(
    new Request(origin + "/api/protect?kind=pdf", {
      method: "POST",
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.byteLength),
        origin,
        cookie,
      },
      body: bytes,
    }),
    env,
    db,
  );
  assert.equal(res.status, 200);
  const pdf = Buffer.from(await res.arrayBuffer());
  assert.ok(pdf.includes(Buffer.from("/Encrypt")));
  return pdf;
}
await lock();
const secret = randomUUID();
await call("pdfPassword", { password: secret });
assert.ok(!JSON.stringify(await call("session")).includes(secret));
assert.notEqual(
  (await db.execute("SELECT secret FROM rs_pdf")).rows[0].secret,
  secret,
);
await lock();
console.log("PASS protected PDF and permission password rotation");

await call("create", { ...account, username: "other", depot: "JHS" });
const data = await call("session");
await call("settings", {
  revision: 1,
  settings: {
    ...data.settings,
    policy: "B",
    register: true,
    letter: {
      logo: "",
      signature: "data:image/png;base64,AAAA",
      logoSize: 20,
      signSize: 32,
      align: "center",
      enclosure: true,
    },
  },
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
project.bg[0].images = [
  {
    src: "data:image/png;base64," + "a".repeat(182000),
    name: "mock",
    x: 50,
    y: 50,
    zoom: 1,
    weight: 1,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    opacity: 100,
  },
];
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

const saveBody = {
  name: "test",
  kind: "project",
  route: "04167",
  data: { p: project, mode: 1 },
  project: saved.id,
  rev: 1,
};
await call("save", saveBody);
await call("save", saveBody, 409);
assert.equal((await call("projects")).length, 1);
assert.equal((await call("versions", saved)).length, 2);
assert.equal(
  (await call("open", saved)).data.p.bg[0].images[0].src,
  project.bg[0].images[0].src,
);
assert.equal(
  (
    await db.execute(
      "SELECT count(*) AS n FROM rs_parts WHERE record_id LIKE 'asset:%'",
    )
  ).rows[0].n,
  2,
);
await call("create", { ...account, username: "junior" });
const identities = await call("users");
const junior = identities.find((u) => u.username === "junior");
await call("change", { ...junior, status: "active" });
await call("login", { ...account, username: "junior" });
const token = cookie;
assert.equal((await call("session")).settings.letter.signature, "");
await call("pdfPassword", { password: randomUUID() }, 403);
assert.equal((await call("open", saved)).head.edit, false);
await call("save", { ...saveBody, rev: 2 }, 403);
await call("events", {}, 403);
await call("manage", { ...saved, action: "master", value: "local" }, 403);
await call("exportLog", { format: "Combined PDF", detail: "panel" });
const copy = await call("save", {
  ...saveBody,
  project: undefined,
  source: saved.id,
});
assert.equal((await call("projects")).length, 2);
cookie = owner;
assert.equal((await call("open", copy)).head.edit, true);
await call("manage", { id: saved.id, rev: 2, action: "master", value: "all" });
const config = await call("session");
await call("settings", {
  revision: config.revision,
  settings: {
    ...config.settings,
    rules: { [junior.id]: { panel: true, activity: true } },
  },
});
cookie = token;
assert.equal((await call("session")).power.panel, true);
await call("events");
await call("users", {}, 403);
await call("login", { ...account, username: "other" });
assert.equal((await call("projects")).length, 1);
await call("save", { ...saveBody, rev: 3 }, 403);
await call("open", copy, 404);
await init(db);
cookie = owner;
assert.equal((await call("projects")).length, 2);
console.log(
  "PASS version conflict, shared master, copy, isolated permissions, activity and repeat migration",
);

const realFetch = globalThis.fetch;
await call("exportLog", {
  format: "PDF",
  detail: "test",
  projects: [{ id: copy.id, detail: "New 1 / Warranty 2" }],
});
assert.equal(
  (await call("exportHistory", copy))[0].detail,
  "New 1 / Warranty 2",
);
const toRecycle = (await call("projects")).find((r) => r.id === copy.id);
assert.equal(toRecycle.exports, 1);
await call("manage", { id: copy.id, rev: toRecycle.rev, action: "archive" });
await db.execute({
  sql: "UPDATE rs_heads SET deleted=? WHERE id=?",
  args: [Date.now() - 86400000 * 31, copy.id],
});
assert.equal((await call("projects")).length, 2);
const currentSettings = await call("session");
await call("settings", {
  revision: currentSettings.revision,
  settings: { ...currentSettings.settings, retentionDays: 30 },
});
assert.equal((await call("projects")).length, 1);
await init(db);
assert.equal((await call("projects")).length, 1);
console.log(
  "PASS export attribution, default retention and expiry after opt-in",
);
const tool = "94b21b82-e78e-4267-aaaa-811e72a64ca8";
const now = Math.floor(Date.now() / 1000);
function testTicket(id, offset = 0, app = tool) {
  const claims = {
    sub: id,
    jti: "mock-" + id,
    appId: "sso-ticket:" + app,
    iat: now + offset,
    exp: now + offset + 60,
  };
  return (
    "e30." + Buffer.from(JSON.stringify(claims)).toString("base64url") + ".mock"
  );
}
let active = true,
  centralRole = "SUPER_ADMIN";
globalThis.fetch = async (url, init) => {
  assert.ok(
    String(url).startsWith("https://cnb-depot.clickworld.workers.dev/api/"),
  );
  if (String(url).endsWith("/policy"))
    return Response.json({
      id: tool,
      isActive: true,
      ssoMode: "CENTRAL_SSO_STRICT",
    });
  const { sub, jti } = JSON.parse(
    Buffer.from(JSON.parse(init.body).token.split(".")[1], "base64url"),
  );
  return Response.json({
    active,
    account: {
      id: sub,
      status: "ACTIVE",
      hrmsId:
        sub === "second" ? "OWNER2" : sub === "third" ? "owner1" : "OWNER-1",
      role: centralRole,
    },
    sessionId: jti,
    appId: "depot-core",
  });
};
await call("logout");
const first = testTicket("person");
await call("sso", { ticket: first });
const u = (await call("session")).me;
assert.equal(u.role, "user");
centralRole = "ADMIN";
assert.equal(u.depot, "CNB");
await call("sso", { ticket: first }, 409);
await call("logout");
await call("sso", { ticket: testTicket("person", 1) });
assert.equal((await call("session")).me.id, u.id);
assert.equal((await call("session")).me.role, "user");
for (const [i, r] of ["SUPERVISOR", "STAFF"].entries()) {
  centralRole = r;
  await call("sso", { ticket: testTicket("person", i + 2) });
  assert.equal((await call("session")).me.role, "user");
}
await call("sso", { ticket: testTicket("second") });
assert.notEqual((await call("session")).me.id, u.id);
assert.equal((await call("session")).me.role, "owner");
await call("change", { ...u, role: "admin" });
await call("sso", { ticket: testTicket("person", 4) });
assert.equal((await call("session")).me.role, "admin");
await call("sso", { ticket: testTicket("third") });
assert.equal((await call("session")).me.role, "owner");
await call("sso", { ticket: testTicket("other", -90) }, 401);
await call("sso", { ticket: testTicket("other", 0, "wrong") }, 401);
active = false;
await call("sso", { ticket: testTicket("blocked") }, 401);
globalThis.fetch = realFetch;
console.log(
  "PASS central SSO after logout, re-entry, account switch, audience, replay, expiry, inactive",
);
db.close();
