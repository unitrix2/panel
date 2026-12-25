import React, { useRef, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Sparkles, ShieldCheck, ChevronDown } from "lucide-react";
import { useStore, patch } from "../../store";
import { catalog, choice, pick } from "../catalog";
import { split, summary } from "./orders";
import "./order.css";

function Drop({
  label,
  trigger,
  children,
}: {
  label: string;
  trigger: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, set] = useState(false),
    anchor = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const el = box.current!,
      button = anchor.current!;
    function position() {
      const r = button.getBoundingClientRect(),
        w = el.offsetWidth,
        h = el.offsetHeight;
      el.style.left =
        Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
      el.style.top =
        Math.max(
          8,
          Math.min(
            innerHeight - h - 12,
            r.bottom + h + 14 > innerHeight ? r.top - h - 6 : r.bottom + 6,
          ),
        ) + "px";
    }
    function outside(e: Event) {
      if (!el.contains(e.target as Node) && !button.contains(e.target as Node))
        set(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        set(false);
        button.focus();
      }
    }
    position();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);
  return (
    <>
      <button
        ref={anchor}
        className="orderDrop"
        aria-label={label}
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {trigger}
        <ChevronDown size={14} />
      </button>
      {open &&
        createPortal(
          <div
            onClick={(e) => {
              if ((e.target as Element).closest(".primary")) set(false);
            }}
            ref={box}
            className="orderMenu"
            role="group"
            aria-label={label}
          >
            {children}
          </div>,
          document.querySelector(".shell")?.parentElement ?? document.body,
        )}
    </>
  );
}
function Segments({
  n,
  w,
  set,
  bulk = false,
}: {
  bulk?: boolean;
  n: number;
  w: number;
  set: (v: boolean) => void;
}) {
  const mixed = !!n && !!w;
  return (
    <div
      className="orderSeg"
      data-state={mixed ? "mixed" : w ? "warranty" : "new"}
    >
      <button aria-pressed={!w} onClick={() => set(false)}>
        <Sparkles />
        {mixed && !bulk ? n + " " : ""}New
      </button>
      <button aria-pressed={!n} onClick={() => set(true)}>
        <ShieldCheck />
        {mixed && !bulk ? w + " " : ""}Warranty
      </button>
    </div>
  );
}
export function OrderSwitch({ id, base = 1 }: { id: string; base?: number }) {
  const p = useStore((s) => s.p),
    opt = choice(p, id, base),
    [n, w] = split(p, { id, base });
  function set(v: boolean) {
    pick(id, { warranty: v, warrantyQty: undefined }, base);
  }
  function amount(num: number) {
    const value = Math.max(0, Math.min(opt.qty, Math.trunc(num)));
    if (value === 0 || value === opt.qty) set(!!value);
    else pick(id, { warrantyQty: value, warranty: undefined }, base);
  }
  return (
    <div className="orderSwitch">
      <Segments n={n} w={w} set={set} />
      <Drop label="Split quantity" trigger={null}>
        <div className="line">
          <b className="grow">Quantity split</b>
          <b>{opt.qty} total</b>
        </div>
        {["New", "Warranty"].map((name, i) => (
          <label key={name} className="line">
            <span className="grow">{name}</span>
            <input
              aria-label={name + " pieces"}
              type="number"
              min={0}
              max={opt.qty}
              value={i ? w : n}
              onFocus={(e) => e.target.select()}
              onChange={(e) =>
                amount(i ? +e.target.value : opt.qty - Number(e.target.value))
              }
            />
          </label>
        ))}
        <div className="orderBar">
          <div style={{ width: (n / opt.qty) * 100 + "%" }} />
        </div>
        <small>
          {Math.round((n / opt.qty) * 100)}% new ·{" "}
          {100 - Math.round((n / opt.qty) * 100)}% warranty
        </small>
      </Drop>
    </div>
  );
}
export function BulkOrder({ series }: { series?: string }) {
  const p = useStore((s) => s.p),
    prefix = "7-" + series + "-";
  const matches = (id: string) => !series || id.startsWith(prefix);
  const items = catalog(p).filter((i) => matches(i.id));
  const [n, w] = items.reduce(
    ([a, b], i) => {
      const [x, y] = split(p, i);
      return [a + x, b + y];
    },
    [0, 0],
  );
  function set(v: boolean) {
    const selection = { ...p.selection };
    for (const id of Object.keys(selection))
      if (matches(id))
        selection[id] = {
          ...selection[id],
          warrantyQty: undefined,
          warranty: undefined,
        };
    const coach = {
      ...p.coach,
      series: p.coach.series.map((r) =>
        !series
          ? { ...r, warranty: undefined }
          : r.id === series
            ? { ...r, warranty: v }
            : r,
      ),
    };
    patch({ selection, coach, ...(!series ? { warranty: v } : {}) });
  }
  return (
    <div className="bulkOrder">
      <small>
        {series ? "Series" : "All boards · this train"}
        {n && w ? " · Mixed" : ""}
      </small>
      <Segments bulk n={+!!n} w={+!!w} set={set} />
    </div>
  );
}
export function OrderSummary({ exportBoards }: { exportBoards: () => void }) {
  const p = useStore((s) => s.p),
    { rows } = summary(p);
  const n = rows.reduce((a, r) => a + r.n, 0),
    w = rows.reduce((a, r) => a + r.w, 0);
  return (
    <Drop
      label="Order summary"
      trigger={
        <>
          <span className="freshCount">{n} New</span>
          <span className="wCount">{w} Warranty</span>
          <b>{n + w} pieces</b>
        </>
      }
    >
      <b>{p.batch?.length ? "All trains" : "Selected boards"}</b>
      <table>
        <thead>
          <tr>
            {["Board", "New", "Warranty", "Total"].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name.split(" ")[0]}</td>
              <td>{r.n}</td>
              <td>{r.w}</td>
              <td>{r.w + r.n}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Total</th>
            <th>{n}</th>
            <th>{w}</th>
            <th>{n + w}</th>
          </tr>
        </tfoot>
      </table>
      <BulkOrder />
      <button className="primary" onClick={exportBoards}>
        Export boards
      </button>
    </Drop>
  );
}
