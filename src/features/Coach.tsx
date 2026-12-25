import { OrderSwitch, BulkOrder } from "./demand/OrderSwitch";
import { Select, Colour } from "../Dialogs";
import React, { useState } from "react";
import { Plus, Trash2, Box, PanelsTopLeft } from "lucide-react";
import { blend } from "../engine/blend";
import { bgIndex, Coach, Project } from "../model";
import { useStore, patch } from "../store";
import { Item, catalog, pick, Pick, choice } from "./catalog";
import { Range, Check } from "../controls";
const ctx = document.createElement("canvas").getContext("2d")!;
export function coachPhotos(item: Item) {
  useStore.setState({
    sel: {
      side: 0,
      part: {
        kind: "background",
        id: item.id,
        role: "background",
        row: 0,
        label: "Coach photos",
        x: 0,
        y: 0,
        w: item.w,
        h: item.h,
      },
    },
  });
}
export function CoachArt({
  p,
  item,
  photo,
}: {
  p: Project;
  item: Item;
  photo?: string;
}) {
  const a = p.coach,
    W = a.width,
    H = a.height,
    faces = (item.simple ? a.doubleSimple : a.double) ? 2 : 1,
    w = W / faces;
  function word(
    text: string,
    y: number,
    sz: number,
    font: string,
    stretch: number,
  ) {
    const size = (sz * H) / 250;
    ctx.font = "900 " + size + 'px "' + font + '"';
    const fit = Math.min(
      stretch / 100,
      (w * 0.89) / Math.max(ctx.measureText(text).width, 1),
    );
    return (
      <text
        textAnchor="middle"
        transform={"translate(" + w / 2 + " " + y + ") scale(" + fit + " 1)"}
        fontSize={size}
        fontFamily={font + ",Arial,sans-serif"}
        fontWeight="900"
        fill={a.ink}
      >
        {text}
      </text>
    );
  }
  return (
    <>
      <rect width={W} height={H} fill={a.background} />
      {photo && (
        <image
          href={photo}
          width={W}
          height={H}
          opacity={p.bg[bgIndex(p, 7, 0)].opacity / 100}
        />
      )}
      {Array.from({ length: faces }, (_, i) => (
        <g key={i} transform={"translate(" + i * w + " 0)"}>
          {item.simple || !item.number ? (
            word(
              [item.code, item.number].filter(Boolean).join("-"),
              H / 2 + (a.letter * H) / 700,
              a.letter,
              a.font,
              a.letterWidth,
            )
          ) : (
            <>
              {word(
                item.code || "",
                H / 2 - (a.gap * H) / 250,
                a.letter,
                a.font,
                a.letterWidth,
              )}
              <path
                stroke={a.rule}
                strokeWidth={a.line}
                d={
                  "M" +
                  (w * (100 - a.span)) / 200 +
                  " " +
                  H / 2 +
                  "h" +
                  (w * a.span) / 100
                }
              />
              {word(
                item.number,
                H / 2 + ((a.gap + a.digit * 0.74) * H) / 250,
                a.digit,
                a.numberFont,
                a.digitWidth,
              )}
            </>
          )}
        </g>
      ))}
      <rect
        x={a.border / 2}
        y={a.border / 2}
        width={W - a.border}
        height={H - a.border}
        fill="none"
        stroke="#222"
        strokeWidth={a.border}
      />
    </>
  );
}
export function CoachForm() {
  const { p } = useStore(),
    c = p.coach;
  function update(change: Partial<Coach>) {
    patch({ coach: { ...c, ...change } });
  }
  function series(i: number, delta: Partial<Coach["series"][number]>) {
    const r = c.series[i],
      selection = { ...p.selection };
    if (delta.qty)
      for (const k of Object.keys(selection))
        if (k.startsWith("7-" + r.id + "-"))
          selection[k] = { ...selection[k], qty: delta.qty };
    patch({
      selection,
      coach: {
        ...c,
        series: c.series.map((r, n) => (i === n ? { ...r, ...delta } : r)),
      },
    });
  }
  function add(single: boolean) {
    update({
      series: [
        ...c.series,
        {
          id: crypto.randomUUID(),
          prefix: single ? "SLR" : "B",
          from: 1,
          to: single ? 1 : 3,
          qty: 1,
          single,
        },
      ],
    });
  }
  return (
    <>
      <div className="tabs">
        {(["fraction", "simple", "both"] as const).map((v, i) => (
          <button
            key={v}
            className={c.style === v ? "active" : ""}
            onClick={() => update({ style: v })}
          >
            {["Triangular", "Simple", "Both"][i]}
          </button>
        ))}
      </div>
      {c.style !== "simple" && (
        <Check
          label="Triangular · double face"
          value={c.double}
          on={(v) => update({ double: v })}
        />
      )}
      {c.style !== "fraction" && (
        <Check
          label="Simple · double face"
          value={c.doubleSimple}
          on={(v) => update({ doubleSimple: v })}
        />
      )}
      <div className="pair">
        {(["width", "height"] as const).map((k) => (
          <label key={k}>
            {k} · mm
            <input
              type="number"
              min={40}
              max={999}
              value={c[k]}
              onChange={(e) =>
                update({
                  [k]: Math.max(1, Math.min(999, Math.floor(+e.target.value))),
                })
              }
            />
          </label>
        ))}
      </div>
      <small>Default 30 × 26 cm · Full flat artwork.</small>
      <h3>Coach series</h3>
      {c.series.map((r, i) => (
        <div key={r.id} className="series">
          <label>
            {r.single ? "Code" : "Prefix"}
            <input
              type="text"
              value={r.prefix}
              onChange={(e) => series(i, { prefix: e.target.value })}
            />
          </label>
          {(["from", "to", "qty"] as const).map((k) =>
            r.single && k !== "qty" ? null : (
              <label key={k}>
                {k}
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={r[k]}
                  onChange={(e) =>
                    series(i, {
                      [k]: Math.max(
                        1,
                        Math.min(999, Math.floor(+e.target.value)),
                      ),
                    })
                  }
                />
              </label>
            ),
          )}
          <button
            data-tip="Remove series"
            aria-label="Remove series"
            onClick={() =>
              update({ series: c.series.filter((_, n) => n !== i) })
            }
          >
            <Trash2 />
          </button>
          <BulkOrder series={r.id} />
          {!r.single && r.to < r.from && (
            <small className="warning">End must be at least the start.</small>
          )}
        </div>
      ))}
      <div className="line">
        <button onClick={() => add(false)}>
          <Plus />
          Series
        </button>
        <button onClick={() => add(true)}>
          <Plus />
          Custom
        </button>
      </div>
      <details open>
        <summary>Style all plates</summary>
        {(["font", "numberFont"] as const).map((k) => (
          <label className="line" key={k}>
            {k === "font" ? "Letter" : "Number"} font
            <Select
              value={c[k]}
              onChange={(e) => update({ [k]: e.target.value })}
            >
              {[
                "Arial",
                "Arial Black",
                "Bahnschrift",
                "Verdana",
                "Times New Roman",
              ].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </label>
        ))}
        <div className="line">
          {(["ink", "rule", "background"] as const).map((k) => (
            <label key={k}>
              {k}
              <Colour
                value={c[k]}
                onChange={(e) => update({ [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {(
          [
            "letter",
            "digit",
            "letterWidth",
            "digitWidth",
            "line",
            "span",
            "gap",
            "border",
          ] as const
        ).map((k, i) => (
          <Range
            key={k}
            name={
              [
                "Letter size",
                "Digit size",
                "Letter width",
                "Digit width",
                "Rule weight",
                "Rule width",
                "Gap",
                "Border",
              ][i]
            }
            min={i < 4 ? 20 : 0}
            max={[130, 130, 150, 150, 10, 100, 35, 8][i]}
            value={c[k]}
            on={(v) => update({ [k]: v })}
          />
        ))}
      </details>
    </>
  );
}
export function CoachGrid({ selected }: { selected: boolean }) {
  const { p } = useStore(),
    [folded, fold] = useState(false);
  const bg = p.bg[bgIndex(p, 7, 0)],
    [photo, setPhoto] = useState("");
  React.useEffect(() => {
    let live = true;
    setPhoto("");
    if (!bg.visible || !bg.images.length) return;
    const t = setTimeout(
      () =>
        blend(bg, (1220 * p.coach.height) / p.coach.width)
          .then((url) => {
            if (live) setPhoto(url);
          })
          .catch(() => {}),
      80,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [bg, p.coach.height, p.coach.width]);
  const items = catalog(p).filter(
    (i) => i.m === 7 && (!selected || choice(p, i.id, i.base).on),
  );
  return (
    <>
      <div className="line">
        <button className={!folded ? "active" : ""} onClick={() => fold(false)}>
          <PanelsTopLeft />
          Flat artwork
        </button>
        <button className={folded ? "active" : ""} onClick={() => fold(true)}>
          <Box />
          Folded preview
        </button>
      </div>
      {items.length > 0 && (
        <button onClick={() => coachPhotos(items[0])}>
          Coach photos{bg.images.length ? " · " + bg.images.length : ""}
        </button>
      )}
      <div className="plates">
        {items.map((item) => (
          <article key={item.id}>
            <div className="line">
              <b>{item.label}</b>
              <Pick id={item.id} base={item.base} />
            </div>
            <OrderSwitch id={item.id} base={item.base} />
            <div
              className={
                "plate " +
                (folded && (item.simple ? p.coach.doubleSimple : p.coach.double)
                  ? "folded"
                  : "")
              }
            >
              {[0, 1].map((n) => (
                <svg
                  key={n}
                  viewBox={
                    folded &&
                    (item.simple ? p.coach.doubleSimple : p.coach.double)
                      ? [(n * item.w) / 2, 0, item.w / 2, item.h].join(" ")
                      : "0 0 " + item.w + " " + item.h
                  }
                >
                  <CoachArt p={p} item={item} photo={photo} />
                </svg>
              ))}
            </div>
            <label className="line">
              Code
              <input
                type="text"
                value={item.code}
                onChange={(e) =>
                  pick(item.id, { custom: e.target.value }, item.base)
                }
              />
            </label>
            {item.number !== "" ||
            p.selection[item.id]?.customNumber !== undefined ? (
              <label className="line">
                Number
                <input
                  type="text"
                  value={item.number}
                  onChange={(e) =>
                    pick(item.id, { customNumber: e.target.value }, item.base)
                  }
                />
              </label>
            ) : null}
          </article>
        ))}
      </div>
      {!items.length && <p>No matching plates. Check series and selection.</p>}
    </>
  );
}
