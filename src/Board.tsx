import { sync } from "./cloud/sync";
import { split } from "./features/demand/orders";
import { canExport, checkExport } from "./cloud/pdf";
import { session, api } from "./cloud/client";
import { description as cloudDescription } from "./cloud/archive";
import { OrderSwitch } from "./features/demand/OrderSwitch";
import { PanelFooter } from "./features/PanelFooter";
import { withProgress } from "./features/ExportProgress";
import { notice } from "./Dialogs";
import { panel } from "./engine/dimensions";
import { filenames } from "./engine/filename";
import { Filename } from "./features/Filename";
import { Pencil } from "lucide-react";
import { ImagePlus, Download } from "lucide-react";
import { title as sideTitle, names } from "./model";
import { Pick } from "./features/catalog";
import React, { useEffect, useRef, useState } from "react";
import {
  reversePhotos,
  bgIndex,
  clamp,
  height,
  key,
  Part,
  Project,
  Style,
} from "./model";
import { layout, typography } from "./engine/layout";
import { blend } from "./engine/blend";
import { exportBoard } from "./engine/export";
import { change } from "./engine/edit";
import { patch, set, state, useStore } from "./store";
export function artwork(a: Part, p: Project, b: Style) {
  const color = b.color ?? (a.white ? "#ffffff" : p.ink),
    w = b.width ?? a.w,
    h = b.height ?? a.h;
  switch (a.kind) {
    case "text": {
      const t = typography(a, p, b),
        fit = t.natural > 0 ? t.length / t.natural : 1;
      return (
        <text
          textAnchor={b.align ?? "middle"}
          fontFamily={t.font + ", Arial, sans-serif"}
          fontWeight={t.weight}
          fontSize={t.size}
          letterSpacing={b.spacing || 0}
          fill={color}
          transform={"scale(" + fit + " " + (b.height ?? 100) / 100 + ")"}
        >
          {t.value || "—"}
        </text>
      );
    }
    case "arrow": {
      const k = b.head ?? w * 0.16,
        q = b.weight ?? h * 0.2,
        g = (b.gap ?? h * 0.14) / 2;
      return (
        <g fill={color}>
          {[0, 180].map((angle) => (
            <path
              key={angle}
              transform={"rotate(" + angle + ")"}
              d={[
                "M",
                -w / 2,
                -g,
                "H",
                w / 2,
                "L",
                w / 2 - k,
                -h / 2 - g,
                "V",
                -g - q,
                "H",
                -w / 2,
                "Z",
              ].join(" ")}
            />
          ))}
        </g>
      );
    }
    case "badge": {
      const r = Math.min(b.radius ?? 25, h, w);
      return (
        <path
          transform={"translate(" + -w / 2 + " " + -h / 2 + ")"}
          fill={color}
          d={[
            "M",
            0,
            h,
            "V",
            r,
            "Q 0 0",
            r,
            0,
            "H",
            w,
            "V",
            h - r,
            "Q",
            w,
            h,
            w - r,
            h,
            "Z",
          ].join(" ")}
        />
      );
    }
    case "curve":
      return <PanelFooter style={b} base={h} ink={color} />;
    case "divider":
      return (
        <g>
          <path
            stroke="transparent"
            strokeWidth="18"
            d={"M-" + w / 2 + " 0H" + w / 2}
          />
          <path
            stroke={color}
            strokeWidth={b.weight ?? (a.role === "slash" ? 12 : 2.6)}
            strokeDasharray={
              (b.dash ?? (a.role === "slash" ? 0 : 4))
                ? (b.dash ?? (a.role === "slash" ? 0 : 4)) + " " + (b.gap ?? 4)
                : undefined
            }
            d={"M-" + w / 2 + " 0H" + w / 2}
          />
        </g>
      );
  }
}
export function Board({
  view,
  side,
  onlyBg,
  zoom,
}: {
  side: number;
  view?: number;
  onlyBg: boolean;
  zoom: number;
}) {
  const { p, mode, sel } = useStore(),
    m = view ?? mode,
    parts = layout(p, m, side),
    H = height(m),
    idx = bgIndex(p, m, side),
    bg = p.bg[idx],
    reverse = reversePhotos(bg, m, side);
  const ref = useRef<SVGSVGElement>(null),
    [photo, photoSet] = useState(""),
    [busy, wait] = useState(false),
    [guide, guideSet] = useState<number[] | null>(null);
  const drag = useRef<{
    x: number;
    y: number;
    part: Part;
    base: Project;
    started: boolean;
  } | null>(null);
  useEffect(() => {
    let keep = true;
    if (!bg.images.length || !bg.visible) {
      photoSet("");
      wait(false);
      return;
    }
    wait(true);
    const timer = setTimeout(
      () =>
        blend(bg, H, reverse)
          .then((url) => {
            if (keep) photoSet(url);
          })
          .catch(() => {
            if (keep) {
              photoSet("");
              notice("Unable to read the image");
            }
          })
          .finally(() => {
            if (keep) wait(false);
          }),
      80,
    );
    return () => {
      keep = false;
      clearTimeout(timer);
    };
  }, [bg, H, reverse]);
  const title = sideTitle(m, side);
  const style = (a: Part) => p.styles[key(m, side, a.id)] || {};
  const pos = (e: React.PointerEvent) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(
      ref.current!.getScreenCTM()!.inverse(),
    );
  function start(e: React.PointerEvent, a: Part) {
    if (view !== undefined || !e.isPrimary || e.button) return;
    e.stopPropagation();
    set({ sel: { part: a, side } });
    if (a.kind === "background" || style(a).locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = pos(e);
    drag.current = { x: point.x, y: point.y, part: a, base: p, started: false };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !e.isPrimary) return;
    const pt = pos(e),
      a = d.part,
      b = d.base.styles[key(m, side, a.id)] || {};
    let x = pt.x - d.x,
      y = pt.y - d.y;
    if (!d.started && Math.hypot(x, y) < 3) return;
    x += b.x || 0;
    y += b.y || 0;
    if (p.locks.snap) {
      x = Math.round((x + a.x) / 5) * 5 - a.x;
      y = Math.round((y + a.y) / 5) * 5 - a.y;
      if (Math.abs(a.x + x - 610) < 9) x = 610 - a.x;
      if (Math.abs(a.y + y - H / 2) < 7) y = H / 2 - a.y;
    }
    x = clamp(x, -a.x, 1220 - a.x);
    y = clamp(y, -a.y, H - a.y);
    guideSet([a.x + x, a.y + y]);
    state().update(
      { ...d.base, styles: change(d.base, m, side, a, { x, y }) },
      d.started,
    );
    d.started = true;
  }
  function end() {
    drag.current = null;
    guideSet(null);
  }

  const [custom, rename] = useState(""),
    [editing, edit] = useState(false);
  const description = m === 6 ? title : names[m] + " " + title;
  const save = (png: boolean) =>
    withProgress(png ? "PNG" : "SVG", async (report, signal) => {
      await checkExport(png ? "png" : "svg");
      await exportBoard(
        ref.current!,
        filenames(p, custom)(description),
        png,
        report,
        signal,
      );
      if (session?.me)
        await api("exportLog", {
          projects: sync.getState().head
            ? [
                {
                  id: sync.getState().head!.id,
                  detail:
                    description +
                    " · New / Warranty " +
                    split(p, { id: m + "-" + side, base: 1 }).join(" / "),
                },
              ]
            : [],
          format: png ? "PNG" : "SVG",
          detail: cloudDescription(p) + " · " + description,
        }).catch(() => notice("Downloaded. Activity log unavailable."));
    }).catch(() => notice("Export failed. Check permissions and connection."));
  return (
    <article className={view !== undefined ? "previewCard" : ""}>
      <div className="boardTop">
        <Pick id={m + "-" + side} />
        <strong data-dir={title.startsWith("DN") ? "dn" : "up"}>
          <button
            className="nameToggle"
            data-tip="File name"
            aria-expanded={editing}
            onClick={() => edit(!editing)}
          >
            {title}
            <Pencil />
          </button>
        </strong>
        <small>{panel(m) ? "48 × 18 in" : "120 × 15 cm"}</small>
        <span className="grow" />
        {view === undefined && <OrderSwitch id={m + "-" + side} />}
        <button onClick={() => set({ sel: { part: parts[0], side } })}>
          <ImagePlus /> Photos{bg.images.length ? " · " + bg.images.length : ""}
        </button>
        <button
          disabled={busy || !canExport("svg")}
          onClick={() => save(false)}
        >
          SVG
        </button>
        <button disabled={busy || !canExport("png")} onClick={() => save(true)}>
          <Download /> PNG
        </button>
      </div>
      {editing && (
        <Filename
          p={p}
          value={custom}
          change={rename}
          label={description}
          extension="svg / .png"
        />
      )}
      <div className="stage">
        <svg
          ref={ref}
          style={{ width: zoom + "%" }}
          viewBox={"0 0 1220 " + H}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerDown={(e) => {
            if (!sel) start(e, parts[0]);
          }}
        >
          <Artwork
            p={p}
            m={m}
            side={side}
            photo={photo}
            onlyBg={onlyBg}
            start={start}
            sel={sel}
          />{" "}
          {guide && (
            <path
              data-editor="1"
              pointerEvents="none"
              d={"M0 " + guide[1] + "H1220 M" + guide[0] + " 0V" + H}
              stroke="#008ca0"
              strokeDasharray="5 4"
            />
          )}
        </svg>
      </div>
    </article>
  );
}

