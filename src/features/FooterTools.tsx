import React, { useState, useEffect } from "react";
import { Minus, Plus, RotateCcw, Star, Trash2, Copy } from "lucide-react";
import { Check } from "../controls";
import { Colour, ask, notice } from "../Dialogs";
import { useStore, patch } from "../store";
import { key, type Style } from "../model";
import { session, api } from "../cloud/client";
import {
  copyFooter,
  saved,
  storageKey,
  type SavedFooter,
} from "./footerPresets";
import { preset } from "./PanelFooter";
import { options, values, scale, type Option } from "./footerOptions";

function Adjust({
  spec,
  value,
  on,
}: {
  spec: Option;
  value: number;
  on: (n: number) => void;
}) {
  const [, name, d, min, max, step = 1] = spec;
  const [text, setText] = useState<string>();
  function send(n: number) {
    on(Math.max(min, Math.min(max, Math.round(n / step) * step)));
  }
  return (
    <div className="ftAdjust">
      <div>
        <span>{name}</span>
        <button
          aria-label={"Reset " + name}
          disabled={value === d}
          onClick={() => send(d)}
        >
          <RotateCcw />
        </button>
        <button
          aria-label={"Decrease " + name}
          disabled={value <= min}
          onClick={() => send(value - step)}
        >
          <Minus />
        </button>
        <input
          type="number"
          aria-label={name + " value"}
          {...{ min, max, step }}
          value={text ?? value}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value !== "" && e.target.validity.valid)
              send(+e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={() => {
            if (text) send(+text);
            setText(undefined);
          }}
        />
        <button
          aria-label={"Increase " + name}
          disabled={value >= max}
          onClick={() => send(value + step)}
        >
          <Plus />
        </button>
      </div>
      <input
        aria-label={name}
        type="range"
        {...{ min, max, step, value }}
        onChange={(e) => send(+e.target.value)}
      />
    </div>
  );
}

