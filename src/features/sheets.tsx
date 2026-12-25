import { notice, Select } from "../Dialogs";
import { artView, logicalHeight } from "../engine/dimensions";
import React, { useEffect, useState } from "react";
import { Project, reversePhotos, photoRenderKey, bgIndex } from "../model";
import { Item, choice } from "./catalog";
import { Artwork } from "../Board";
import { CoachArt } from "./Coach";
import { blend } from "../engine/blend";
export const defaults = {
  paper: "A4",
  coachRows: 8,
  coachCols: 5,
  coachAuto: false,
  w: 210,
  h: 297,
  landscape: false,
  margin: 10,
  gap: 6,
  font: 4,
  color: "#162344",
  caption: "Qty - {n} Nos.",
  labels: true,
};
export type Settings = typeof defaults;
type Cell = {
  item: Item;
  x: number;
  y: number;
  w: number;
  h: number;
  font: number;
};
export type Sheet = Item & {
  letter?: React.ReactNode;
  cells: Cell[];
  settings: Settings;
};
export function pages(items: Item[], cfg: Settings): Sheet[] {
  const [a, b] =
    cfg.paper === "Custom"
      ? [cfg.w, cfg.h]
      : cfg.paper === "A3"
        ? [297, 420]
        : [210, 297];
  const [w, h] = cfg.landscape ? [b, a] : [a, b];
  const margin = Math.min(cfg.margin, w / 4, h / 4),
    W = w - 2 * margin,
    H = h - 2 * margin;
  return ["Destination & names", "Panels", "Coaches"].flatMap((label, g) => {
    const group = items.filter(
      (i) => (i.m === 7 ? 2 : [1, 3].includes(i.m) ? 1 : 0) === g,
    );
    if (!group.length) return [];
    const n = group.length,
      aspect = group[0].w / group[0].h;
    const fixed = g === 2 && !cfg.coachAuto;
    function fit(cols: number) {
      const rows = fixed ? cfg.coachRows : Math.ceil(n / cols),
        gap = Math.min(cfg.gap, (W / cols) * 0.25, (H / rows) * 0.25);
      const cw = (W - gap * (cols - 1)) / cols,
        ch = (H - gap * (rows - 1)) / rows;
      const font = cfg.labels
        ? Math.min(
            cfg.font,
            ch * 0.18,
            cw / Math.max(9, cfg.caption.length * 0.75),
          )
        : 0;
      const width = Math.min(cw, (ch - font * 1.7) * aspect);
      return { width, cols, rows, gap, font };
    }
    let best = fit(fixed ? cfg.coachCols : 1);
    for (let c = 2; c <= (g === 2 && !fixed ? n : 1); c++) {
      const f = fit(c);
      if (f.width > best.width) best = f;
    }
    const { width, cols, rows, gap, font } = best,
      height = width / aspect,
      step = height + font * 1.7 + gap;
    const capacity = cols * rows,
      total = Math.ceil(n / capacity);
    return Array.from({ length: total }, (_, page) => {
      const batch = group.slice(page * capacity, (page + 1) * capacity);
      const usedRows = Math.ceil(batch.length / cols);
      const cells = batch.map((item, i) => {
        const row = Math.floor(i / cols),
          count = Math.min(cols, batch.length - row * cols);
        return {
          item,
          x: (w - count * (width + gap) + gap) / 2 + (i % cols) * (width + gap),
          y: (h - usedRows * step + gap) / 2 + row * step,
          w: width,
          h: height,
          font,
        };
      });
      return {
        id: "sheet-" + g + "-" + page,
        m: 7,
        s: 0,
        w,
        h,
        base: 1,
        label: total === 1 ? label : label + " " + (page + 1) + "/" + total,
        cells,
        settings: cfg,
      };
    });
  });
}
export async function photosFor(p: Project, items: Item[]) {
  const map: Record<string, string> = {};
  for (const i of items) {
    const k = photoRenderKey(p, i.m, i.s),
      bg = p.bg[bgIndex(p, i.m, i.s)];
    if (bg?.visible && bg.images.length && !map[k])
      map[k] = await blend(
        bg,
        i.m === 7 ? (1220 * i.h) / i.w : logicalHeight(i.m),
        reversePhotos(bg, i.m, i.s),
      );
  }
  return map;
}
export function SheetArt({
  p,
  page,
  photos,
}: {
  p: Project;
  page: Sheet;
  photos: Record<string, string>;
}) {
  if (page.letter) return <>{page.letter}</>;
  p = page.owner ?? p;
  const cfg = page.settings;
  return (
    <>
      <rect width={page.w} height={page.h} fill="white" />
      {page.cells.map(({ item: i, x, y, w, h, font }) => {
        const n = choice(p, i.id, i.base).qty;
        return (
          <g key={i.id}>
            <svg
              x={x}
              y={y}
              width={w}
              height={h}
              viewBox={artView(i.m, i.w, i.h)}
            >
              {i.m === 7 ? (
                <CoachArt p={p} item={i} photo={photos[bgIndex(p, 7, 0)]} />
              ) : (
                <Artwork
                  p={p}
                  m={i.m}
                  side={i.s}
                  photo={photos[photoRenderKey(p, i.m, i.s)] || ""}
                />
              )}
            </svg>
            {font > 0 && (
              <text
                x={x + w / 2}
                y={y + h + font * 1.22}
                textAnchor="middle"
                fontFamily="Arial"
                fontWeight="bold"
                fontSize={font}
                fill={cfg.color}
              >
                {cfg.caption.includes("{n}")
                  ? cfg.caption.replace("{n}", String(n))
                  : cfg.caption + " " + n}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}
export function Proof({ p, docs }: { p: Project; docs: Sheet[] }) {
  const [photos, set] = useState<Record<string, string>>({}),
    [zoom, scale] = useState(100),
    [index, view] = useState(0);
  const active = Math.min(index, docs.length - 1),
    doc = docs[active];
  useEffect(() => {
    let live = true;
    (doc
      ? photosFor(
          doc.owner ?? p,
          doc.cells.map((c) => c.item),
        )
      : Promise.resolve({})
    )
      .then((v) => {
        if (live) set(v);
      })
      .catch(() => {
        if (live) notice("Check background images");
      });
    return () => {
      live = false;
    };
  }, [p.bg, doc?.id, doc?.owner?.bg, doc?.cells.map((c) => c.item.id).join()]);
  const gesture = React.useRef({ x: 0, y: 0, d: 0, z: 100 });
  if (!doc) return <div>Select boards to preview</div>;
  return (
    <div className="paperPreview">
      <div className="line">
        {docs.length > 3 ? (
          <Select
            aria-label="Preview artwork"
            value={active}
            onChange={(e) => view(+e.target.value)}
          >
            {docs.map((d, j) => (
              <option key={d.id} value={j}>
                {j + 1} · {d.label}
              </option>
            ))}
          </Select>
        ) : (
          docs.map((d, j) => (
            <button
              key={d.id}
              className={j === active ? "active" : ""}
              onClick={() => view(j)}
            >
              {j + 1} · {d.label}
            </button>
          ))
        )}
        <span className="grow" />
        <button onClick={() => scale(Math.max(50, zoom - 25))}>−</button>
        <button onClick={() => scale(100)}>{zoom}%</button>
        <button onClick={() => scale(Math.min(400, zoom + 25))}>+</button>
      </div>
      <div
        className="paperView"
        key={doc.id}
        onTouchStart={(e) => {
          const a = e.touches[0],
            b = e.touches[1];
          gesture.current = {
            x: a.clientX,
            y: a.clientY,
            d: b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0,
            z: zoom,
          };
        }}
        onTouchMove={(e) => {
          const a = e.touches[0],
            b = e.touches[1],
            g = gesture.current;
          if (g.d && b)
            scale(
              Math.min(
                400,
                Math.max(
                  50,
                  Math.round(
                    (g.z *
                      Math.hypot(
                        a.clientX - b.clientX,
                        a.clientY - b.clientY,
                      )) /
                      g.d,
                  ),
                ),
              ),
            );
        }}
        onTouchEnd={(e) => {
          const g = gesture.current,
            a = e.changedTouches[0],
            dx = a.clientX - g.x;
          if (
            !g.d &&
            zoom <= 100 &&
            Math.abs(dx) > 65 &&
            Math.abs(a.clientY - g.y) < 45
          )
            view(
              Math.min(docs.length - 1, Math.max(0, active - Math.sign(dx))),
            );
        }}
      >
        <svg
          style={{
            width: `min(${zoom}cqw,${(zoom * doc.w) / doc.h}cqh)`,
            display: "block",
            margin: "auto",
          }}
          viewBox={`0 0 ${doc.w} ${doc.h}`}
        >
          <SheetArt p={p} page={doc} photos={photos} />
        </svg>
      </div>
    </div>
  );
}
