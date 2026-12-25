import { FooterGallery, FooterStyle } from "./features/FooterGallery";
import { preset } from "./features/PanelFooter";
import { Select, Colour } from "./Dialogs";
import { dismiss, useInspectorMotion } from "./motion";
import {
  GripVertical,
  Minus,
  Maximize2,
  X,
  Move,
  LockKeyhole,
  Palette,
  Images,
} from "lucide-react";
import { routeChange } from "./model";
import React, { useState } from "react";
import { useStore, set, patch } from "./store";
import { Lock, Style, key, height, clamp } from "./model";
import { change } from "./engine/edit";
import { layout } from "./engine/layout";
import { Photos } from "./Photos";
import { Check, Field, Range } from "./controls";
const lockNames: Record<Lock, string> = {
  rows: "Same row · by category",
  columns: "Hindi + English centre",
  languageGap: "Keep language gap",
  fonts: "Sync font sizes by type",
  colors: "Sync colours by type",
  arrow: "Move numbers with arrow",
  center: "Numbers centred on arrow",
  equal: "Symmetrical number gap",
  badges: "Equal badge widths",
  reflow: "Fit space around badges",
  sync: "Mirror UP / DN changes",
  links: "Sync relative link rows",
  snap: "Snap to 5 mm grid",
};
export function Locks() {
  const locks = useStore((s) => s.p.locks);
  return (
    <>
      {(Object.keys(lockNames) as Lock[]).map((k) => (
        <Check
          key={k}
          label={lockNames[k]}
          value={locks[k]}
          on={(v) => patch({ locks: { ...locks, [k]: v } })}
        />
      ))}
    </>
  );
}
let clipboard: Style | undefined;
export function Inspector({
  only,
  toggle,
}: {
  only: boolean;
  toggle: (v: boolean) => void;
}) {
  const { p, sel, mode: m } = useStore(),
    [tab, go] = useState(sel?.part.kind === "background" ? "Photos" : "Style"),
    [mini, fold] = useState(false),
    [loc, place] = useState<number[]>();
  React.useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(".inspector");
    if (!el || !loc || mini) return;
    const x = Math.max(0, Math.min(loc[0], innerWidth - el.offsetWidth)),
      y = Math.max(0, Math.min(loc[1], innerHeight - el.offsetHeight - 24));
    if (x !== loc[0] || y !== loc[1]) place([x, y]);
  }, [mini, tab]);
  const { ref, capture } = useInspectorMotion(mini);
  if (!sel) return null;
  const s = sel.side,
    parts = m === 7 ? [sel.part] : layout(p, m, s),
    a = parts.find((n) => n.id === sel.part.id)!;
  if (!a) return null;
  const id = key(m, s, a.id),
    b = p.styles[id] || {},
    paper = a.kind === "background";
  const edit = (style: Style) => patch({ styles: change(p, m, s, a, style) });
  const range = (
    prop: keyof Style,
    label: string,
    defaultValue: number,
    min: number,
    max: number,
    step = 1,
  ) => (
    <Range
      name={label}
      value={Number(b[prop] ?? defaultValue)}
      min={min}
      max={max}
      step={step}
      on={(v) => edit({ [prop]: v })}
    />
  );
  const text = a.kind === "text",
    badge = a.kind === "badge",
    arrow = a.kind === "arrow",
    divider = a.kind === "divider";
  const curve = a.kind === "curve";
  const [decoration, designName] = preset(b.decoration);
  const tabs =
    m === 7
      ? ["Photos"]
      : curve
        ? ["Design", "Style", "Position", "Locks"]
        : paper
          ? ["Photos", "Style"]
          : ["Style", "Position", "Locks"];
  const current = tabs.includes(tab) ? tab : tabs[0];
  function begin(e: React.PointerEvent<HTMLElement>) {
    if (innerWidth < 800 || (e.target as HTMLElement).closest("button")) return;
    const box = e.currentTarget.parentElement!.getBoundingClientRect(),
      dx = e.clientX - box.left,
      dy = e.clientY - box.top;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.onpointermove = (ev) =>
      place([
        clamp(ev.clientX - dx, 0, innerWidth - box.width),
        clamp(ev.clientY - dy, 0, innerHeight - box.height - 24),
      ]);
    const handle = e.currentTarget;
    handle.onlostpointercapture = () => (handle.onpointermove = null);
  }
  function field(j: number, i: number, label: string) {
    return (
      <Field
        name={label}
        value={p.routes[j][i]}
        on={(v) => {
          const routes = routeChange(p, j, i, v);
          patch({ routes });
        }}
      />
    );
  }
  return (
    <aside
      ref={ref}
      className={"inspector" + (mini ? " mini" : "")}
      style={
        loc
          ? { left: loc[0], top: loc[1], bottom: "auto", right: "auto" }
          : paper || a.x + (b.x || 0) > 660
            ? { left: 14, right: "auto" }
            : undefined
      }
    >
      <div className="handle" onPointerDown={begin}>
        <GripVertical />
        <b>{a.label}</b>
        <span className="grow" />
        <button
          aria-label={mini ? "Restore" : "Minimise"}
          onClick={() => {
            capture();
            fold(!mini);
          }}
        >
          {mini ? <Maximize2 /> : <Minus />}
        </button>
        <button
          aria-label="Close"
          onClick={() =>
            dismiss(ref.current, () => {
              toggle(false);
              set({ sel: undefined });
            })
          }
        >
          <X />
        </button>
      </div>
      {!mini && (
        <>
          <div className="tabs">
            {tabs.map((t) => (
              <button
                className={
                  (t === current ? "active " : "") +
                  (t === "Design" ? "decorationTab" : "")
                }
                key={t}
                onClick={() => go(t)}
              >
                {t === "Style" ? (
                  <Palette />
                ) : t === "Position" ? (
                  <Move />
                ) : t === "Locks" ? (
                  <LockKeyhole />
                ) : (
                  <Images />
                )}
                {t}
              </button>
            ))}
          </div>
          <div className="inside" key={current}>
            {current === "Design" && <FooterGallery style={b} edit={edit} />}
            {current === "Photos" && (
              <Photos side={s} only={only} toggle={toggle} />
            )}
            {current === "Locks" && <Locks />}
            {current === "Position" && (
              <>
                <small>Offset in mm from template</small>
                {range("x", "X offset", 0, -a.x, 1220 - a.x, 0.5)}
                {range("y", "Y offset", 0, -a.y, height(m) - a.y, 0.5)}
                <div className="line">
                  {["←", "→", "↑", "↓"].map((v, i) => (
                    <button
                      key={v}
                      onClick={() =>
                        i < 2
                          ? edit({ x: (b.x || 0) + (i ? 1 : -1) })
                          : edit({ y: (b.y || 0) + (i === 3 ? 1 : -1) })
                      }
                    >
                      {v}
                    </button>
                  ))}
                </div>
                {range(
                  "angle",
                  "Rotation",
                  a.role === "slash" ? -57 : 0,
                  -180,
                  180,
                )}
                {range("z", "Layer", 0, -10, 10)}
                <Check
                  label="Lock dragging"
                  value={!!b.locked}
                  on={(locked) => edit({ locked })}
                />
                <button onClick={() => edit({ hidden: true })}>
                  Hide in Layers
                </button>
              </>
            )}
            {current === "Style" && (
              <>
                {curve && (
                  <button className="galleryLink" onClick={() => go("Design")}>
                    {designName}
                    <span>All designs ›</span>
                  </button>
                )}
                {a.role === "general" && (
                  <Field
                    name={a.label}
                    value={a.value || ""}
                    on={(v) => {
                      const general: [string, string] = [...p.general];
                      general[a.hi ? 0 : 1] = v;
                      patch({ general });
                    }}
                  />
                )}
                {a.field && field(a.field[0], a.field[1], a.label)}
                {a.role === "link" && (
                  <>
                    {field(a.row, 8, "Hindi")}
                    {field(a.row, 9, "English")}
                  </>
                )}
                {a.role.startsWith("heading") && (
                  <Field
                    name="Custom heading"
                    value={a.value || ""}
                    on={(v) => {
                      const head = p.auto
                        ? [2, 3].map((i) =>
                            [p.routes[0][i], p.routes[0][i + 2]]
                              .filter(Boolean)
                              .join(" - "),
                          )
                        : [...p.head];
                      head[a.hi ? 0 : 1] = v;
                      patch({ head, auto: false });
                    }}
                  />
                )}
                <label className="line">
                  Colour{" "}
                  <Colour
                    value={b.color ?? (a.white || paper ? "#ffffff" : p.ink)}
                    onChange={(e) => edit({ color: e.target.value })}
                  />
                </label>
                {text && (
                  <>
                    <Select
                      aria-label="Typeface"
                      value={b.font || (a.hi ? "Nirmala UI" : "Arial")}
                      onChange={(e) => edit({ font: e.target.value })}
                    >
                      {[
                        "Nirmala UI",
                        "Mangal",
                        "Noto Sans Devanagari",
                        "Arial",
                        "Arial Narrow",
                        "Bahnschrift",
                        "Verdana",
                        "Times New Roman",
                      ].map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </Select>
                    {range("size", "Font size", a.baseSize!, 8, 110, 0.5)}
                    {range("wide", "Text width", a.baseWide ?? 100, 35, 150)}
                    {range("height", "Text height", 100, 50, 160)}
                    {range("spacing", "Spacing", 0, -3, 12, 0.25)}
                    <Check
                      label="Bold"
                      value={b.bold !== false}
                      on={(bold) => edit({ bold })}
                    />
                    <div className="line">
                      {(["start", "middle", "end"] as const).map((v, i) => (
                        <button
                          key={v}
                          className={
                            (b.align || "middle") === v ? "active" : ""
                          }
                          onClick={() => edit({ align: v })}
                        >
                          {["Left", "Centre", "Right"][i]}
                        </button>
                      ))}
                    </div>
                    {a.white && (
                      <button
                        onClick={() => {
                          go("Style");
                          set({
                            sel: {
                              side: s,
                              part: parts.find(
                                (n) => n.id === "badge" + a.row,
                              )!,
                            },
                          });
                        }}
                      >
                        Edit blue badge →
                      </button>
                    )}
                  </>
                )}
                {badge && (
                  <>
                    <Select
                      aria-label="Badge sizing"
                      value={b.shape || "fixed"}
                      onChange={(e) =>
                        edit({ shape: e.target.value as Style["shape"] })
                      }
                    >
                      <option value="fixed">Fixed · squeeze text</option>
                      <option value="auto">Auto · fit train name</option>
                      <option value="manual">Manual width</option>
                    </Select>
                    {b.shape === "manual" &&
                      range("width", "Width", a.w, 105, 560)}
                    {range("height", "Height", 52, 20, 74)}
                    {range("padding", "Padding", 10, 0, 35)}
                    {range("radius", "Corner", 25, 0, 70)}
                    <Check
                      label="Equal badge widths"
                      value={p.locks.badges}
                      on={(v) => patch({ locks: { ...p.locks, badges: v } })}
                    />
                    <Check
                      label="Auto fit remaining space"
                      value={p.locks.reflow}
                      on={(v) => patch({ locks: { ...p.locks, reflow: v } })}
                    />
                  </>
                )}
                {(arrow || divider) &&
                  range("width", "Width", a.w, 30, divider ? 1220 : 330)}
                {arrow && (
                  <>
                    {range("height", "Height", a.h, 10, 85)}
                    {range("head", "Head width", a.w * 0.16, 4, 64)}
                  </>
                )}
                {(arrow || divider) && (
                  <>
                    {range(
                      "weight",
                      "Thickness",
                      a.role === "slash" ? 12 : divider ? 2.6 : a.h * 0.2,
                      1,
                      18,
                      0.2,
                    )}
                    {range("gap", "Gap", divider ? 4 : a.h * 0.14, 0, 22)}
                  </>
                )}
                {divider &&
                  range(
                    "dash",
                    "Dash length",
                    a.role === "slash" ? 0 : 4,
                    0,
                    30,
                  )}
                {curve && decoration !== "classic" && (
                  <FooterStyle style={b} edit={edit} />
                )}
                {curve && decoration === "classic" && (
                  <>
                    {range("thickness", "Thickness", 5, 0, 90, 0.5)}
                    {range("depth", "Curve depth", a.h, 5, 170)}
                    <button onClick={() => edit({ thickness: 5, depth: a.h })}>
                      Restore default curve
                    </button>
                  </>
                )}
                {paper ? (
                  <Range
                    name="Border"
                    value={p.border}
                    max={8}
                    step={0.5}
                    on={(border) => patch({ border })}
                  />
                ) : (
                  range("opacity", "Visibility", 100, 0, 100)
                )}
                <div className="line">
                  <button
                    onClick={() => {
                      const { x, y, hidden, locked, ...rest } = b;
                      clipboard = rest;
                    }}
                  >
                    Copy style
                  </button>
                  <button onClick={() => clipboard && edit(clipboard)}>
                    Paste style
                  </button>
                </div>
              </>
            )}
            {current !== "Photos" && (
              <button
                onClick={() => {
                  const styles = { ...p.styles };
                  delete styles[id];
                  patch({ styles });
                }}
              >
                Reset element
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
