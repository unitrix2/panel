import { notice } from "./Dialogs";
import React, { useState } from "react";
import { useStore, patch, photoFrom, db } from "./store";
import {
  directionalPhotos,
  modes,
  names,
  bgIndex,
  Background,
  Photo,
  blankBg,
} from "./model";
import { Check, Range } from "./controls";
export function Photos({
  side,
  only,
  toggle,
}: {
  side: number;
  only: boolean;
  toggle: (v: boolean) => void;
}) {
  const { p, mode } = useStore(),
    index = bgIndex(p, mode, side),
    bg = p.bg[index];
  const routes = mode === 4 ? p.routes.slice(1) : [p.routes[0]];
  const stations = directionalPhotos(mode)
    ? [routes[0][3] || routes[0][2], ...routes.map((r) => r[5] || r[4])]
    : [];
  const [selected, select] = useState(0),
    [library, show] = useState<Photo[]>([]);
  const list = bg.images,
    i = Math.min(selected, list.length - 1),
    image = list[i];
  const [targets, choose] = useState<number[]>([]);
  const [copied, confirmCopy] = useState("");
  function write(keys: number[], value: Background) {
    const latest = useStore.getState().p;
    if (latest.bg !== p.bg) {
      notice("Photos changed. Please try again.");
      return;
    }
    const all = [...latest.bg];
    for (const m of keys) all[bgIndex(p, m, 0)] = value;
    patch({ bg: all });
  }
  function update(delta: Partial<Background>) {
    write([mode], { ...bg, ...delta });
  }
  function edit(delta: Partial<Photo>) {
    update({
      images: list.map((im, n) => (n === i ? { ...im, ...delta } : im)),
    });
  }
  async function files(
    e: React.ChangeEvent<HTMLInputElement>,
    replace = false,
  ) {
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    if (!picked.length) return;
    try {
      const newPhotos = await Promise.all(picked.map(photoFrom));
      if (replace) edit(newPhotos[0]);
      else {
        select(list.length);
        update({ images: [...list, ...newPhotos], visible: true });
      }
    } catch {
      notice("Please use a valid JPG, PNG or WebP photo.");
    }
  }
  function shift(d: number) {
    const a = [...list];
    a.splice(i + d, 0, ...a.splice(i, 1));
    select(i + d);
    update({ images: a });
  }
  async function saved() {
    try {
      show(await db.table("photos").toArray());
    } catch {
      notice("Browser storage unavailable");
    }
  }
  return (
    <>
      <strong>
        {names[mode]} · {directionalPhotos(mode) ? "UP + DN" : "All variants"}
      </strong>
      {!!stations.length && (
        <>
          <small>Arrange photos in UP order · {stations.join(" → ")}</small>
          <Check
            label="Same photo order on UP and DN"
            value={!!bg.sameOrder}
            on={(sameOrder) => update({ sameOrder })}
          />
          {!bg.sameOrder && (
            <small>DN reverses the photo order automatically.</small>
          )}
        </>
      )}
      <label className="upload">
        ＋ Add photos
        <input
          hidden
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => files(e)}
        />
      </label>
      <small>Choose one or several photos. Stored on this device.</small>
      {list.length > 0 && (
        <details className="photoCopy">
          <summary>
            Copy to boards {targets.length ? "(" + targets.length + ")" : ""}
          </summary>
          <small>
            Replaces photos and adjustments on selected boards. Copies stay
            independent.
          </small>
          <div
            style={{
              display: "grid",
              gap: 10,
              maxHeight: 170,
              overflowY: "auto",
              padding: "10px 0",
            }}
          >
            {modes(p.link)
              .filter((k) => k !== mode)
              .map((k) => (
                <Check
                  key={k}
                  label={names[k]}
                  value={targets.includes(k)}
                  on={(v) =>
                    choose(v ? [...targets, k] : targets.filter((x) => x !== k))
                  }
                />
              ))}
          </div>
          <button
            disabled={!targets.length}
            onClick={() => {
              write(targets, bg);
              choose([]);
              confirmCopy(
                "Copied to " + targets.map((k) => names[k]).join(", "),
              );
            }}
          >
            Copy background
          </button>
          {!targets.length && <small role="status">{copied}</small>}
        </details>
      )}
      <Range
        name="Visibility"
        unit="%"
        value={bg.opacity}
        on={(opacity) => update({ opacity })}
      />
      <Range
        name="Blend"
        unit="%"
        max={95}
        value={bg.blend}
        on={(blend) => update({ blend })}
      />
      <div className="line">
        {[8, 18, 25, 40].map((n) => (
          <button key={n} onClick={() => update({ opacity: n })}>
            {n}%
          </button>
        ))}
      </div>
      <div className="line">
        <Check
          label="Show photos"
          value={bg.visible}
          on={(visible) => update({ visible })}
        />
        {mode !== 7 && <Check label="Photo only" value={only} on={toggle} />}
      </div>
      <div className="thumbs">
        {list.map((a, n) => (
          <button
            key={n}
            className={n === i ? "active" : ""}
            onClick={() => select(n)}
          >
            <img alt={a.name} src={a.src} />
            {n + 1}
          </button>
        ))}
      </div>
      {image && (
        <>
          {list.length === stations.length && (
            <strong>UP · {stations[i]}</strong>
          )}
          <div className="line">
            <button disabled={!i} onClick={() => shift(-1)}>
              ←
            </button>
            <button disabled={i === list.length - 1} onClick={() => shift(1)}>
              →
            </button>
            <label className="fileBtn">
              Replace
              <input
                type="file"
                hidden
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => files(e, true)}
              />
            </label>
            <button
              onClick={() => update({ images: list.filter((_, n) => n !== i) })}
            >
              Remove
            </button>
          </div>
          <Range
            name="Share"
            min={0.25}
            max={4}
            step={0.05}
            value={image.weight}
            on={(weight) => edit({ weight })}
          />
          <Range
            name="Zoom"
            min={1}
            max={5}
            step={0.05}
            value={image.zoom}
            on={(zoom) => edit({ zoom })}
          />
          <Range name="Crop X" value={image.x} on={(x) => edit({ x })} />
          <Range name="Crop Y" value={image.y} on={(y) => edit({ y })} />
          <Range
            name="Opacity"
            value={image.opacity}
            on={(opacity) => edit({ opacity })}
          />
          {(["brightness", "contrast", "saturation"] as const).map((k) => (
            <Range
              key={k}
              name={k}
              max={200}
              value={image[k]}
              on={(n) => edit({ [k]: n })}
            />
          ))}
          <button
            onClick={async () => {
              await db.table("photos").put(image);
              saved();
            }}
          >
            Save photo to library
          </button>
        </>
      )}
      <details>
        <summary>All photos · adjustments</summary>
        {(["brightness", "contrast", "saturation"] as const).map((k) => (
          <Range
            key={k}
            name={k}
            max={200}
            value={bg[k]}
            on={(n) => update({ [k]: n })}
          />
        ))}
        <button onClick={() => update({ ...blankBg(), images: list })}>
          Reset adjustments
        </button>{" "}
        <button onClick={() => update(blankBg())}>Remove all</button>
      </details>
      <button onClick={saved}>Open local photo library</button>
      {library.map((im) => (
        <div key={im.name} className="line">
          <button
            onClick={() => update({ images: [...list, im], visible: true })}
          >
            ＋ {im.name}
          </button>
          <button
            onClick={async () => {
              await db.table("photos").delete(im.name);
              saved();
            }}
          >
            ×
          </button>
        </div>
      ))}
    </>
  );
}
