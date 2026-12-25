import { physical } from "../engine/dimensions";
import React from "react";
import { names, modes, sides, height, title, Project } from "../model";
import { patch, state, useStore } from "../store";
export type Item = {
  owner?: Project;
  id: string;
  m: number;
  s: number;
  label: string;
  w: number;
  h: number;
  base: number;
  code?: string;
  number?: string;
  simple?: boolean;
};
export const choice = (p: Project, id: string, base = 1) =>
  p.selection[id] ?? { on: !id.startsWith("6-"), qty: base };
export function pick(
  id: string,
  value: Partial<Project["selection"][string]>,
  base = 1,
) {
  const { p } = state();
  const m = Number(id.split("-")[0]);
  const linked =
    value.qty && p.linkedQty.includes(m)
      ? Object.fromEntries(
          catalog(p)
            .filter((i) => i.m === m)
            .map((i) => [
              i.id,
              { ...choice(p, i.id, i.base), qty: value.qty! },
            ]),
        )
      : {};
  patch({
    selection: {
      ...p.selection,
      ...linked,
      [id]: { ...choice(p, id, base), ...value },
    },
  });
}
export function Pick({ id, base = 1 }: { id: string; base?: number }) {
  const v = choice(
    useStore((s) => s.p),
    id,
    base,
  );
  return (
    <div className="pick">
      <input
        type="checkbox"
        data-tip="Include in export"
        aria-label="Include in export"
        checked={v.on}
        onChange={(e) => pick(id, { on: e.target.checked }, base)}
      />
      <input
        type="number"
        min="1"
        max="999"
        data-tip="Quantity"
        aria-label="Quantity"
        value={v.qty}
        onChange={(e) =>
          pick(
            id,
            { qty: Math.max(1, Math.min(999, Math.floor(+e.target.value))) },
            base,
          )
        }
      />
    </div>
  );
}
export function catalog(p: Project) {
  const all: Item[] = [];
  for (const m of modes(p.link)) {
    if (m !== 7) {
      for (const s of sides(p, m))
        all.push({
          m,
          s,
          id: m + "-" + s,
          label: m === 6 ? title(m, s) : names[m] + " · " + title(m, s),
          ...physical(m),
          base: 1,
        });
      continue;
    }
    const c = p.coach;
    for (const r of c.series)
      for (let i = r.from; i <= (r.single ? r.from : r.to); i++) {
        for (const simple of c.style === "both"
          ? [false, true]
          : [c.style === "simple"]) {
          const id = "7-" + r.id + "-" + i + "-" + Number(simple);
          const code = p.selection[id]?.custom ?? r.prefix.trim(),
            num = r.single ? "" : (p.selection[id]?.customNumber ?? String(i));
          all.push({
            m,
            s: 0,
            id,
            label:
              [code, num].filter(Boolean).join("-") +
              " · " +
              (simple ? "Simple" : "Triangular"),
            w: c.width,
            h: c.height,
            base: r.qty,
            code,
            number: num,
            simple,
          });
        }
      }
  }
  const rank = (v: Item) => {
    const idx = p.order.indexOf(v.m);
    return idx < 0 ? 100 : idx;
  };
  const seq = (i: Item) =>
    p.sequence.indexOf(i.id) < 0 ? Infinity : p.sequence.indexOf(i.id);
  return all.sort((a, b) => rank(a) - rank(b) || seq(a) - seq(b));
}
