import React, { useEffect, useState, useRef } from "react";
import { create } from "zustand";
import { session, api } from "../cloud/client";
import { patch, useStore } from "../store";
import { routeChange, samples } from "../model";
import { Entry, norm, suggest, stations } from "./engine";
import "./pair.css";
export const useDictionary = create<{
  rows: Entry[];
  codes: string[][];
  enabled: boolean;
  message: string;
}>(() => ({ rows: [], codes: [], enabled: true, message: "" }));
const update = useDictionary.setState;
let started = false,
  queue = Promise.resolve();
export function sync(body?: object) {
  if (!session?.me) return;
  queue = queue
    .then(async () => {
      update({ message: body ? "Saving spelling…" : "" });
      const rows = await api<Entry[]>("dictionary", body);
      update({ rows, message: body ? "Dictionary saved" : "" });
    })
    .catch(() =>
      update({
        message: body
          ? "Dictionary save failed. Check connection or entry."
          : "Cloud dictionary unavailable",
      }),
    );
}
function init() {
  if (started) return;
  started = true;
  update({
    enabled: localStorage.getItem("autoHindi:" + session?.me?.id) !== "off",
  });
  sync();
  fetch("./rail-stations.json")
    .then((r) => r.json())
    .then((codes) => update({ codes }))
    .catch(() => update({ message: "Station list offline" }));
}
export function HindiSwitch() {
  const { enabled, message } = useDictionary();
  useEffect(init, []);
  return (
    <div className="hiSwitch">
      {session?.settings.autoHindi !== false && (
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={() => {
              localStorage.setItem(
                "autoHindi:" + session?.me?.id,
                enabled ? "off" : "on",
              );
              update({ enabled: !enabled });
            }}
          />{" "}
          Auto Hindi
        </label>
      )}
      <small role="status">{message}</small>
    </div>
  );
}
export function HindiPair({
  row = 0,
  i = 0,
  type = "route",
}: {
  row?: number;
  i?: number;
  type?: "route" | "head" | "general";
}) {
  useEffect(init, []);
  const { p } = useStore(),
    { rows, codes, enabled } = useDictionary(),
    [focus, setFocus] = useState(false),
    dirty = useRef(false);
  if (row > 1 && i === 2) {
    row--;
    i = 4;
  }
  const key = type === "route" ? row + "-" + i : type;
  const source =
    type === "head"
      ? p.auto
        ? [2, 3].map((k) =>
            [p.routes[0][k], p.routes[0][k + 2]].filter(Boolean).join(" - "),
          )
        : p.head
      : type === "general"
        ? p.general
        : p.routes[row];
  const hi = source[i] || "",
    en = source[i + 1] || "",
    meta = p.hindiFields?.[key];
  const kind =
    type !== "route"
      ? "text"
      : i < 6
        ? "station"
        : row && i === 6
          ? "badge"
          : "train";
  const label =
    type === "general"
      ? "Board"
      : type === "head"
        ? "Heading"
        : i === 2
          ? "From"
          : i === 4
            ? "To"
            : i === 8
              ? "Title"
              : kind === "badge"
                ? "Short badge"
                : "Name";
  const active = enabled && session?.settings.autoHindi !== false;
  const memory = rows
    .filter((x) => x.scope === session?.me?.id)
    .concat(rows.filter((x) => x.scope === "global"));
  const sample =
    type === "general"
      ? en === "UNRESERVED" && hi === "अनारक्षित"
      : type === "route" &&
        samples[row]?.[i] === hi &&
        samples[row]?.[i + 1] === en;
  const manual = meta && meta.hindi === hi ? meta.manual : !!hi && !sample;
  const proposal = suggest(en, kind, memory);
  function change(english: string, hindi?: string, lock = false) {
    const keep = hindi === undefined && (!active || manual);
    const value = hindi ?? (keep ? hi : suggest(english, kind, memory).value);
    const hindiFields = {
      ...p.hindiFields,
      [key]: {
        english: keep ? (meta?.english ?? en) : english,
        hindi: value,
        manual: lock || !!(keep && hi),
      },
    };
    if (type === "head")
      return patch({ head: [value, english], auto: false, hindiFields });
    if (type === "general")
      return patch({ general: [value, english], hindiFields });
    const routes = routeChange(
      { ...p, routes: routeChange(p, row, i, value) },
      row,
      i + 1,
      english,
    );
    if (row && i === 8 && !p.hindiFields?.[row + "-6"]?.manual) {
      for (const k of [8, 9])
        if (!source[k - 2] || source[k - 2] === source[k])
          routes[row][k - 2] = routes[row][k];
      if (routes[row][6] === value && routes[row][7] === english)
        hindiFields[row + "-6"] = { ...hindiFields[key] };
    }
    patch({ routes, hindiFields });
  }
  const q = norm(en),
    matches = new Map<string, string>();
  if (
    focus &&
    kind === "station" &&
    q &&
    !memory
      .concat(stations)
      .some((x) => x.kind === "station" && norm(x.english) === q)
  ) {
    const all = [...memory.filter((x) => x.kind === "station"), ...stations]
      .map((x) => [x.code, x.english])
      .concat(codes);
    for (const [code, name] of all)
      if (code === q && !matches.has(code)) matches.set(code, name);
    for (const [code, name] of all) {
      if (matches.size >= 6) break;
      if (
        (code.startsWith(q) || norm(name).startsWith(q)) &&
        !matches.has(code)
      )
        matches.set(code, name);
    }
  }
  return (
    <div className="hiPair">
      <label>
        {label} · English
        <input
          value={en}
          autoComplete="off"
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setFocus(false);
            if (e.key === "Enter" && focus && matches.has(q)) {
              e.preventDefault();
              change(matches.get(q)!);
              setFocus(false);
            }
          }}
          onChange={(e) => {
            setFocus(true);
            change(e.target.value);
          }}
        />
      </label>
      {!!matches.size && (
        <div className="hiList">
          {Array.from(matches, ([code, name]) => (
            <button
              type="button"
              key={code}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                change(name);
                setFocus(false);
              }}
            >
              <b>{code}</b> {name}
            </button>
          ))}
        </div>
      )}
      <label>
        {label} · हिन्दी
        <input
          lang="hi"
          value={hi}
          onChange={(e) => {
            dirty.current = true;
            change(en, e.target.value, true);
          }}
          onBlur={() => {
            if (!dirty.current) return;
            dirty.current = false;
            if (q && /[ऀ-ॿ]/.test(hi))
              sync({
                action: "learn",
                entries: [{ kind, english: q, hindi: hi }],
              });
          }}
        />
      </label>
      {active && manual && /^[a-z ]+$/i.test(hi) && hi.trim() && (
        <small>
          <button
            type="button"
            onClick={() => {
              const v = suggest(hi, kind, memory).value;
              change(en, v, true);
              if (q && /[ऀ-ॿ]/.test(v))
                sync({
                  action: "learn",
                  entries: [{ kind, english: q, hindi: v }],
                });
            }}
          >
            हिन्दी · {suggest(hi, kind, memory).value}
          </button>
        </small>
      )}{" "}
      {active && q && (
        <small>
          {manual
            ? "Manual"
            : proposal.guess
              ? "Suggested · check spelling"
              : "Auto"}{" "}
          {proposal.value !== hi && (
            <button type="button" onClick={() => change(en, proposal.value)}>
              Use {proposal.value}
            </button>
          )}
        </small>
      )}
    </div>
  );
}
