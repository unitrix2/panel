import { sync } from "../cloud/sync";
import { canExport } from "../cloud/pdf";
import { cloud } from "../cloud/client";
import { ShieldCheck } from "lucide-react";
import { api, session } from "../cloud/client";
import { activate, route, split } from "./demand/orders";
import {
  archive,
  snapshot,
  description as trainDescription,
} from "../cloud/archive";
import { meta, trains, selected as selectionFor } from "./demand/orders";
import { demandSheet } from "./demand/letter";
import { withProgress } from "./ExportProgress";
import { Select, Colour, notice } from "../Dialogs";
import { Filename } from "./Filename";
import { Proof, defaults, pages, Settings } from "./sheets";

import React, { useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  Download,
  X,
  Eye,
  SlidersHorizontal,
} from "lucide-react";
import { catalog, choice } from "./catalog";
import { useStore } from "../store";
import { Check } from "../controls";
import { modes, names } from "../model";
import { generate, Format } from "./output";

export function ExportCenter({
  close,
  initial,
  source,
  projectIds,
  demand,
}: {
  demand: () => void;
  projectIds?: string[];
  source?: import("../cloud/archive").Snapshot;
  initial: boolean;
  close: () => void;
}) {
  const store = useStore();
  const { p: original, mode } = source ?? store;
  const [p, updateCopy] = useState(() => {
    const me = session?.me;
    const info = meta(original);
    const depot = me && me.role !== "owner" ? me.depot : info.depot;
    const firm =
      session?.settings.contracts?.[depot]?.firm ??
      (depot !== info.depot ? session!.settings.firms[0].id : info.firm);
    return { ...original, demand: { ...info, depot, firm } } as typeof original;
  });
  const patch = (change: Partial<typeof p>) =>
    updateCopy((prev) => ({ ...prev, ...change }));
  const formats = (
    ["Combined PDF", "Separate PDFs", "PNG", "SVG"] as Format[]
  ).filter((f) => canExport(f === "PNG" ? "png" : f === "SVG" ? "svg" : "pdf"));
  const [signed, sign] = useState(false);
  const [format, choose] = useState<Format>(
      formats.find((t) => t === localStorage.getItem("railFormat")) ??
        formats[0] ??
        "Combined PDF",
    ),
    [actual, physical] = useState(p.printPreset?.actual ?? false),
    [repeat, copies] = useState(p.printPreset?.repeat ?? false),
    [cfg, configure] = useState<Settings>(() => ({
      ...defaults,
      ...JSON.parse(localStorage.getItem("sheetConfig") || "{}"),
      ...p.printPreset,
    })),
    [busy, working] = useState(false),
    [preview, see] = useState(initial);
  function update(v: Partial<Settings>) {
    const next = { ...cfg, ...v };
    configure(next);
    patch({ printPreset: { ...next, actual, repeat } });
  }
  function move(id: string, d: number) {
    const ids = all.map((i) => i.id);
    const index = ids.indexOf(id);
    ids.splice(index + d, 0, ...ids.splice(index, 1));
    patch({ sequence: ids });
  }
  const number = (
    key: "w" | "h" | "font" | "margin" | "gap" | "coachRows" | "coachCols",
    name: string,
    min: number,
    max: number,
  ) => (
    <label className="line">
      {name}
      <input
        type="number"
        key={key}
        min={min}
        max={max}
        defaultValue={cfg[key]}
        onChange={(e) => {
          if (e.target.validity.valid && e.target.value)
            update({ [key]: +e.target.value });
        }}
        onBlur={(e) => (e.target.value = String(cfg[key]))}
      />
    </label>
  );
  const all = catalog(p),
    selected = all.filter((i) => choice(p, i.id, i.base).on),
    groups = [...new Set(all.map((i) => i.m))];
  const [custom, rename] = useState(
    p.batch?.length ? "Train batch " + meta(p).date : "",
  );
  const batch = trains(p),
    multi = batch.length > 1,
    d = meta(p);
  const include = format === "Combined PDF" && d.include && canExport("letter");
  const { sheet, error } = include
    ? demandSheet(p, signed)
    : { sheet: undefined, error: "" };
  const cover = sheet ? [sheet] : [];
  const sets = batch.map((owner, k) => {
    const items = selectionFor(owner);
    const prefix = multi ? "T" + (k + 1) + " · " : "";
    return { owner, items, prefix };
  });
  const docs = [
    ...cover,
    ...sets.flatMap(({ owner, items, prefix }) =>
      pages(items, cfg).map((s) => ({
        ...s,
        id: prefix + s.id,
        label: prefix + s.label,
        owner,
      })),
    ),
  ];
  const actualItems = sets.flatMap(({ owner, items, prefix }) =>
    items.map((i) => ({ ...i, label: prefix + i.label, owner })),
  );
  const entries = actual ? [...cover, ...actualItems] : docs;
  const proofs = actual
    ? [
        ...cover,
        ...actualItems.map((item) => ({
          ...item,
          id: item.label + item.id,
          settings: cfg,
          cells: [{ item, x: 0, y: 0, w: item.w, h: item.h, font: 0 }],
        })),
      ]
    : docs;
  const pieces = actualItems.reduce(
    (s, i) => s + choice(i.owner, i.id, i.base).qty,
    0,
  );
  const zip =
    format !== "Combined PDF" &&
    (entries.length > 1 ||
      (actual && repeat && !format.includes("PDF") && pieces > 1));
  const extension = zip
    ? "zip"
    : format.includes("PDF")
      ? "pdf"
      : format.toLowerCase();
  const description =
    !zip && entries.length === 1 && (actual || format !== "Combined PDF")
      ? entries[0].label
      : "";
  const totals = actualItems.reduce(
    (t, i) => {
      const [n, w] = split(i.owner, i);
      t.n += n;
      t.w += w;
      t.area += (i.w * i.h * (n + w)) / 92903.04;
      t.bill += (i.w * i.h * n) / 92903.04;
      return t;
    },
    { n: 0, w: 0, area: 0, bill: 0 },
  );
  const contract = session?.settings.contracts?.[d.depot];
  const estimate = contract?.rate
    ? " · ₹" +
      (totals.bill * contract.rate * (1 + contract.gst / 100)).toFixed(2)
    : "";
  const stats =
    "New " +
    totals.n +
    " · Warranty " +
    totals.w +
    " · " +
    totals.area.toFixed(2) +
    " sq ft" +
    estimate;
  const coaches = actualItems.filter((i) => i.m === 7).length,
    capacity = cfg.coachCols * cfg.coachRows,
    coachPages = sets.reduce(
      (n, s) =>
        n + Math.ceil(s.items.filter((i) => i.m === 7).length / capacity),
      0,
    );
  const presets = ["All", "Destination", "Panel", "Coach", "Clear"];
  function preset(n: number) {
    const selection = { ...p.selection };
    for (const i of all)
      selection[i.id] = {
        ...choice(p, i.id, i.base),
        on: n === 0 || modes(p.link)[[0, 0, 1, 4, -1][n]] === i.m,
      };
    patch({ selection });
  }
  function shift(i: number, d: number) {
    const order = [...groups];
    order.splice(i + d, 0, ...order.splice(i, 1));
    patch({ order });
  }
  function adjust(i: import("./catalog").Item, changes: any, force = false) {
    const selection = { ...p.selection };
    for (const item of all) {
      if (
        item.id !== i.id &&
        !(changes.qty && item.m === i.m && (force || p.linkedQty.includes(i.m)))
      )
        continue;
      const c = { ...choice(p, item.id, item.base), ...changes };
      if (c.warrantyQty != null) c.warrantyQty = Math.min(c.qty, c.warrantyQty);
      selection[item.id] = c;
    }
    patch({ selection });
  }
  async function start() {
    working(true);
    try {
      localStorage.setItem("railFormat", format);
      await withProgress(format, (progress, signal) =>
        generate(
          p,
          entries,
          format,
          actual && repeat,
          actual && cfg.labels,
          custom,
          progress,
          signal,
        ).then(async () => {
          if (session?.me) {
            try {
              const grouped = new Map<string, string[]>();
              sets.forEach(({ owner, items, prefix }, index) => {
                const id =
                  projectIds?.[index] ??
                  (!source ? sync.getState().head?.id : undefined);
                if (!id || !items.length) return;
                grouped.set(id, [
                  ...(grouped.get(id) ?? []),
                  ...items.map(
                    (i) =>
                      prefix +
                      i.label +
                      " · New / Warranty " +
                      split(owner, i).join(" / "),
                  ),
                ]);
              });
              await api("exportLog", {
                projects: [...grouped].map(([id, lines]) => ({
                  id,
                  detail: lines.join("\n"),
                })),
                format,
                detail: [
                  trainDescription(p),
                  d.date,
                  stats,
                  include ? "Demand included" : "Boards",
                  ...actualItems.map(
                    (i) =>
                      i.label +
                      " · New / Warranty " +
                      split(i.owner, i).join(" / "),
                  ),
                ].join("\n"),
              });
            } catch {
              throw Error("Downloaded. Activity log unavailable.");
            }
          } else if (format === "Combined PDF") {
            try {
              await archive(
                custom.trim() || trainDescription(p),
                snapshot(p, mode, cfg, actual, repeat),
                "order",
                p.repeatSource,
              );
            } catch (e) {
              throw Error(
                "PDF downloaded, but order history could not be saved. " +
                  String(e),
              );
            }
          }
        }),
      );
    } catch (e) {
      notice(String(e));
    } finally {
      working(false);
    }
  }
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <div className={"exportBox " + (preview ? "viewing" : "")}>
        <div className="line">
          <h2>{preview ? "Print preview" : "Export centre"}</h2>
          <span className="grow" />
          <button disabled={!!busy} onClick={() => see(!preview)}>
            {preview ? <SlidersHorizontal /> : <Eye />}
            {preview ? "Selection" : "Preview"}
          </button>
          <button disabled={!!busy} aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="exportBody">
          {preview ? (
            <Proof p={p} docs={proofs} />
          ) : (
            <fieldset disabled={!!busy}>
              <small>Only for this export · Saved design stays unchanged</small>
              {multi && (
                <Select
                  value={String(p.position ?? 0)}
                  onChange={(e) =>
                    updateCopy(activate(p, batch, +e.target.value))
                  }
                >
                  {batch.map((t, i) => (
                    <option value={String(i)} key={i}>
                      Train {i + 1} · {route(t).numbers}
                    </option>
                  ))}
                </Select>
              )}
              <div className="line">
                {presets.map((t, i) => (
                  <button key={t} onClick={() => preset(i)}>
                    {t}
                  </button>
                ))}
              </div>
              {groups.map((m, n) => (
                <div className="exportGroup" key={m}>
                  <div className="line">
                    <b>{names[m]}</b>
                    <span className="grow" />
                    <button disabled={!n} onClick={() => shift(n, -1)}>
                      <ArrowUp />
                    </button>
                    <button
                      disabled={n === groups.length - 1}
                      onClick={() => shift(n, 1)}
                    >
                      <ArrowDown />
                    </button>
                  </div>
                  <Check
                    label="Same quantity"
                    value={p.linkedQty.includes(m)}
                    on={(v) => {
                      patch({
                        linkedQty: v
                          ? [...p.linkedQty, m]
                          : p.linkedQty.filter((x) => x !== m),
                      });
                      if (v) {
                        const i = all.find((i) => i.m === m)!;
                        adjust(i, { qty: choice(p, i.id, i.base).qty }, true);
                      }
                    }}
                  />
                  {all
                    .filter((i) => i.m === m)
                    .map((i, j, arr) => (
                      <div className="line" key={i.id}>
                        <button
                          aria-label="Move up"
                          disabled={!j}
                          onClick={() => move(i.id, -1)}
                        >
                          <ArrowUp />
                        </button>
                        <button
                          aria-label="Move down"
                          disabled={j === arr.length - 1}
                          onClick={() => move(i.id, 1)}
                        >
                          <ArrowDown />
                        </button>
                        <span className="grow">{i.label}</span>
                        {(() => {
                          const c = choice(p, i.id, i.base),
                            [n, w] = split(p, i);
                          return (
                            <div className="exportQty">
                              <input
                                type="checkbox"
                                aria-label="Include in export"
                                checked={c.on}
                                onChange={(e) =>
                                  adjust(i, { on: e.target.checked })
                                }
                              />
                              <label>
                                Qty
                                <input
                                  type="number"
                                  aria-label="Quantity"
                                  min="1"
                                  max="999"
                                  value={c.qty}
                                  onChange={(e) =>
                                    adjust(i, {
                                      qty: Math.max(
                                        1,
                                        Math.min(
                                          999,
                                          Math.trunc(+e.target.value),
                                        ),
                                      ),
                                    })
                                  }
                                />
                              </label>
                              <button
                                type="button"
                                aria-label="Toggle full warranty"
                                onClick={() =>
                                  adjust(i, {
                                    warranty: w !== c.qty,
                                    warrantyQty: undefined,
                                  })
                                }
                              >
                                New {n}
                              </button>
                              <label>
                                Warranty
                                <input
                                  type="number"
                                  min="0"
                                  max={c.qty}
                                  value={w}
                                  onChange={(e) =>
                                    adjust(i, {
                                      warrantyQty: Math.max(
                                        0,
                                        Math.min(
                                          c.qty,
                                          Math.trunc(+e.target.value),
                                        ),
                                      ),
                                    })
                                  }
                                />
                              </label>
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                </div>
              ))}
            </fieldset>
          )}
          <fieldset disabled={!!busy}>
            <h3>Output</h3>
            <small>{stats}</small>
            <label className="line">
              Date
              <input
                value={d.date}
                onChange={(e) =>
                  patch({ demand: { ...d, date: e.target.value } })
                }
              />
            </label>
            <label className="line">
              Reference
              <input
                value={d.ref}
                onChange={(e) =>
                  patch({ demand: { ...d, ref: e.target.value } })
                }
              />
            </label>
            <button onClick={demand}>
              Demand letter · {batch.length} train{multi ? "s" : ""}
            </button>
            {multi && (
              <small>
                Editing train {(p.position ?? 0) + 1}. All selected trains
                export together.
              </small>
            )}
            {include &&
              session?.me?.role === "owner" &&
              session.settings.letter?.signature && (
                <Check
                  label="Include signature on this letter"
                  value={signed}
                  on={sign}
                />
              )}
            {format === "Combined PDF" && canExport("letter") && (
              <Check
                label="Include demand letter"
                value={d.include}
                on={(include) => patch({ demand: { ...d, include } })}
              />
            )}
            {error && <small role="alert">{error}</small>}
            <Select
              value={format}
              onChange={(e) => choose(e.target.value as Format)}
            >
              {formats.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
            {cloud && format.includes("PDF") && (
              <small className="line">
                <ShieldCheck />
                Protected PDF · Printing allowed
              </small>
            )}
            {!formats.length && <small>Export disabled by administrator</small>}
            {!!entries.length && (
              <Filename
                p={p}
                label={description}
                extension={extension}
                value={custom}
                change={rename}
              />
            )}
            <div className="tabs">
              <button
                className={!actual ? "active" : ""}
                onClick={() => {
                  physical(false);
                  patch({ printPreset: { ...cfg, actual: false, repeat } });
                }}
              >
                Grouped pages
              </button>
              <button
                className={actual ? "active" : ""}
                onClick={() => {
                  physical(true);
                  patch({ printPreset: { ...cfg, actual: true, repeat } });
                }}
              >
                Actual size
              </button>
            </div>
            {actual ? (
              <>
                <Check
                  label="Repeat copies"
                  value={repeat}
                  on={(v) => {
                    copies(v);
                    patch({ printPreset: { ...cfg, repeat: v, actual } });
                  }}
                />
                <p>
                  One artwork per file or PDF page. Panel 48 × 18 in · Strips
                  120 × 15 cm · Coach {p.coach.width / 10} ×{" "}
                  {p.coach.height / 10} cm.
                </p>
              </>
            ) : (
              <>
                <label>
                  Paper
                  <Select
                    value={cfg.paper}
                    onChange={(e) => update({ paper: e.target.value })}
                  >
                    {["A4", "A3", "Custom"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Select>
                </label>
                {cfg.paper === "Custom" && (
                  <>
                    {number("w", "Width (mm)", 60, 1200)}
                    {number("h", "Height (mm)", 60, 1200)}
                  </>
                )}
                <Check
                  label="Landscape"
                  value={cfg.landscape}
                  on={(landscape) => update({ landscape })}
                />
                {coaches > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gap: 8,
                      padding: 12,
                      border: "1px solid var(--line)",
                      borderRadius: 12,
                    }}
                  >
                    <b>Coach layout</b>
                    <div className="tabs">
                      <button
                        className={!cfg.coachAuto ? "active" : ""}
                        onClick={() => update({ coachAuto: false })}
                      >
                        Fixed grid
                      </button>
                      <button
                        className={cfg.coachAuto ? "active" : ""}
                        onClick={() => update({ coachAuto: true })}
                      >
                        Auto fit
                      </button>
                    </div>
                    {!cfg.coachAuto && (
                      <>
                        {number("coachCols", "Columns", 1, 30)}
                        {number("coachRows", "Rows", 1, 40)}
                        <small>
                          {capacity} per page · {coaches} designs · {coachPages}{" "}
                          coach {coachPages === 1 ? "page" : "pages"}
                        </small>
                      </>
                    )}
                  </div>
                )}
                {number("margin", "Margin (mm)", 0, 50)}
                {number("gap", "Gap (mm)", 0, 40)}
                <Check
                  label="Show quantity"
                  value={cfg.labels}
                  on={(labels) => update({ labels })}
                />
                {cfg.labels && (
                  <>
                    <label>
                      Quantity format · {"{n}"} = count
                      <input
                        type="text"
                        maxLength={40}
                        value={cfg.caption}
                        onChange={(e) => update({ caption: e.target.value })}
                      />
                    </label>
                    {number("font", "Label size (mm)", 1, 12)}
                    <label className="line">
                      Label colour
                      <Colour
                        value={cfg.color}
                        onChange={(e) => update({ color: e.target.value })}
                      />
                    </label>
                  </>
                )}
                <small>
                  {docs.length} pages · Artwork scales to fit each group.
                </small>
              </>
            )}
            {preview && (
              <details open>
                <summary>Quantities</summary>
                {selected.map((i) => (
                  <div className="line" key={i.id}>
                    <span className="grow">{i.label}</span>
                    <input
                      type="number"
                      aria-label="Preview quantity"
                      min={1}
                      max={999}
                      value={choice(p, i.id, i.base).qty}
                      onChange={(e) =>
                        adjust(i, {
                          qty: Math.max(
                            1,
                            Math.min(999, Math.trunc(+e.target.value)),
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </details>
            )}
          </fieldset>
        </div>
        <div className="line">
          <b>
            {actualItems.length} designs · {pieces} pieces
          </b>
          <span className="grow" />
          <button
            disabled={busy || !pieces || !!error || !formats.length}
            className="primary"
            onClick={start}
          >
            <Download />
            {busy ? "Exporting…" : "Export selected"}
          </button>
        </div>
      </div>
    </div>
  );
}
