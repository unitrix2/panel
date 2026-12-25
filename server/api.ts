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
const config = z.object({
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
  TURSO_DATABASE_URL: string;
  TURSO_AUTH_TOKEN: string;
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
        req.headers.get("content-type") === "application/json",
    );
    const b: any = await req.json();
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
    if (path === "session")
      return send({
        me: me || null,
        settings: {
          ...settings,
          depots:
            me && !owner
              ? settings.depots.filter((x) => x.code === me.depot)
              : settings.depots,
        },
        revision: cfg.revision,
        setup: !(await one("SELECT id FROM rs_users WHERE role='owner'")),
        googleId: env.GOOGLE_CLIENT_ID || "",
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
        check(settings.google && env.GOOGLE_CLIENT_ID);
        const { payload } = await jwtVerify(b.credential, jwks, {
          audience: env.GOOGLE_CLIENT_ID,
          issuer: ["https://accounts.google.com", "accounts.google.com"],
          algorithms: ["RS256"],
        });
        check(payload.sub && payload.email_verified === true);
        user = await one(
          "SELECT * FROM rs_users WHERE google_id=?",
          payload.sub,
        );
        if (!user) {
          check(depot(b.depot));
          await exec(
            "INSERT OR IGNORE INTO rs_users VALUES(?,?,?,?,?,?,?,?,?)",
            rand(),
            "g-" + hash(payload.sub).slice(0, 20),
            email.parse(payload.email),
            payload.sub,
            null,
            "user",
            b.depot,
            "pending",
            now,
          );
          return send({ pending: true });
        }
      } else {
        user = await one(
          "SELECT * FROM rs_users WHERE username=?",
          userName.parse(b.username),
        );
        const stored = String(user?.password || encodeDummy),
          candidate = encode(pass.parse(b.password), stored.split(":")[0]);
        check(
          user?.password &&
            timingSafeEqual(Buffer.from(stored), Buffer.from(candidate)),
          "Invalid username or password",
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
    if (path === "permit") {
      check(me || settings.policy === "C", "Sign in to export", 401);
      return send({ ok: true });
    }
    check(me, "Sign in again", 401);
    if (path === "users") {
      check(owner);
      return send(
        (
          await exec(
            "SELECT " + fields + " FROM rs_users ORDER BY created DESC",
          )
        ).rows,
      );
    }
    if (path === "change") {
      check(owner && depot(b.depot));
      const role = z.enum(["admin", "user"]).parse(b.role),
        status = z.enum(["active", "disabled", "pending"]).parse(b.status);
      await db.batch(
        [
          {
            sql: "UPDATE rs_users SET status=?,depot=?,role=? WHERE id=? AND role!='owner'",
            args: [status, b.depot, role, b.id],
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
            sql: "UPDATE rs_users SET email=?,password=? WHERE id=?",
            args: [email.parse(b.email), encode(pass.parse(b.password)), me.id],
          },
          { sql: "DELETE FROM rs_sessions WHERE uid=?", args: [me.id] },
        ],
        "write",
      );
      return send({}, 200, cookie("", 0));
    }
    if (path === "settings") {
      check(owner);
      const next = config.parse(b.settings);
      check(
        !next.google || env.GOOGLE_CLIENT_ID,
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
      check(owner);
      return send(
        (
          await exec(
            "SELECT username,e.depot,action,target,e.created FROM rs_events e JOIN rs_users u ON e.uid=u.id ORDER BY e.id DESC LIMIT 200",
          )
        ).rows,
      );
    }
    if (path === "list")
      return send(
        (
          await exec(
            "SELECT r.*,u.username FROM rs_records r JOIN rs_users u ON r.uid=u.id WHERE (?=1 OR r.depot=?) ORDER BY r.created DESC",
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
      let data = "";
      for (let i = 0; i < Number(record.parts); i += 6)
        data += (
          await exec(
            "SELECT body FROM rs_parts WHERE record_id=? AND part>=? ORDER BY part LIMIT 6",
            b.id,
            i,
          )
        ).rows
          .map((x) => x.body)
          .join("");
      return send(JSON.parse(data));
    }
    if (path === "save") {
      const project = checked(b.data.p),
        scope = project.demand?.depot ?? me.depot;
      check(depot(String(scope)) && (owner || scope === me.depot));
      const id = rand(),
        kind = z.enum(["project", "order"]).parse(b.kind);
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
      const data = JSON.stringify({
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
      const chunks = data.match(/.{1,160000}/gsu)!;
      for (let i = 0; i < chunks.length; i += 6)
        await db.batch(
          chunks.slice(i, i + 6).map((x, j) => ({
            sql: "INSERT INTO rs_parts VALUES(?,?,?)",
            args: [id, i + j, x],
          })),
          "write",
        );
      await exec(
        "INSERT INTO rs_records VALUES(?,?,?,?,?,?,?,?,?)",
        id,
        scope,
        me.id,
        kind,
        str.parse(b.name),
        String(b.route).slice(0, 4000),
        now,
        b.source || null,
        chunks.length,
      );
      await log(kind === "order" ? "Exported PDF" : "Saved project", id);
      return send({ id });
    }
    return send({}, 404);
  } catch (e) {
    if (e instanceof Response) return e;
    if (e instanceof z.ZodError)
      return send(
        { error: "Check the fields. Passwords require 12–128 characters." },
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
