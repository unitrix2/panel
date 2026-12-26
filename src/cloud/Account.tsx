import { Dictionary } from "../hindi/Dictionary";
import { accountLabel, startSSO, hasTicket } from "./client";
import { SignIn } from "./SignIn";
import { LetterSettings, Appearance, PasswordSettings } from "./Brand";
import {
  Images,
  LayoutGrid,
  Trash2,
  Palette,
  FileText,
  LockKeyhole,
} from "lucide-react";
import {
  Gauge,
  Users,
  UserPlus,
  ShieldCheck,
  Settings2,
  KeyRound,
  Building2,
  MapPin,
  Receipt,
  Activity,
} from "lucide-react";
import { Overview, Permissions, Contracts, Defaults } from "./Controls";
import { safe } from "./sync";
import React, { useEffect, useState, useRef } from "react";
import { session, connect, api, User, Config, cloud } from "./client";
import { start } from "../store";
import { Select, ask } from "../Dialogs";
import { Check } from "../controls";
import { Cloud, X } from "lucide-react";
import "./cloud.css";
async function derive(input: string, username: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(input),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const salt = encoder.encode("RailStudio:v1:" + username.trim().toLowerCase());
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export function CloudGate({ children }: { children: React.ReactNode }) {
  const [admin, panel] = useState(false);
  const [ready, show] = useState(false),
    [open, toggle] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    const ticketChanged = () => {
      if (hasTicket()) location.reload();
    };
    window.addEventListener("hashchange", ticketChanged);
    const adminRoute = /^\/admin\/?$/.test(location.pathname);
    connect()
      .then(async () => {
        if (!session || session.me || session.settings.policy !== "A")
          await start(
            session?.me ? session.me.id + "-" + session.me.depot : undefined,
          );
        if (session?.me) await (await import("./sync")).resume();
        if (location.hash.startsWith("#setup=")) login();
        else if (adminRoute && session) {
          if (session.me && session.power.panel) control();
          else if (!session.me) login();
          else history.replaceState(null, "", "/");
        }
        show(true);
      })
      .catch((e) => fail(String(e)));
    const login = () => {
      panel(false);
      toggle(true);
    };
    const control = () => {
      if (session?.power.panel) {
        panel(true);
        toggle(true);
      }
    };
    window.addEventListener("rail-admin", control);

    window.addEventListener("rail-account", login);
    return () => {
      window.removeEventListener("hashchange", ticketChanged);
      window.removeEventListener("rail-account", login);
      window.removeEventListener("rail-admin", control);
    };
  }, []);
  if (error)
    return (
      <div className="loading">
        {error}
        <button onClick={startSSO}>Sign in with SSO</button>
        <button onClick={() => location.reload()}>Return to RailStudio</button>
      </div>
    );
  if (!ready) return <div className="loading">Opening RailStudio…</div>;
  const required = session && !session.me && session.settings.policy === "A";
  return (
    <>
      {!required && children}
      {session && (open || required) && (
        <Account
          admin={admin}
          close={
            required
              ? undefined
              : () => {
                  toggle(false);
                  if (admin || /^\/admin\/?$/.test(location.pathname))
                    history.replaceState(null, "", "/");
                }
          }
        />
      )}
    </>
  );
}
function Account({ close, admin }: { admin: boolean; close?: () => void }) {
  const { me, settings, setup, revision, googleId } = session!,
    owner = me?.role === "owner";
  const [tab, go] = useState(
    me
      ? admin
        ? "Overview"
        : "Profile"
      : setup && location.hash.startsWith("#setup=")
        ? "Setup"
        : "Sign in",
  );
  const [cfg, configure] = useState<Config>(structuredClone(settings)),
    [message, notify] = useState(""),
    [busy, working] = useState(false);
  const [users, list] = useState<User[]>([]),
    [logs, events] = useState<any[]>([]),
    [depot, choose] = useState(settings.depots[0].code);

  const [key] = useState(() =>
    location.hash.startsWith("#setup=") ? location.hash.slice(7) : "",
  );
  useEffect(() => {
    if (key) history.replaceState(null, "", location.pathname);
  }, []);
  async function run(fn: () => Promise<void>) {
    working(true);
    notify("");
    try {
      await fn();
    } catch (e) {
      notify(String(e));
    } finally {
      working(false);
    }
  }
  const refresh = async () => list(await api("users"));
  useEffect(() => {
    notify("");
    if (tab === "Users" || tab === "Permissions") run(refresh);
    if (tab === "Activity") run(async () => events(await api("events")));
  }, [tab]);
  const icons: Record<string, React.ElementType> = {
    Overview: Gauge,
    Design: Palette,
    Photos: Images,
    Boards: LayoutGrid,
    "Recycle bin": Trash2,
    Users,
    "Language & dictionary": FileText,
    Create: UserPlus,
    Permissions: ShieldCheck,
    "Design settings": Settings2,
    Appearance: Palette,
    "Demand letter": FileText,
    "PDF Security": LockKeyhole,
    Access: KeyRound,
    Firms: Building2,
    Depots: MapPin,
    Contracts: Receipt,
    Activity,
  };
  function launch(detail: string) {
    close?.();
    window.dispatchEvent(new CustomEvent("studio-tool", { detail }));
  }
  const [customDays, custom] = useState(
    ![0, 30, 60, 90].includes(cfg.retentionDays ?? 0),
  );
  const [query, search] = useState("");
  const matches = (entry: any) =>
    Object.values(entry).join(" ").toLowerCase().includes(query.toLowerCase());
  const tabs = me
    ? admin
      ? [
          "Overview",
          "Design",
          "Boards",
          "Photos",
          "Recycle bin",
          ...(session!.power.users ? ["Users"] : []),
          ...(owner
            ? [
                "Language & dictionary",
                "Create",
                "Permissions",
                "Design settings",
                "Appearance",
                "Demand letter",
                "PDF Security",
                "Access",
                "Firms",
                "Depots",
                "Contracts",
              ]
            : []),
          ...(session!.power.activity ? ["Activity"] : []),
        ]
      : ["Profile"]
    : [
        "Sign in",
        ...(settings.register ? ["Register"] : []),
        ...(setup ? ["Setup"] : []),
      ];
  const depots = (
    <Select
      aria-label="Depot"
      value={depot}
      onChange={(e) => choose(e.target.value)}
    >
      {settings.depots.map((x) => (
        <option key={x.code} value={x.code}>
          {x.name}
        </option>
      ))}
    </Select>
  );
  if (tab === "Sign in") return <SignIn {...{ close, go, derive }} />;
  const group = tab === "Firms" ? "firms" : "depots";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (me) {
      try {
        await safe();
      } catch (e) {
        notify(String(e));
        return;
      }
    }
    const body = Object.fromEntries(new FormData(form));
    await run(async () => {
      if (tab === "PDF Security") {
        if (body.pdfSecret !== body.confirmation)
          throw Error("Passwords do not match.");
        if (new TextEncoder().encode(String(body.pdfSecret)).length > 127)
          throw Error("Use at most 127 UTF-8 bytes.");
        await api("pdfPassword", { password: body.pdfSecret });
        form.reset();
        notify("PDF password updated. Applies to future downloads.");
        return;
      }
      if (tab === "Setup" && body.temporary !== "1234")
        throw Error("Check the temporary password.");
      if (
        tab === "Setup" ||
        tab === "Create" ||
        tab === "Register" ||
        tab === "Profile" ||
        tab === "Sign in"
      ) {
        await api(tab === "Sign in" ? "login" : tab.toLowerCase(), {
          ...body,
          password: await derive(
            String(body.password),
            String(body.username ?? me?.username),
          ),
          current: body.current
            ? await derive(String(body.current), me!.username)
            : undefined,
          depot,
        });
        if (tab === "Register") {
          go("Sign in");
          setTimeout(
            () => notify("Registration received. Wait for approval."),
            50,
          );
          return;
        }
        if (tab === "Create") {
          go("Users");
          return;
        }
        if (tab === "Setup") {
          go("Sign in");
          setTimeout(
            () =>
              notify("Owner created. Sign in as admin with your new password."),
            50,
          );
          return;
        }
      } else {
        if (
          cfg.retentionDays &&
          cfg.retentionDays !== settings.retentionDays &&
          !(await ask(
            "Enable automatic cleanup?",
            "Projects already in the bin for " +
              cfg.retentionDays +
              " days or more will also be permanently removed across all depots.",
            "Enable cleanup",
          ))
        )
          return;
        await api("settings", { revision, settings: cfg });
      }
      location.reload();
    });
  }
  return (
    <div className={"shade accountShade " + (admin ? "adminScreen" : "")}>
      <div className="library accountBox">
        <div className="line">
          <Cloud />
          <h2 className="grow">
            {admin ? "Control Panel" : "RailStudio"} ·{" "}
            {me ? (owner ? "Super Admin" : me.depot) : "Account"}
          </h2>
          {close && (
            <button
              aria-label={admin ? "Back to Studio" : "Close"}
              onClick={close}
            >
              {admin ? "Back to Studio" : <X />}
            </button>
          )}
        </div>
        <div className="line">
          {tabs.map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => {
                if (
                  ["Design", "Boards", "Photos"].includes(t) ||
                  (t === "Recycle bin" && !owner)
                ) {
                  launch(t);
                  return;
                }
                search("");
                go(t);
              }}
            >
              {admin && icons[t] && React.createElement(icons[t])}
              {t}
            </button>
          ))}
          {me && !admin && (
            <button
              onClick={() =>
                run(async () => {
                  await safe();
                  await api("logout");
                  location.reload();
                })
              }
            >
              Sign out
            </button>
          )}
        </div>
        <div role="status">{message}</div>
        {admin && <h2>{tab}</h2>}
        {["Users", "Activity"].includes(tab) && (
          <input
            placeholder={"Search " + tab.toLowerCase()}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {tab === "Overview" ? (
          <Overview />
        ) : tab === "Language & dictionary" ? (
          <Dictionary />
        ) : tab === "Users" ? (
          users.filter(matches).map((u) => (
            <div key={u.id} className="accountRow">
              <b>
                {accountLabel(u)} · {u.status}
              </b>
              <small>{u.email}</small>
              {owner && u.role !== "owner" && (
                <button
                  onClick={() =>
                    run(async () => {
                      if (
                        await ask(
                          "Sign out on all devices?",
                          u.username,
                          "End sessions",
                        )
                      ) {
                        await api("endSessions", { id: u.id });
                        notify("Sessions ended");
                      }
                    })
                  }
                >
                  End sessions
                </button>
              )}
              {u.role !== "owner" && (
                <div className="line">
                  <Select
                    aria-label="Assigned depot"
                    value={u.depot}
                    onChange={(e) =>
                      list(
                        users.map((x) =>
                          x === u ? { ...x, depot: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {settings.depots.map((t) => (
                      <option value={t.code} key={t.code}>
                        {t.code}
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Role"
                    value={u.role}
                    onChange={(e) =>
                      list(
                        users.map((x) =>
                          x === u ? { ...x, role: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {(owner ? ["user", "admin"] : ["user"]).map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </Select>
                  {["active", "disabled"].map((status) => (
                    <button
                      disabled={busy}
                      key={status}
                      onClick={() =>
                        run(async () => {
                          await api("change", { ...u, status });
                          await refresh();
                        })
                      }
                    >
                      {status === "active"
                        ? u.status === "active"
                          ? "Save"
                          : "Approve"
                        : "Disable"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : tab === "Activity" ? (
          logs.filter(matches).map((e, i) => (
            <div className="accountRow" key={i}>
              <b>
                {e.action} ·{" "}
                {accountLabel({ username: e.username, id: e.userId })}
              </b>
              <small>
                {e.depot} ·{" "}
                {new Date(e.created)
                  .toLocaleString("en-GB")
                  .replaceAll("/", "-")}{" "}
                · <span style={{ whiteSpace: "pre-wrap" }}>{e.target}</span>
              </small>
            </div>
          ))
        ) : (
          <form key={tab} onSubmit={submit}>
            {tab === "Recycle bin" && owner ? (
              <>
                <button type="button" onClick={() => launch("Recycle bin")}>
                  <Trash2 /> Open recycle bin
                </button>
                <h3>Automatic cleanup</h3>
                <Select
                  aria-label="Retention"
                  value={customDays ? "custom" : String(cfg.retentionDays ?? 0)}
                  onChange={(e) => {
                    const v = e.target.value;
                    custom(v === "custom");
                    configure({
                      ...cfg,
                      retentionDays: v === "custom" ? 7 : Number(v),
                    });
                  }}
                >
                  <option value="0">Never delete automatically</option>
                  {[30, 60, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} days
                    </option>
                  ))}
                  <option value="custom">Custom days</option>
                </Select>
                {customDays && (
                  <label>
                    Days
                    <input
                      type="number"
                      required
                      min={1}
                      max={3650}
                      defaultValue={cfg.retentionDays}
                      onChange={(e) =>
                        configure({ ...cfg, retentionDays: +e.target.value })
                      }
                    />
                  </label>
                )}
                <small>
                  Applies to all depots. Expired projects and their versions are
                  permanently removed when Projects next opens. Saved orders are
                  kept.
                </small>
              </>
            ) : tab === "PDF Security" ? (
              <PasswordSettings />
            ) : tab === "Appearance" ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={cfg.autoHindi !== false}
                    onChange={(e) =>
                      configure({ ...cfg, autoHindi: e.target.checked })
                    }
                  />{" "}
                  Allow Auto Hindi
                </label>
                <Appearance cfg={cfg} configure={configure} />
              </>
            ) : tab === "Demand letter" ? (
              <LetterSettings cfg={cfg} configure={configure} />
            ) : tab === "Design settings" ? (
              <Defaults {...{ cfg, configure, users }} />
            ) : tab === "Permissions" ? (
              <Permissions {...{ cfg, configure, users }} />
            ) : tab === "Contracts" ? (
              <Contracts {...{ cfg, configure, users }} />
            ) : tab === "Access" ? (
              <>
                <h3>Who can use RailStudio?</h3>
                {(["A", "B", "C"] as const).map((policy, i) => (
                  <button
                    key={policy}
                    type="button"
                    className={cfg.policy === policy ? "active" : ""}
                    onClick={() => configure({ ...cfg, policy })}
                  >
                    {policy} ·{" "}
                    {
                      [
                        "Sign in before editing",
                        "Guest design, sign in to export",
                        "Guest design and export",
                      ][i]
                    }
                  </button>
                ))}
                <Check
                  label="Registration with approval"
                  value={cfg.register}
                  on={(register) => configure({ ...cfg, register })}
                />
                <Check
                  label="Google sign-in with approval"
                  value={cfg.google}
                  on={(google) => configure({ ...cfg, google })}
                />
                <label>
                  Google OAuth web client ID
                  <input
                    placeholder="…apps.googleusercontent.com"
                    value={cfg.googleClient ?? googleId}
                    onChange={(e) =>
                      configure({ ...cfg, googleClient: e.target.value.trim() })
                    }
                  />
                </label>
                <small>
                  Authorized JavaScript origin · https://panelboard.pages.dev ·
                  Never enter a client secret.
                </small>
                <small>
                  Cloud records always require sign-in. Guests use device
                  storage.
                </small>
              </>
            ) : tab === "Firms" || tab === "Depots" ? (
              <>
                {cfg[group].map((entry, i) => (
                  <div key={i} className="accountRow">
                    {Object.entries(entry).map(([k, v]) =>
                      k === "id" ? null : (
                        <label key={k}>
                          {k.replaceAll("_", " ")}
                          <input
                            required
                            disabled={
                              k === "code" && i < settings.depots.length
                            }
                            value={v}
                            onChange={(e) =>
                              configure({
                                ...cfg,
                                [group]: cfg[group].map((x, j) =>
                                  i === j ? { ...x, [k]: e.target.value } : x,
                                ),
                              })
                            }
                          />
                        </label>
                      ),
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          await ask(
                            "Remove entry?",
                            "Existing records may refer to this entry.",
                            "Remove",
                          )
                        )
                          configure({
                            ...cfg,
                            [group]: cfg[group].filter((_, j) => i !== j),
                          });
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    configure({
                      ...cfg,
                      [group]: [
                        ...cfg[group],
                        Object.fromEntries(
                          Object.keys(settings[group][0]).map((k) => [
                            k,
                            k === "id" ? crypto.randomUUID() : "",
                          ]),
                        ),
                      ],
                    })
                  }
                >
                  Add {tab === "Firms" ? "firm" : "depot"}
                </button>
              </>
            ) : (
              <>
                {tab === "Setup" && (
                  <>
                    <label>
                      Private setup key
                      <input
                        name="key"
                        type="password"
                        defaultValue={key}
                        required
                      />
                    </label>
                    <label>
                      Temporary password
                      <input type="password" name="temporary" required />
                    </label>
                  </>
                )}
                {tab !== "Profile" && (
                  <label>
                    Username
                    <input
                      required
                      name="username"
                      readOnly={tab === "Setup"}
                      defaultValue={tab === "Setup" ? "admin" : ""}
                      autoComplete="username"
                    />
                  </label>
                )}
                {tab !== "Sign in" && (
                  <label>
                    Email
                    <input
                      required
                      name="email"
                      type="email"
                      defaultValue={me?.email}
                    />
                  </label>
                )}
                {tab === "Profile" && (
                  <label>
                    Current password
                    <input type="password" required name="current" />
                  </label>
                )}
                <label>
                  {tab === "Sign in"
                    ? "Password"
                    : "New password · 4+ characters"}
                  <input
                    name="password"
                    required
                    autoComplete={
                      tab === "Sign in" ? "current-password" : "new-password"
                    }
                    type="password"
                    minLength={tab === "Sign in" ? 1 : 4}
                  />
                </label>
                {tab !== "Profile" &&
                  (tab !== "Sign in" || settings.google) &&
                  depots}
              </>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Working…"
                : tab === "Sign in" || tab === "Register"
                  ? tab
                  : tab === "Setup"
                    ? "Activate admin"
                    : "Save"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
