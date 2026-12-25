import React from "react";
import { designs, PanelFooter, preset } from "./PanelFooter";
import { Check, Range } from "../controls";
import { Colour } from "../Dialogs";
import { patch, useStore } from "../store";
import type { Style } from "../model";
import "./footerGallery.css";

export function FooterGallery({
  style: b,
  edit,
}: {
  style: Style;
  edit: (v: Style) => void;
}) {
  const { p, mode } = useStore();
  return (
    <>
      {mode === 1 && (
        <Check
          label="Mirror UP / DN changes"
          value={p.locks.sync}
          on={(sync) => patch({ locks: { ...p.locks, sync } })}
        />
      )}
      <div className="footerGallery">
        {designs.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={preset(b.decoration)[0] === id}
            onClick={() => edit({ decoration: id })}
          >
            <svg
              aria-hidden="true"
              viewBox="0 -160 1220 160"
              preserveAspectRatio="none"
            >
              <PanelFooter
                style={{
                  decoration: id,
                  footerScale: 180,
                  footerColors: b.footerColors,
                }}
                ink={b.color ?? p.ink}
                base={100}
              />
            </svg>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <small>Use Style to adjust colours and size.</small>
    </>
  );
}
export function FooterStyle({
  style: b,
  edit,
}: {
  style: Style;
  edit: (v: Style) => void;
}) {
  const [id, , accent, third] = preset(b.decoration);
  const colors = b.footerColors?.[id] ?? [accent, third ?? accent];
  return (
    <>
      {[accent, third].map(
        (color, i) =>
          color && (
            <label key={i} className="line">
              {i ? "Third colour" : "Accent colour"}
              <Colour
                value={colors[i] ?? color}
                onChange={(e) => {
                  const next = [...colors];
                  next[i] = e.target.value;
                  edit({ footerColors: { ...b.footerColors, [id]: next } });
                }}
              />
            </label>
          ),
      )}
      <Range
        name="Height %"
        value={b.footerScale ?? 100}
        min={30}
        max={210}
        on={(footerScale) => edit({ footerScale })}
      />
      {id !== "train" && (
        <Range
          name="Spacing"
          min={0}
          max={12}
          value={b.footerGap ?? 5}
          on={(footerGap) => edit({ footerGap })}
        />
      )}
      <button
        onClick={() =>
          edit({
            footerScale: 100,
            footerGap: 5,
            footerColors: {
              ...b.footerColors,
              [id]: [accent, third ?? accent],
            },
          })
        }
      >
        Reset size & accents
      </button>
    </>
  );
}
