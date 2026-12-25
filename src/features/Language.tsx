import { Select } from "../Dialogs";
import React, { useState } from "react";
import { patch, useStore } from "../store";
import { modes, sides, title } from "../model";
import { Languages } from "lucide-react";
const options = (m: number): Record<string, number[]> =>
  m === 2
    ? { Separate: [0, 1], Hindi: [0], English: [1] }
    : m === 6
      ? { Bilingual: [0], Hindi: [2], English: [4] }
      : m === 3
        ? { Bilingual: [0], Hindi: [2], English: [4], Separate: [2, 4] }
        : {
            Bilingual: [0, 1],
            Hindi: [2, 3],
            English: [4, 5],
            Separate: [2, 4, 3, 5],
          };
export function Language({ reset }: { reset: () => void }) {
  const { p, mode: m } = useStore(),
    [custom, show] = useState(false);
  if (m === 7 || m === 5) return null;
  const opts = options(m),
    active = sides(p, m),
    current =
      Object.keys(opts).find((k) => String(opts[k]) === String(active)) ||
      "Custom";
  const advanced = m !== 2 && m !== 6;
  function update(ids: number[]) {
    reset();
    patch({ variants: { ...p.variants, [m]: ids } });
  }
  function apply() {
    const variants = { ...p.variants };
    for (const n of modes(p.link))
      if (options(n)[current] && n !== 5 && n !== 7)
        variants[n] = options(n)[current];
    reset();
    patch({
      variants,
      plain:
        current === "Hindi"
          ? "hi"
          : current === "English"
            ? "en"
            : current === "Separate"
              ? "separate"
              : "inline",
    });
  }
  return (
    <div className="lang">
      <label className="line">
        <Languages />
        Language
        <Select
          aria-label="Board language"
          value={custom ? "Custom" : current}
          onChange={(e) => {
            const v = e.target.value;
            show(v === "Custom");
            if (opts[v]) update(opts[v]);
          }}
        >
          {Object.keys(opts).map((k) => (
            <option key={k}>{k}</option>
          ))}
          {advanced && <option>Custom</option>}
        </Select>
      </label>
      {advanced && (custom || current === "Custom") ? (
        <div className="variants">
          {[...opts.Bilingual, ...opts.Separate].map((s) => (
            <label key={s}>
              <input
                type="checkbox"
                disabled={active.length === 1 && active.includes(s)}
                checked={active.includes(s)}
                onChange={(e) =>
                  update(
                    e.target.checked
                      ? [...active, s]
                      : active.filter((i) => i !== s),
                  )
                }
              />
              {title(m, s)}
              {s < 2 ? " · Both" : ""}
            </label>
          ))}
        </div>
      ) : (
        <button
          onClick={apply}
          data-tip="Apply to matching formats in this train"
        >
          Apply to compatible boards
        </button>
      )}
    </div>
  );
}