export function Artwork({
  p,
  m,
  side,
  photo,
  onlyBg = false,
  start = () => {},
  sel,
}: {
  p: Project;
  m: number;
  side: number;
  photo: string;
  onlyBg?: boolean;
  start?: (e: React.PointerEvent, a: Part) => void;
  sel?: { side: number; part: Part };
}) {
  const parts = layout(p, m, side),
    H = height(m),
    bg = p.bg[bgIndex(p, m, side)],
    style = (a: Part) => p.styles[key(m, side, a.id)] || {},
    paper = style(parts[0]);
  return (
    <>
      {" "}
      <rect width="1220" height={H} fill={paper.color || "white"} />
      {photo && bg.visible && (
        <image
          href={photo}
          opacity={bg.opacity / 100}
          width={1220}
          height={H}
          pointerEvents="none"
        />
      )}
      {!onlyBg &&
        parts
          .slice(1)
          .sort((a, b) => (style(a).z || 0) - (style(b).z || 0))
          .map((a) => {
            const t = style(a);
            if (t.hidden) return null;
            const chosen = sel?.side === side && sel.part.id === a.id;
            return (
              <g
                key={a.id}
                data-id={a.id}
                className={"element " + (chosen ? "chosen" : "")}
                onPointerDown={(e) => start(e, a)}
                transform={
                  "translate(" +
                  (a.x + (t.x || 0)) +
                  " " +
                  (a.y + (t.y || 0)) +
                  ") rotate(" +
                  (t.angle ?? (a.role === "slash" ? -57 : 0)) +
                  ")"
                }
                opacity={(t.opacity ?? 100) / 100}
              >
                {artwork(a, p, t)}
              </g>
            );
          })}
      {!onlyBg && (
        <rect
          x={p.border / 2}
          y={p.border / 2}
          width={1220 - p.border}
          height={H - p.border}
          stroke="#202020"
          strokeWidth={p.border}
          fill="none"
          pointerEvents="none"
        />
      )}
    </>
  );
}