function Library({ b, edit }: { b: Style; edit: (v: Style) => void }) {
  const [list, setList] = useState(() =>
    session?.me ? (session.footers ?? []) : saved(),
  );
  const [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState("");
  async function save(item: SavedFooter, remove = false) {
    if (!item.name || busy) return;
    if (remove || list.some((f) => f.name === item.name)) {
      if (
        !(await ask(
          remove ? "Delete preset" : "Replace preset",
          item.name,
          remove ? "Delete" : "Replace",
        ))
      )
        return;
    }
    setBusy(true);
    try {
      const next = list.filter((f) => f.name !== item.name);
      if (!remove) next.push(item);
      if (session?.me) {
        await api("footerPreset", { item, remove });
        session.footers = next;
      } else localStorage.setItem(storageKey(), JSON.stringify(next));
      setList(next);
      setName("");
      setNote(
        remove
          ? "Preset deleted"
          : session?.me
            ? "Saved to cloud"
            : "Saved on this device",
      );
    } catch (e) {
      setNote(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="ftLibrary">
      <summary>
        <Star /> My presets · {list.length}
      </summary>
      <div>
        <input
          aria-label="Preset name"
          maxLength={48}
          placeholder="Preset name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          disabled={busy || !name.trim()}
          onClick={() => save({ name: name.trim(), style: copyFooter(b) })}
        >
          Save
        </button>
      </div>
      <small role="status">{note}</small>
      {list.map((item) => (
        <div key={item.name}>
          <button
            onClick={() => {
              edit(copyFooter(item.style, b));
              setNote("Applied " + item.name);
            }}
          >
            {item.name}
          </button>
          <button
            disabled={busy}
            aria-label={"Delete " + item.name}
            onClick={() => save(item, true)}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </details>
  );
}

// Measure only rendered artwork, in screen coordinates, so zoom and font changes are included.
function clearance() {
  const root = document.querySelector<SVGGElement>(
    ".stage .chosen[data-id='curve']",
  );
  if (!root) return 100;
  const baseline = root.getScreenCTM()?.f;
  if (!baseline) return 100;
  const labels = [
    ...root.ownerSVGElement!.querySelectorAll(".element text"),
  ].map((el) => el.getBoundingClientRect());
  let ratio = 1;
  for (const el of root.querySelectorAll<SVGGeometryElement>(
    "path,rect,ellipse,circle",
  )) {
    const box = el.getBoundingClientRect(),
      matrix = el.getScreenCTM();
    if (!matrix || !box.width || !box.height) continue;
    for (const label of labels) {
      const left = Math.max(label.left, box.left),
        right = Math.min(label.right, box.right);
      if (left >= right || label.bottom < box.top || label.top > box.bottom)
        continue;
      const inv = matrix.inverse();
      for (
        let x = left + 0.1;
        x < right;
        x += Math.max(1, (right - left) / 28)
      ) {
        for (
          let y = box.top;
          y < Math.min(box.bottom, label.bottom);
          y += Math.max(0.4, box.height / 60)
        ) {
          const point = new DOMPoint(x, y).matrixTransform(inv);
          if (el.isPointInFill(point) || el.isPointInStroke(point)) {
            if (y < baseline)
              ratio = Math.min(
                ratio,
                (baseline - label.bottom - 2) / (baseline - y),
              );
            break;
          }
        }
      }
    }
  }
  return Math.floor(100 * ratio);
}
export function FooterStyle({
  style: b,
  edit,
  base,
  side,
}: {
  style: Style;
  edit: (s: Style) => void;
  base: number;
  side: number;
}) {
  const { p, mode } = useStore();
  const [id, , accent, third] = preset(b.decoration);
  const v = values(b, id, base),
    groups = options(id, base);
  const [tab, setTab] = useState(0),
    [fit, setFit] = useState(100);
  const [message, msg] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setFit(clearance()), 120);
    return () => clearTimeout(t);
  }, [p, side, mode]);
  function update(delta: Record<string, number>) {
    edit({
      footerOptions: {
        ...b.footerOptions,
        [id]: { ...b.footerOptions?.[id], ...delta },
      },
    });
  }
  function slider(spec: Option) {
    const k = spec[0];
    return (
      <Adjust
        key={id + k}
        spec={spec}
        value={v[k]}
        on={(n) => update({ [k]: n })}
      />
    );
  }
  function toggle(label: string, k: string, inverse = false) {
    return (
      <Check
        label={label}
        value={Boolean(v[k]) !== inverse}
        on={(on) => update({ [k]: Number(on !== inverse) })}
      />
    );
  }
  const colors = b.footerColors?.[id] ?? [
    accent || "#ffffff",
    third ?? (accent || "#ffffff"),
  ];
  const resetColors = {
    color: undefined,
    opacity: 100,
    footerColors: {
      ...b.footerColors,
      [id]: [accent || "#ffffff", third || accent || "#ffffff"],
    },
  };
  function reset(all = false) {
    const specs = all
      ? [scale, ...groups.flat()]
      : tab === 0
        ? [scale, ...groups[0]]
        : groups[1];
    const changes = Object.fromEntries(specs.map(([k, , d]) => [k, d]));
    if (all || tab === 0)
      Object.assign(changes, { asym: 0, right: 100, straight: 0, free: 0 });
    if (all || tab === 1)
      Object.assign(changes, {
        unequal: 0,
        equal: 0,
        hideDiamond: 0,
        hideCorner: 0,
        hideFlower: 0,
      });
    if (!all && tab === 2) {
      edit(resetColors);
      return;
    }
    edit({
      ...(all ? resetColors : {}),
      footerOptions: {
        ...b.footerOptions,
        [id]: { ...b.footerOptions?.[id], ...changes },
      },
    });
  }
  const apply = () => {
    const target = key(mode, side ^ 1, "curve");
    if (p.styles[target]?.locked) {
      notice("Unlock the other footer first.");
      return;
    }
    patch({
      styles: {
        ...p.styles,
        [target]: { ...p.styles[target], ...copyFooter(b, p.styles[target]) },
      },
    });
    msg("Applied to UP and DN");
  };
  return (
    <div className="ftTools">
      <div className="ftTabs">
        {["Shape", "Details", "Colours"].map((label, i) => (
          <button
            key={label}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {fit < 100 && (
        <div className="ftWarning" role="status">
          May overlap text{" "}
          {v.scale > 30 ? (
            <button
              onClick={() =>
                update({
                  scale: Math.max(30, Math.floor((v.scale * fit) / 100)),
                })
              }
            >
              Auto Fit
            </button>
          ) : (
            <small>Reduce depth or details</small>
          )}
        </div>
      )}
      {tab === 0 && (
        <>
          {slider(scale)}
          {id === "track" && toggle("Straight track", "straight")}
          {id === "train" && toggle("Keep proportions", "free", true)}
          {groups[0].filter(([k]) => !(k === "bend" && v.straight)).map(slider)}
          {toggle("Symmetry lock", "asym", true)}
          {!!v.asym && slider(["right", "Right height %", 100, 35, 165])}
        </>
      )}
      {tab === 1 && (
        <>
          {["india", "sweep"].includes(id) && (
            <>
              <Check
                label="Equal thickness"
                value={!!v.equal}
                on={(on) => update({ equal: +on, unequal: 0 })}
              />
              {!v.equal && toggle("Individual stripes", "unequal")}
            </>
          )}
          {id === "royal" && (
            <>
              {toggle("Corner ornaments", "hideCorner", true)}
              {toggle("Centre flower", "hideFlower", true)}
            </>
          )}
          {id === "diamond" && toggle("Show diamond", "hideDiamond", true)}
          {groups[1]
            .filter(
              ([k]) =>
                !(
                  (v.equal && k === "spacing") ||
                  (!v.unequal && ["orange", "white", "green"].includes(k)) ||
                  (v.hideDiamond && id === "diamond") ||
                  (k === "flower" && v.hideFlower) ||
                  (k === "corner" && v.hideCorner)
                ),
            )
            .map(slider)}
        </>
      )}
      {tab === 2 && (
        <>
          <label className="line">
            Main colour
            <Colour
              value={colors[2] ?? b.color ?? p.ink}
              onChange={(e) =>
                edit({
                  footerColors: {
                    ...b.footerColors,
                    [id]: [
                      colors[0] || "#ffffff",
                      colors[1] || "#ffffff",
                      e.target.value,
                    ],
                  },
                })
              }
            />
          </label>
          {[accent, third].map(
            (c, i) =>
              c && (
                <label className="line" key={i}>
                  {i ? "Third colour" : "Accent colour"}
                  <Colour
                    value={colors[i] ?? c}
                    onChange={(e) => {
                      const next = [...colors];
                      next[i] = e.target.value;
                      edit({ footerColors: { ...b.footerColors, [id]: next } });
                    }}
                  />
                </label>
              ),
          )}
          <Adjust
            spec={["opacity", "Visibility %", 100, 0, 100]}
            value={b.opacity ?? 100}
            on={(opacity) => edit({ opacity })}
          />
        </>
      )}
      <div className="ftButtons">
        <button onClick={() => reset()}>Reset tab</button>
        <button onClick={() => reset(true)}>Reset design</button>
      </div>
      {mode === 1 && (
        <button onClick={apply}>
          <Copy />
          Apply to UP &amp; DN
        </button>
      )}
      {message && <small role="status">{message}</small>}
      <Library b={b} edit={edit} />
    </div>
  );
}
