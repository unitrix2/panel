import { footerPreset } from "../src/features/footerPresets";
import { verifyLaunch } from "./central";
import { protect, seal } from "./pdf";
import { rights, access } from "../src/cloud/rights";
import { createClient, type Client } from "@libsql/client/web";
import {
  pbkdf2Sync,
  randomBytes,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { z } from "zod";
import directory from "../src/features/demand/defaults.json";
import { checked } from "../src/model";
import ddl from "./schema.sql";
const jwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const rand = () => randomBytes(32).toString("hex");
function encode(password: string, salt = rand()) {
  return (
    salt +
    ":" +
    pbkdf2Sync(password, salt, 100000, 32, "sha256").toString("hex")
  );
}
const str = z.string().trim().min(1).max(240);
const picture = z
  .string()
  .max(220000)
  .regex(/^(?:data:image\/png;base64,[a-zA-Z0-9+/=]+)?$/);
const config = z.object({
  autoHindi: z.boolean().optional(),
  retentionDays: z.number().int().min(0).max(3650).optional(),
  footerDefault: footerPreset.optional(),
  googleClient: z
    .string()
    .trim()
    .regex(/^(?:[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com)?$/)
    .optional(),
  branding: z
    .object({
      accent: z.string().regex(/^#[a-f0-9]{6}$/i),
      theme: z.enum(["light", "dark", "system"]),
      force: z.boolean(),
    })
    .optional(),
  letter: z
    .object({
      logo: picture,
      signature: picture,
      logoSize: z.number().min(8).max(40),
      signSize: z.number().min(10).max(50),
      align: z.enum(["left", "center", "right"]),
      enclosure: z.boolean(),
    })
    .optional(),
  defaults: z
    .object({
      ink: z.string().regex(/^#[a-f0-9]{6}$/i),
      border: z.number().min(0).max(20),
      opacity: z.number().min(0).max(100),
      heading: str,
    })
    .optional(),
  rules: z.record(z.string(), z.record(z.string(), z.boolean())).optional(),
  contracts: z
    .record(
      z.string(),
      z.object({
        firm: str,
        rate: z.number().nonnegative(),
        gst: z.number().nonnegative(),
        expiry: z.string().optional(),
      }),
    )
    .optional(),
  policy: z.enum(["A", "B", "C"]),
  register: z.boolean(),
  google: z.boolean(),
  firms: z
    .array(
      z.object({
        id: str,
        name: str,
        address: str,
        contract_no: str,
        contract_date: str,
      }),
    )
    .min(1),
  depots: z
    .array(
      z.object({
        code: str,
        name: str,
        place: str,
        sign_title: str,
        sign_zone: str,
      }),
    )
    .min(1),
});
const userName = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,48}$/);
const pass = z.string().regex(/^[a-f0-9]{64}$/);
const email = z.string().email().max(160);
const send = (body: unknown, status = 200, cookie = "") =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });
function check(ok: unknown, msg = "Access denied", status = 403): asserts ok {
  if (!ok) throw send({ error: msg }, status);
}
type Env = {
  SSO_OWNER_IDS?: string;
  CNB?: { fetch: typeof fetch };
  TURSO_DATABASE_URL: string;
  TURSO_AUTH_TOKEN: string;
  PDF_INITIAL?: string;
  PDF_KEY?: string;
  SETUP_KEY: string;
  GOOGLE_CLIENT_ID?: string;
};
export async function init(db: Client) {
  await db.batch(
    ddl
      .split(";")
      .map((x) => x.trim())
      .filter(Boolean),
    "write",
  );
  await db.execute({
    sql: "INSERT OR IGNORE INTO rs_settings VALUES(1,1,?)",
    args: [
      JSON.stringify({
        policy: "C",
        register: false,
        google: false,
        ...directory,
      }),
    ],
  });
}
const fields = "id,username,email,role,status,depot,created";
export async function api(req: Request, env: Env, db: Client) {
  try {
    const url = new URL(req.url),
      path = url.pathname.slice(5);
    check(
      req.method === "POST" &&
        req.headers.get("origin") === url.origin &&
        req.headers.get("content-type") ===
          (path === "protect" ? "application/pdf" : "application/json"),
    );
    const b: any = path === "protect" ? {} : await req.json();
    const exec = (sql: string, ...args: any[]) => db.execute({ sql, args });
    const one = async (sql: string, ...args: any[]) =>
      (await exec(sql, ...args)).rows[0];
    const now = Date.now(),
      sid = hash(
        req.headers
          .get("cookie")
          ?.match(/(?:^|; )rail_session=([a-f0-9]+)/)?.[1] || "",
      );
    const cfg = await one("SELECT * FROM rs_settings WHERE id=1"),
      settings = config.parse(JSON.parse(String(cfg.data)));
    const me = await one(
      "SELECT " +
        fields +
        " FROM rs_users WHERE status='active' AND id=(SELECT uid FROM rs_sessions WHERE token=? AND expires>?)",
      sid,
      now,
    );
    const expected = req.headers.get("x-rail-user");
    if (expected && path !== "sso" && expected !== (me?.id ?? "guest"))
      return send({ error: "Account changed. Reload RailStudio." }, 409);
    const googleId = env.GOOGLE_CLIENT_ID || settings.googleClient || "";
    const owner = me?.role === "owner";
    const depot = (code: string) =>
      settings.depots.some((d) => d.code === code);
    const cookie = (v: string, age = 43200) =>
      "rail_session=" +
      v +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      age +
      (url.protocol === "https:" ? "; Secure" : "");
    const log = (action: string, target: string) =>
      exec(
        "INSERT INTO rs_events(uid,depot,action,target,created) VALUES(?,?,?,?,?)",
        me.id,
        me.depot,
        action,
        target,
        now,
      );
    if (path === "sso") {
      let stage = "ticket";
      const verified = await verifyLaunch(b.ticket, env.CNB).catch((error) => {
        stage =
          (
            {
              "Central format": "format",
              "Central transport": "connection",
              "Central access denied": "access",
              "Invalid launch": "expired",
            } as Record<string, string>
          )[error?.message] ||
          (error?.message?.startsWith("Central unavailable")
            ? "service"
            : "ticket");
        console.warn(
          "SSO verification failed",
          /^(Central format|Central transport|Invalid launch|Invalid ticket|Central unavailable \d+\/\d+|Central access denied)$/.test(
            error?.message,
          )
            ? error.message
            : "Invalid response or transport error",
        );
        return null;
      });
      check(
        verified,
        "Central sign-in could not be verified (" +
          stage +
          "). Launch again from Tools.",
        401,
      );
      const { subject, hrms, expiry, verifiedId } = verified;
      await exec("DELETE FROM rs_launch_used WHERE expires<=?", now);
      const used = await exec(
        "INSERT OR IGNORE INTO rs_launch_used VALUES(?,?)",
        hash(b.ticket.split(".")[1]),
        expiry,
      );
      check(
        used.rowsAffected,
        "This launch has already been used. Start SSO again.",
        409,
      );
      let link = await one(
        "SELECT uid FROM rs_central WHERE subject=?",
        subject,
      );
      if (!link) {
        check(depot("CNB"), "CNB depot is not configured.", 403);
        const id = hash("cnb-sso:" + subject);
        const name = "sso-" + (hrms || "user") + "-" + id.slice(0, 10);
        await db.batch(
          [
            {
              sql: "INSERT OR IGNORE INTO rs_users(id,username,role,depot,status,created) VALUES(?,?,'user','CNB','active',?)",
              args: [id, name, now],
            },
            {
              sql: "INSERT OR IGNORE INTO rs_central SELECT ?,id FROM rs_users WHERE id=?",
              args: [subject, id],
            },
          ],
          "write",
        );
        link = await one("SELECT uid FROM rs_central WHERE subject=?", subject);
      }
      const user = await one(
        "SELECT id,depot,status,role FROM rs_users WHERE id=?",
        link?.uid || "",
      );
      check(
        user?.status === "active" && depot(String(user.depot)),
        "RailStudio account unavailable. Contact your administrator.",
        403,
      );
      const role =
        verifiedId && env.SSO_OWNER_IDS?.trim().split(",").includes(verifiedId)
          ? "owner"
          : user.role === "admin"
            ? "admin"
            : "user";
      const token = rand();
      await db.batch(
        [
          {
            sql: "DELETE FROM rs_sessions WHERE token=? OR expires<=? OR (uid=? AND EXISTS(SELECT 1 FROM rs_users WHERE id=? AND role<>?))",
            args: [sid, now, user.id, user.id, role],
          },
          {
            sql: "UPDATE rs_users SET role=? WHERE id=? AND status='active'",
            args: [role, user.id],
          },
          {
            sql: "INSERT INTO rs_sessions VALUES(?,?,?)",
            args: [hash(token), user.id, now + 43200000],
          },
          {
            sql: "INSERT INTO rs_events(uid,depot,action,target,created) VALUES(?,?,?,?,?)",
            args: [user.id, user.depot, "SSO sign-in", "CNB Tools", now],
          },
        ],
        "write",
      );
      return send({ ok: true, uid: user.id }, 200, cookie(token));
    }
    if (path === "session")
      return send({
        me: me || null,
        footers: me
          ? (
              await exec(
                "SELECT data FROM rs_footers WHERE uid=? ORDER BY name",
                me.id,
              )
            ).rows.map((r) => JSON.parse(String(r.data)))
          : [],
        power: rights(me, settings.rules),
        settings: {
          ...settings,
          letter: settings.letter
            ? {
                ...settings.letter,
                signature: owner ? settings.letter.signature : "",
              }
            : undefined,
          rules: owner ? settings.rules : undefined,
          contracts: owner
            ? settings.contracts
            : me
              ? { [String(me.depot)]: settings.contracts?.[String(me.depot)] }
              : undefined,
          firms:
            !owner && me && settings.contracts?.[String(me.depot)]
              ? settings.firms.filter(
                  (f) => f.id === settings.contracts?.[String(me.depot)].firm,
                )
              : settings.firms,
          depots:
            me && !owner
              ? settings.depots.filter((x) => x.code === me.depot)
              : settings.depots,
        },
        revision: cfg.revision,
        setup: !(await one("SELECT id FROM rs_users WHERE role='owner'")),
        googleId,
      });
    if (path === "logout") {
      await exec("DELETE FROM rs_sessions WHERE token=?", sid);
      return send({}, 200, cookie("", 0));
    }
    if (["login", "register", "google", "setup"].includes(path)) {
      const ip = hash(req.headers.get("cf-connecting-ip") || "local");
      const limit = await one(
        "INSERT INTO rs_limits VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET attempts=CASE WHEN reset<? THEN 1 ELSE attempts+1 END, reset=CASE WHEN reset<? THEN excluded.reset ELSE reset END RETURNING attempts",
        ip,
        now + 60000,
        now,
        now,
      );
      check(Number(limit.attempts) <= 15, "Try again in a minute", 429);
    }
    if (path === "register" || path === "create" || path === "setup") {
      const setup = path === "setup",
        manual = path === "create";
      if (setup)
        check(
          b.temporary === "1234" &&
            env.SETUP_KEY &&
            hash(b.key || "") === hash(env.SETUP_KEY) &&
            !(await one("SELECT id FROM rs_users WHERE username='admin'")),
          "Invalid or used setup key",
        );
      else check(manual ? owner : settings.register);
      const name = setup ? "admin" : userName.parse(b.username);
      check(setup || name !== "admin");
      check(depot(b.depot), "Choose a depot", 400);
      const created = await exec(
        "INSERT OR IGNORE INTO rs_users VALUES(?,?,?,?,?,?,?,?,?)",
        rand(),
        name,
        email.parse(b.email),
        null,
        encode(pass.parse(b.password)),
        setup ? "owner" : "user",
        b.depot,
        manual || setup ? "active" : "pending",
        now,
      );
      check(created.rowsAffected, "Username already in use", 409);
      if (manual) await log("Created user", name);
      return send({ ok: true });
    }
    if (path === "login" || path === "google") {
      let user;
      if (path === "google") {
        check(settings.google && googleId, "Google sign-in unavailable", 403);
        const { payload } = await jwtVerify(b.credential, jwks, {
          audience: googleId,
          requiredClaims: ["exp", "iat", "sub", "email"],
          issuer: ["https://accounts.google.com", "accounts.google.com"],
          algorithms: ["RS256"],
        });
        check(
          payload.sub && payload.email_verified === true,
          "Use a verified Google account.",
        );
        const address = email.parse(payload.email).toLowerCase();
        user = await one(
          "SELECT * FROM rs_users WHERE google_id=?",
          payload.sub,
        );

        if (!user) {
          const matches = (
            await exec(
              "SELECT * FROM rs_users WHERE lower(email)=? LIMIT 2",
              address,
            )
          ).rows;
          if (matches.length) {
            const previous = matches[0];
            check(
              matches.length === 1 &&
                previous.google_id == null &&
                previous.status === "active" &&
                previous.password,
              "Contact your administrator to check this account.",
            );
            if (!b.password)
              return send({ link: true, username: previous.username });
            const stored = String(previous.password);
            check(
              timingSafeEqual(
                Buffer.from(stored),
                Buffer.from(
                  encode(pass.parse(b.password), stored.split(":")[0]),
                ),
              ),
              "Check your RailStudio password.",
              401,
            );
            const result = await exec(
              "UPDATE rs_users SET google_id=? WHERE id=? AND lower(email)=? AND password=? AND google_id IS NULL AND status='active'",
              payload.sub,
              previous.id,
              address,
              stored,
            );
            check(result.rowsAffected, "Account changed. Retry.", 409);
            user = previous;
            await exec(
              "INSERT INTO rs_events(uid,depot,action,target,created) VALUES(?,?,?,?,?)",
              user.id,
              user.depot,
              "Linked Google account",
              user.username,
              now,
            );
          } else {
            if (!b.depot) return send({ chooseDepot: true });
            check(depot(b.depot));
            await exec(
              "INSERT OR IGNORE INTO rs_users VALUES(?,?,?,?,?,?,?,?,?)",
              rand(),
              "g-" + hash(payload.sub).slice(0, 20),
              address,
              payload.sub,
              null,
              "user",
              b.depot,
              "pending",
              now,
            );
            return send({ pending: true });
          }
        }
      } else {
        const byEmail = String(b.username).includes("@");
        const matches = (
          await exec(
            byEmail
              ? "SELECT * FROM rs_users WHERE lower(email)=? AND password IS NOT NULL LIMIT 2"
              : "SELECT * FROM rs_users WHERE username=?",
            byEmail
              ? email.parse(String(b.username).trim()).toLowerCase()
              : userName.parse(b.username),
          )
        ).rows;
        user = matches.length === 1 ? matches[0] : undefined;
        const stored = String(user?.password || encodeDummy);
        const proof = byEmail
          ? pbkdf2Sync(
              z.string().min(1).max(4096).parse(b.password),
              "RailStudio:v1:" + String(user?.username || "unknown"),
              600000,
              32,
              "sha256",
            ).toString("hex")
          : pass.parse(b.password);
        const candidate = encode(proof, stored.split(":")[0]);
        check(
          user?.password &&
            timingSafeEqual(Buffer.from(stored), Buffer.from(candidate)),
          "Invalid username, email or password. If your email is shared, use your username.",
          401,
        );
      }
      check(user.status === "active", "Account pending approval or disabled");
      const token = rand();
      await exec("DELETE FROM rs_sessions WHERE expires<=?", now);
      await exec(
        "INSERT INTO rs_sessions VALUES(?,?,?)",
        hash(token),
        user.id,
        now + 43200000,
      );
      return send({ ok: true }, 200, cookie(token));
    }
    const allowedFormat = (kind: string) => {
      check(me || settings.policy === "C", "Sign in to export", 401);
      check(
        ["png", "svg", "json", "pdf", "estimate", "letter"].includes(kind) &&
          (!me || rights(me, settings.rules)[kind as "pdf"]),
        "Export disabled by administrator",
        403,
      );
    };
    if (path === "pdfPassword") {
      check(owner);
      const pw = z
        .string()
        .min(4)
        .refine((x) => x.trim().length >= 4 && Buffer.byteLength(x) <= 127)
        .parse(b.password);
      const encrypted = seal(pw, env);
      await exec("INSERT OR REPLACE INTO rs_pdf VALUES(1,?)", encrypted);
      await log("Changed PDF permissions password", "PDF Security");
      return send({ ok: true });
    }
    if (path === "protect") {
      const kind = url.searchParams.get("kind") || "pdf";
      check(["pdf", "estimate", "letter", "combined"].includes(kind));
      allowedFormat(kind === "combined" ? "pdf" : kind);
      if (kind === "combined") allowedFormat("letter");
      check(
        Number(req.headers.get("content-length")) > 0 &&
          Number(req.headers.get("content-length")) <= 20000000,
        "PDF too large. Export fewer boards at once.",
        413,
      );
      const key =
        "pdf:" +
        hash(String(me?.id || req.headers.get("cf-connecting-ip") || "guest"));
      const count = await one(
        "INSERT INTO rs_limits VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET attempts=CASE WHEN reset<? THEN 1 ELSE attempts+1 END, reset=CASE WHEN reset<? THEN excluded.reset ELSE reset END RETURNING attempts",
        key,
        now + 60000,
        now,
        now,
      );
      check(
        Number(count.attempts) <= (me ? 100 : 30),
        "Too many PDF exports. Retry in a minute.",
        429,
      );
      const row = await one("SELECT secret FROM rs_pdf WHERE id=1");
      return await protect(req, row ? String(row.secret) : undefined, env);
    }
    if (path === "permit") {
      if (b.kind) allowedFormat(b.kind);
      check(me || settings.policy === "C", "Sign in to export", 401);
      return send({ ok: true });
    }
    check(me, "Sign in again", 401);
    if (path === "dictionary") {
      const own = String(me.id);
      const rows = async () =>
        (
          await exec(
            "SELECT scope,kind,english,hindi,code,pending,updated FROM rs_hindi WHERE scope IN ('global',?) OR (?=1 AND pending=1) ORDER BY updated DESC",
            own,
            +owner,
          )
        ).rows;
      if (!b.action) return send(await rows());
      const entry = z.object({
        kind: z.enum(["station", "train", "badge", "text"]),
        english: z
          .string()
          .trim()
          .min(1)
          .max(180)
          .regex(/^[^=+@\-\x00-\x1f][^\x00-\x1f]*$/)
          .transform((x) => x.toUpperCase().replace(/\s+/g, " ")),
        hindi: z
          .string()
          .trim()
          .max(240)
          .regex(/^[^=+@\-\x00-\x1f][^\x00-\x1f]*$/)
          .regex(/[\u0900-\u097f]/),
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9]{0,8}$/)
          .default(""),
      });
      const action = z
        .enum(["learn", "publish", "remove", "reject", "approve"])
        .parse(b.action);
      if (action !== "learn" && action !== "remove") check(owner);
      const entries = z
        .array(entry)
        .min(1)
        .max(owner ? 100 : 1)
        .parse(b.entries);
      const ops = [];
      for (const e of entries) {
        const target =
          owner && action !== "learn" ? "global" : owner ? "global" : own;
        const args = [target, e.kind, e.english];
        if (action === "remove") {
          ops.push({
            sql: "DELETE FROM rs_hindi WHERE scope=? AND kind=? AND english=?",
            args,
          });
          continue;
        }
        if (action === "approve" || action === "reject") {
          const pending = await one(
            "SELECT * FROM rs_hindi WHERE scope=? AND kind=? AND english=? AND pending=1 AND updated=?",
            b.scope,
            e.kind,
            e.english,
            b.updated,
          );
          check(
            pending && pending.hindi === e.hindi && pending.code === e.code,
            "Suggestion changed. Refresh first.",
            409,
          );
          ops.push({
            sql: "UPDATE rs_hindi SET pending=0 WHERE scope=? AND kind=? AND english=? AND updated=?",
            args: [b.scope, e.kind, e.english, b.updated],
          });
          if (action === "reject") continue;
        }
        ops.push({
          sql: "INSERT INTO rs_hindi VALUES(?,?,?,?,?,?,?) ON CONFLICT(scope,kind,english) DO UPDATE SET hindi=excluded.hindi,code=COALESCE(NULLIF(excluded.code,''),rs_hindi.code),pending=excluded.pending,updated=excluded.updated",
          args: [...args, e.hindi, e.code, +!owner, now],
        });
      }
      await db.batch(ops, "write");
      if (owner) await log("Dictionary " + action, String(entries.length));
      return send(await rows());
    }
    if (path === "footerPreset") {
      const item = footerPreset.parse(b.item);
      const data = JSON.stringify(item);
      check(data.length < 6000, "Preset too large", 400);
      if (b.remove === true)
        await exec(
          "DELETE FROM rs_footers WHERE uid=? AND name=?",
          me.id,
          item.name,
        );
      else {
        const result = await exec(
          "INSERT OR REPLACE INTO rs_footers SELECT ?,?,? WHERE (SELECT count(*) FROM rs_footers WHERE uid=? AND name<>?)<50",
          me.id,
          item.name,
          data,
          me.id,
          item.name,
        );
        check(result.rowsAffected, "Limit of 50 presets reached", 400);
      }
      return send({ ok: true });
    }
    const power = rights(me, settings.rules);
    const staff = owner || (power.panel && power.users);
    const base =
      "SELECT h.*,u.username,u.role,r.route,editor.username AS editor,editor.id AS editorId,(SELECT min(created) FROM rs_versions v JOIN rs_records t ON t.id=v.record WHERE v.project=h.id) AS created,(SELECT count(*) FROM rs_project_exports e WHERE e.project=h.id) AS exports FROM rs_heads h JOIN rs_users u ON h.uid=u.id JOIN rs_records r ON r.id=h.current JOIN rs_users editor ON r.uid=editor.id";
    const visible = (r: any) =>
      owner ||
      r.depot === me.depot ||
      (!r.deleted &&
        (r.shared === "all" || r.shared.split(",").includes(me.depot)));
    const info = (r: any) => ({ ...r, ...access(me, r, power) });
    async function head(id: string) {
      const row = await one(base + " WHERE h.id=?", id);
      check(row && visible(row), "Project unavailable", 404);
      return info(row);
    }
    if (path === "health") {
      let peers: any[] = [];
      if (b.id) {
        const h = await head(b.id);
        if (h.edit && !h.deleted) {
          await exec(
            "INSERT OR REPLACE INTO rs_presence VALUES(?,?,?)",
            h.id,
            me.id,
            now,
          );
          peers = (
            await exec(
              "SELECT username FROM rs_presence JOIN rs_users ON uid=id WHERE project=? AND uid<>? AND seen>?",
              h.id,
              me.id,
              now - 75000,
            )
          ).rows;
        }
      }
      return send({ peers });
    }
    function indexFields(p: any) {
      const rows = [p, ...(p.batch || [])];
      return [
        rows
          .flatMap((t) => [
            ...(t.link ? t.routes.slice(1) : t.routes.slice(0, 1)).flat(),
            ...(t.auto ? [] : t.head || []),
          ])
          .join(" ")
          .slice(0, 16000),
        Number(rows.some((t) => t.link)),
      ];
    }
    if (path === "projects") {
      // Retention runs on library access only. Never remove shared photo blobs or archived orders.
      if (settings.retentionDays) {
        const cutoff = now - settings.retentionDays * 86400000;
        const expired =
          "SELECT id FROM rs_heads WHERE deleted>0 AND deleted<=?";
        const records =
          "SELECT record FROM rs_versions WHERE project IN (" + expired + ")";
        await db.batch(
          [
            ...[
              ["rs_parts", "record_id"],
              ["rs_search", "record"],
              ["rs_records", "id"],
            ].map(([table, column]) => ({
              sql:
                "DELETE FROM " +
                table +
                " WHERE " +
                column +
                " IN (" +
                records +
                ")",
              args: [cutoff],
            })),
            ...[
              "rs_stars",
              "rs_presence",
              "rs_project_exports",
              "rs_versions",
            ].map((table) => ({
              sql:
                "DELETE FROM " + table + " WHERE project IN (" + expired + ")",
              args: [cutoff],
            })),
            {
              sql: "DELETE FROM rs_heads WHERE deleted>0 AND deleted<=?",
              args: [cutoff],
            },
          ],
          "write",
        );
      }

      const stars = new Set(
        (
          await exec("SELECT project FROM rs_stars WHERE uid=?", me.id)
        ).rows.map((r) => r.project),
      );
      const projects = (await exec(base + " ORDER BY h.updated DESC")).rows
        .filter(visible)
        .map((r) => ({ ...info(r), star: stars.has(r.id) }))
        .filter((r) => !r.deleted || r.remove);
      const index = new Map(
        (
          await exec(
            "SELECT s.* FROM rs_search s JOIN rs_heads h ON h.current=s.record",
          )
        ).rows.map((r) => [r.record, r]),
      );
      for (const r of projects) {
        const cached = index.get(r.current);
        if (cached) {
          r.keywords = cached.keywords;
          r.linked = cached.linked;
          continue;
        }
        const data = await payload(r.current, true);
        const [keywords, linked] = indexFields(data.p);
        await exec(
          "INSERT OR IGNORE INTO rs_search VALUES(?,?,?)",
          r.current,
          keywords,
          linked,
        );
        Object.assign(r, { keywords, linked });
      }
      return send(projects);
    }
    if (path === "exportHistory") {
      const h = await head(b.id);
      return send(
        (
          await exec(
            "SELECT e.created,e.format,e.detail,u.id,u.username FROM rs_project_exports e JOIN rs_users u ON e.uid=u.id WHERE project=? ORDER BY e.created DESC LIMIT 30",
            h.id,
          )
        ).rows,
      );
    }
    if (path === "exportLog") {
      for (const e of z
        .array(z.object({ id: z.string(), detail: z.string() }))
        .max(100)
        .parse(b.projects ?? [])) {
        const h = await head(e.id);
        if (!h.deleted)
          await exec(
            "INSERT INTO rs_project_exports VALUES(?,?,?,?,?)",
            h.id,
            me.id,
            now,
            str.parse(b.format),
            e.detail.slice(0, 12000),
          );
      }

      await log(
        "Exported " + str.parse(b.format),
        String(b.detail).slice(0, 12000),
      );
      return send({});
    }
    if (["manage", "versions", "open"].includes(path)) {
      const h = await head(b.id);
      check(!h.deleted || h.remove);
      if (path === "versions") {
        check(h.edit);
        return send(
          (
            await exec(
              "SELECT r.id,r.created,u.username,u.id AS editorId FROM rs_versions v JOIN rs_records r ON r.id=v.record JOIN rs_users u ON r.uid=u.id WHERE v.project=? ORDER BY r.created DESC LIMIT 30",
              h.id,
            )
          ).rows,
        );
      }
      if (path === "open") {
        check(!h.deleted);
        if (b.version)
          check(
            h.edit &&
              (await one(
                "SELECT record FROM rs_versions WHERE record=? AND project=?",
                b.version,
                h.id,
              )),
          );
        if (!b.preview) await log("Opened", h.name);
        return send({ head: h, data: await payload(b.version || h.current) });
      }
      if (b.action === "star") {
        await exec(
          b.value
            ? "INSERT OR IGNORE INTO rs_stars VALUES(?,?)"
            : "DELETE FROM rs_stars WHERE project=? AND uid=?",
          h.id,
          me.id,
        );
        return send({});
      }
      let key = "",
        value: any;
      switch (b.action) {
        case "rename":
          check(h.edit);
          key = "name";
          value = str.parse(b.value);
          break;
        case "archive":
        case "restore":
          check(h.remove);
          key = "deleted";
          value = b.action === "archive" ? now : 0;
          break;
        case "master":
          check(h.promote);
          key = "shared";
          value = z.string().parse(b.value);
          check(
            ["", "local"].includes(value) ||
              (owner && (value === "all" || value.split(",").every(depot))),
          );
          break;
        default:
          return send({}, 400);
      }
      const changed = await exec(
        "UPDATE rs_heads SET " +
          key +
          "=?,rev=rev+1,updated=? WHERE id=? AND rev=?",
        value,
        now,
        h.id,
        b.rev,
      );
      check(changed.rowsAffected, "Reload the latest version", 409);
      await log(b.action, h.name);
      return send({ rev: Number(h.rev) + 1 });
    }
    async function payload(id: string, indexOnly = false) {
      const count = await one("SELECT parts FROM rs_records WHERE id=?", id);
      let data = "";
      for (let i = 0; i < Number(count.parts); i += 6)
        data += (
          await exec(
            "SELECT body FROM rs_parts WHERE record_id=? AND part>=? ORDER BY part LIMIT 6",
            id,
            i,
          )
        ).rows
          .map((r) => r.body)
          .join("");
      const v = JSON.parse(data);
      if (indexOnly) return v;
      const cache = new Map<string, string>();
      for (const photo of photos(v.p)) {
        if (!photo.src.startsWith("image:")) continue;
        const [_, key, n] = photo.src.split(":");
        if (!cache.has(key)) {
          let src = "";
          for (let i = 0; i < Number(n); i += 6)
            src += (
              await exec(
                "SELECT body FROM rs_parts WHERE record_id=? AND part>=? ORDER BY part LIMIT 6",
                "asset:" + key,
                i,
              )
            ).rows
              .map((r) => r.body)
              .join("");
          check(hash(src) === key, "Image incomplete", 500);
          cache.set(key, src);
        }
        photo.src = cache.get(key)!;
      }
      return v;
    }
    function photos(p: any): { src: string }[] {
      return [p, ...(p.batch || [])].flatMap((t) =>
        (t.bg || []).flatMap((bg: any) => bg.images || []),
      );
    }

    if (path === "users") {
      check(staff);
      return send(
        (
          await exec(
            "SELECT " +
              fields +
              " FROM rs_users WHERE ?=1 OR (depot=? AND role='user') ORDER BY created DESC",
            +owner,
            me.depot,
          )
        ).rows,
      );
    }
    if (path === "change") {
      check(staff && depot(b.depot));
      if (!owner)
        check(
          b.depot === me.depot &&
            b.role === "user" &&
            b.id !== me.id &&
            (await one(
              "SELECT id FROM rs_users WHERE id=? AND role='user' AND depot=?",
              b.id,
              me.depot,
            )),
        );
      const role = z.enum(["admin", "user"]).parse(b.role),
        status = z.enum(["active", "disabled", "pending"]).parse(b.status);
      await db.batch(
        [
          {
            sql: "UPDATE rs_users SET status=?,depot=?,role=? WHERE id=? AND role!='owner' AND (?=1 OR (role='user' AND depot=?))",
            args: [status, b.depot, role, b.id, +owner, me.depot],
          },
          {
            sql: "DELETE FROM rs_sessions WHERE uid=? AND uid!=?",
            args: [b.id, me.id],
          },
        ],
        "write",
      );
      await log("User " + status, b.id);
      return send({});
    }
    if (path === "profile") {
      const u = await one("SELECT password FROM rs_users WHERE id=?", me.id);
      check(
        u.password &&
          encode(pass.parse(b.current), String(u.password).split(":")[0]) ===
            u.password,
        "Check current password",
      );
      await db.batch(
        [
          {
            sql: "UPDATE rs_users SET google_id=CASE WHEN lower(email)=lower(?1) THEN google_id ELSE NULL END,email=?1,password=?2 WHERE id=?3",
            args: [email.parse(b.email), encode(pass.parse(b.password)), me.id],
          },
          { sql: "DELETE FROM rs_sessions WHERE uid=?", args: [me.id] },
        ],
        "write",
      );
      return send({}, 200, cookie("", 0));
    }
    if (path === "endSessions") {
      check(owner && b.id !== me.id);
      await exec("DELETE FROM rs_sessions WHERE uid=?", b.id);
      await log("Ended sessions", b.id);
      return send({});
    }
    if (path === "settings") {
      check(owner);
      const next = config.parse(b.settings);
      for (const [code, c] of Object.entries(next.contracts || {}))
        check(
          next.firms.some((f) => f.id === c.firm) &&
            next.depots.some((d) => d.code === code),
          "Remove contract assignment first",
          400,
        );
      check(
        !next.google || env.GOOGLE_CLIENT_ID || next.googleClient,
        "Set up Google Client ID first",
        400,
      );
      check(
        new Set(next.depots.map((d) => d.code)).size === next.depots.length &&
          new Set(next.firms.map((f) => f.id)).size === next.firms.length,
        "Duplicate ID",
        400,
      );
      for (const d of settings.depots)
        if (!next.depots.some((t) => t.code === d.code))
          check(
            !(await one(
              "SELECT id FROM rs_users WHERE depot=? UNION SELECT id FROM rs_records WHERE depot=? LIMIT 1",
              d.code,
              d.code,
            )),
            "Depot is in use",
            409,
          );
      const result = await exec(
        "UPDATE rs_settings SET data=?,revision=revision+1 WHERE revision=?",
        JSON.stringify(next),
        b.revision,
      );
      check(
        result.rowsAffected,
        "Settings changed. Refresh before saving.",
        409,
      );
      await log("Updated settings", String(b.revision));
      return send({});
    }
    if (path === "events") {
      check(owner || (power.panel && power.activity));
      return send(
        (
          await exec(
            "SELECT u.id AS userId,username,e.depot,action,target,e.created FROM rs_events e JOIN rs_users u ON e.uid=u.id WHERE ?=1 OR e.depot=? ORDER BY e.id DESC LIMIT 500",
            +owner,
            me.depot,
          )
        ).rows,
      );
    }
    if (path === "list")
      return send(
        (
          await exec(
            "SELECT r.*,u.username FROM rs_records r JOIN rs_users u ON r.uid=u.id WHERE r.kind!='version' AND (?=1 OR r.depot=?) ORDER BY r.created DESC",
            +owner,
            me.depot,
          )
        ).rows,
      );
    if (path === "read") {
      const record = await one(
        "SELECT * FROM rs_records WHERE id=? AND (?=1 OR depot=?)",
        b.id,
        +owner,
        me.depot,
      );
      check(record, "Record not found", 404);
      return send(await payload(b.id));
    }
    if (path === "save") {
      const prior = b.project ? await head(b.project) : null;
      if (prior) check(prior.edit && !prior.deleted && b.kind === "project");
      else check(b.source ? power.copy : power.create);
      if (prior)
        check(
          prior.rev === b.rev,
          "Version conflict. Open latest or make a copy.",
          409,
        );
      const project = checked(b.data.p),
        scope = prior?.depot ?? project.demand?.depot ?? me.depot;
      check(depot(String(scope)) && (owner || scope === me.depot));
      const id =
          !prior && b.candidate
            ? hash(String(me.id) + z.uuid().parse(b.candidate))
            : rand(),
        kind = z.enum(["project", "order"]).parse(b.kind);
      if (
        !prior &&
        b.candidate &&
        (await one("SELECT id FROM rs_heads WHERE id=?", id))
      )
        check(false, "Version conflict. Check Projects before retrying.", 409);
      const cfg = b.data.cfg
        ? checked({
            ...project,
            printPreset: {
              ...b.data.cfg,
              repeat: !!b.data.repeat,
              actual: !!b.data.actual,
            },
          }).printPreset
        : undefined;
      let data = JSON.stringify({
        p: project,
        mode: z.number().int().min(0).max(7).parse(b.data.mode),
        cfg,
        actual: !!b.data.actual,
        repeat: !!b.data.repeat,
      });
      check(
        data.length < 24000000,
        "Project exceeds 24 MB. Reduce the photo size.",
        413,
      );
      const packed = JSON.parse(data);
      const stored = new Map<string, string>();
      for (const photo of photos(packed.p)) {
        const src = photo.src;
        if (!src.startsWith("data:image/")) continue;
        if (!stored.has(src)) {
          const key = hash(src),
            parts = src.match(/.{1,160000}/gsu)!;
          if (
            !(await one(
              "SELECT part FROM rs_parts WHERE record_id=? AND part=?",
              "asset:" + key,
              parts.length - 1,
            ))
          ) {
            for (let i = 0; i < parts.length; i += 6)
              await db.batch(
                parts.slice(i, i + 6).map((body, j) => ({
                  sql: "INSERT OR IGNORE INTO rs_parts VALUES(?,?,?)",
                  args: ["asset:" + key, i + j, body],
                })),
                "write",
              );
          }
          stored.set(src, "image:" + key + ":" + parts.length);
        }
        photo.src = stored.get(src)!;
      }
      data = JSON.stringify(packed);
      const chunks = data.match(/.{1,160000}/gsu)!;
      for (let i = 0; i < chunks.length; i += 6)
        await db.batch(
          chunks.slice(i, i + 6).map((x, j) => ({
            sql: "INSERT INTO rs_parts VALUES(?,?,?)",
            args: [id, i + j, x],
          })),
          "write",
        );

      const name =
          prior && prior.name === String(prior.route).slice(0, 240)
            ? str.parse(String(b.route).slice(0, 240))
            : str.parse(b.name),
        pid = prior?.id || id;
      const ops: any[] = [];
      if (prior)
        ops.push({
          sql: "UPDATE rs_heads SET current=?,updated=?,name=?,rev=rev+1 WHERE id=? AND rev=? AND deleted=0",
          args: [id, now, name, pid, b.rev],
        });
      else if (kind === "project")
        ops.push({
          sql: "INSERT INTO rs_heads(id,current,uid,depot,name,updated) VALUES(?,?,?,?,?,?)",
          args: [id, id, me.id, scope, name, now],
        });
      ops.push({
        sql:
          "INSERT INTO rs_records SELECT ?,?,?,?,?,?,?,?,?" +
          (prior ? " WHERE changes()=1" : ""),
        args: [
          id,
          scope,
          me.id,
          prior ? "version" : kind,
          name,
          String(b.route).slice(0, 4000),
          now,
          prior?.id || b.source || null,
          chunks.length,
        ],
      });
      if (kind === "project")
        ops.push({
          sql: "INSERT INTO rs_versions SELECT ?,? WHERE changes()=1",
          args: [pid, id],
        });
      ops.push({
        sql: "INSERT INTO rs_events(uid,depot,action,target,created) SELECT ?,?,?,?,? WHERE changes()=1",
        args: [
          me.id,
          scope,
          prior
            ? "Updated"
            : kind === "order"
              ? "Exported PDF"
              : b.source
                ? "Copied"
                : "Created",
          name,
          now,
        ],
      });
      if (kind === "project")
        ops.push({
          sql: "INSERT INTO rs_search SELECT ?,?,? WHERE changes()=1",
          args: [id, ...indexFields(project)],
        });
      const result = await db.batch(ops, "write");
      if (!result[0].rowsAffected) {
        await exec("DELETE FROM rs_parts WHERE record_id=?", id);
        check(false, "Version conflict. Open latest or make a copy.", 409);
      }
      return send({ id: pid, name, rev: prior ? Number(prior.rev) + 1 : 1 });
    }
    return send({}, 404);
  } catch (e) {
    if (e instanceof Response) return e;
    if (e instanceof z.ZodError)
      return send(
        { error: "Check the fields and password requirements." },
        400,
      );
    return send(
      { error: "Request failed. Check the service configuration and retry." },
      500,
    );
  }
}
const encodeDummy = "0".repeat(64) + ":" + "0".repeat(64);
let ready: Promise<void> | undefined, client: Client;
export default {
  async fetch(req: Request, env: Env) {
    if (!client)
      client = createClient({
        url: env.TURSO_DATABASE_URL,
        authToken: env.TURSO_AUTH_TOKEN,
      });
    await (ready ??= init(client).catch((e) => {
      ready = undefined;
      throw e;
    }));
    return api(req, env, client);
  },
};
