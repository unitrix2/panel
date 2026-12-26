export { FooterStyle } from "./FooterTools";
import React from "react";
import { designs, PanelFooter, preset } from "./PanelFooter";
import { Check } from "../controls";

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
              viewBox="0 -170 1220 170"
              preserveAspectRatio="none"
            >
              <PanelFooter
                style={{
                  ...b,
                  decoration: id,
                  footerOptions: b.footerOptions,
                  footerColors: b.footerColors,
                }}
                ink={b.color ?? p.ink}
                base={mode === 3 ? 40 : 100}
                preview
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
