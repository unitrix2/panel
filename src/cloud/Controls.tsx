import React, { useEffect, useState } from "react";
import { Config, User, api, accountLabel, session } from "./client";
import { permissions, Power, rights } from "./rights";
import { Select } from "../Dialogs";
import { Head } from "./sync";
import {
  Database,
  Layers,
  Star,
  Building2,
  Users,
  Activity,
} from "lucide-react";
export function Overview() {
  const [records, set] = useState<Head[]>([]),
    [users, list] = useState<User[]>([]),
    [status, show] = useState("Checking database…");
  const s = session!;
  useEffect(() => {
    Promise.all([api("projects"), s.power.users ? api("users") : []])
      .then(([r, u]) => {
        set(r.filter((x: Head) => !x.deleted));
        list(u);
        show("Connected to Turso");
      })
      .catch((e) => show(String(e)));
  }, []);
  const counts = s.settings.depots.map(
    (d) => [d.code, records.filter((r) => r.depot === d.code).length] as const,
  );
  return (
    <div className="overview">
      <div className="line">
        <Database />
        {status} · {accountLabel(s.me)}
      </div>
      <div className="metrics">
        {[
          ["Projects", records.length, Layers],
          ["Masters", records.filter((r) => r.shared).length, Star],
          ["Depots", counts.length, Building2],
          ["Firms", s.settings.firms.length, Activity],
          ...(s.power.users
            ? [
                ["Users", users.length, Users],
                [
                  "Pending",
                  users.filter((u) => u.status === "pending").length,
                  Users,
                ],
              ]
            : []),
        ].map(([title, n, I]: any) => (
          <div key={title}>
            <I />
            <b>{n}</b>
            {title}
          </div>
        ))}
      </div>
      {Object.entries(s.settings.contracts || {}).map(([code, c]) => {
        if (!c.expiry) return null;
        const [d, m, y] = c.expiry.split("-").map(Number);
        const days = Math.ceil(
          (new Date(y, m - 1, d).getTime() - Date.now()) / 86400000,
        );
        return days <= 30 ? (
          <b role="alert" key={code}>
            {code} · Contract {days < 0 ? "expired" : "expires"} {c.expiry}
          </b>
        ) : null;
      })}
      <h3>Projects by depot</h3>
      {counts.map(([code, n]) => (
        <div className="line" key={code}>
          <b>{code}</b>
          <div className="bar">
            <div
              style={{
                width:
                  (100 * n) / Math.max(1, ...counts.map((x) => x[1])) + "%",
              }}
            />
          </div>
          {n}
        </div>
      ))}
      <h3>Recently updated</h3>
      {records.slice(0, 6).map((r) => (
        <div key={r.id} className="accountRow">
          <b>{r.name}</b>
          <small>
            {r.editor} · {r.depot} · v{r.rev}
          </small>
        </div>
      ))}
    </div>
  );
}
type Props = { cfg: Config; configure: (c: Config) => void; users: User[] };
export function Permissions({ cfg, configure, users }: Props) {
  const [id, select] = useState("user");
  const entries = users.filter((u) => u.role !== "owner"),
    role = entries.find((u) => u.id === id)?.role || id;
  const rules = cfg.rules || {},
    current = rules[id] || {},
    effective = rights({ id, role }, rules);
  return (
    <>
      <h3>Roles & individual overrides</h3>
      <Select value={id} onChange={(e) => select(e.target.value)}>
        {[
          <option key="user" value="user">
            Role · User
          </option>,
          <option key="admin" value="admin">
            Role · Admin
          </option>,
          ...entries.map((u) => (
            <option key={u.id} value={u.id}>
              {accountLabel(u)} · {u.role} · {u.depot}
            </option>
          )),
        ]}
      </Select>
      <small>
        Inherit uses the role or its default. Control Panel access is required
        for activity and user management. Super Admin retains all permissions.
      </small>
      {(Object.keys(permissions) as Power[]).map((key) => (
        <div className="permissionRow" key={key}>
          <b>{permissions[key]}</b>
          <small>{effective[key] ? "Allowed" : "Blocked"}</small>
          <div className="tabs">
            {["Inherit", "Allow", "Deny"].map((label, i) => (
              <button
                type="button"
                className={
                  current[key] === [undefined, true, false][i] ? "active" : ""
                }
                key={label}
                onClick={() => {
                  const next = { ...current };
                  if (i === 0) delete next[key];
                  else next[key] = i === 1;
                  configure({ ...cfg, rules: { ...rules, [id]: next } });
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
export function Contracts({ cfg, configure }: Props) {
  return (
    <>
      {cfg.depots.map((d) => {
        const c = cfg.contracts?.[d.code];
        function edit(
          changes: Partial<NonNullable<Config["contracts"]>[string]>,
        ) {
          const contracts = { ...cfg.contracts };
          if (changes.firm === "") delete contracts[d.code];
          else
            contracts[d.code] = {
              firm: cfg.firms[0].id,
              rate: 0,
              gst: 0,
              ...c,
              ...changes,
            };
          configure({ ...cfg, contracts });
        }
        return (
          <section className="accountRow" key={d.code}>
            <h3>
              {d.code} · {d.name}
            </h3>
            <Select
              value={c?.firm || ""}
              onChange={(e) => edit({ firm: e.target.value })}
            >
              {[
                <option value="" key="free">
                  All firms · existing rates
                </option>,
                ...cfg.firms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                )),
              ]}
            </Select>
            {c && (
              <>
                <small>
                  {cfg.firms.find((f) => f.id === c.firm)?.contract_no}
                </small>
                <label>
                  Rate per sq ft · 0 keeps existing item rates
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={c.rate}
                    onChange={(e) => edit({ rate: +e.target.value })}
                  />
                </label>
                <label>
                  GST added (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={c.gst}
                    onChange={(e) => edit({ gst: +e.target.value })}
                  />
                </label>
                <label>
                  Contract expiry
                  <input
                    placeholder="DD-MM-YYYY"
                    pattern="[0-9]{2}-[0-9]{2}-[0-9]{4}"
                    value={c.expiry || ""}
                    onChange={(e) => edit({ expiry: e.target.value })}
                  />
                </label>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

export function Defaults({ cfg, configure }: Props) {
  const d = cfg.defaults ?? {
    ink: "#1b155f",
    border: 2,
    opacity: 18,
    heading: "Demand for Supply and Pasting of Panel and Destination Boards",
  };
  const edit = (values: Partial<typeof d>) =>
    configure({ ...cfg, defaults: { ...d, ...values } });
  return (
    <>
      <h3>New train defaults</h3>
      <Select
        aria-label="Default panel footer"
        value={cfg.footerDefault?.name ?? ""}
        onChange={(e) =>
          configure({
            ...cfg,
            footerDefault: session?.footers?.find(
              (f) => f.name === e.target.value,
            ),
          })
        }
      >
        <option value="">Keep current panel footer</option>
        {cfg.footerDefault &&
          !session?.footers?.some(
            (f) => f.name === cfg.footerDefault?.name,
          ) && (
            <option value={cfg.footerDefault.name}>
              {cfg.footerDefault.name}
            </option>
          )}
        {session?.footers?.map((f) => (
          <option key={f.name} value={f.name}>
            Footer · {f.name}
          </option>
        ))}
      </Select>
      <small>
        Save a panel footer in Style first. The selected copy applies to new
        trains for everyone.
      </small>
      <small>
        Existing designs keep their artwork. The letter heading applies to all
        new exports.
      </small>
      <label>
        Ink colour
        <input
          type="color"
          value={d.ink}
          onChange={(e) => edit({ ink: e.target.value })}
        />
      </label>
      <label>
        Border
        <input
          type="number"
          min="0"
          max="20"
          value={d.border}
          onChange={(e) => edit({ border: +e.target.value })}
        />
      </label>
      <label>
        Photo opacity · {d.opacity}%
        <input
          type="range"
          min="0"
          max="100"
          value={d.opacity}
          onChange={(e) => edit({ opacity: +e.target.value })}
        />
      </label>
      <label>
        Demand heading
        <input
          required
          maxLength={110}
          value={d.heading}
          onChange={(e) => edit({ heading: e.target.value })}
        />
      </label>
      <div
        style={{
          padding: 18,
          textAlign: "center",
          background: "white",
          border: d.border + "px solid " + d.ink,
          color: d.ink,
        }}
      >
        <b>{d.heading}</b>
      </div>
      <button
        type="button"
        onClick={() => configure({ ...cfg, defaults: undefined })}
      >
        Reset defaults
      </button>
    </>
  );
}
