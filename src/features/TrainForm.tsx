import { HindiPair, HindiSwitch } from "../hindi/Pair";
import { Similar } from "../cloud/Similar";
import { Select } from "../Dialogs";
import React from "react";
import { useStore, patch, set } from "../store";
import { routeChange } from "../model";
import { Field, Check } from "../controls";
import { CoachForm } from "./Coach";
import { Plus, Trash2, MoveRight } from "lucide-react";
const labels = ["UP number", "DN number"];
export function TrainForm() {
  const { p, mode } = useStore();
  if (mode === 7) return <CoachForm />;
  if (mode === 6)
    return (
      <>
        <h3>Board text</h3>
        <HindiSwitch />
        <HindiPair type="general" />
        <small>
          Edit both labels here. Select the slash to adjust its angle, length or
          colour.
        </small>
      </>
    );
  const ids = p.link ? p.routes.slice(1).map((_, i) => i + 1) : [0];
  return (
    <>
      <HindiSwitch />
      {mode === 5 && (
        <label>
          Name plate format
          <Select
            value={p.plain}
            onChange={(e) => {
              set({ sel: undefined });
              patch({ plain: e.target.value as typeof p.plain });
            }}
          >
            {["hi", "en", "inline", "stack", "separate"].map((v, i) => (
              <option key={v} value={v}>
                {
                  [
                    "Hindi",
                    "English",
                    "Bilingual · one line",
                    "Bilingual · two lines",
                    "Separate Hindi & English",
                  ][i]
                }
              </option>
            ))}
          </Select>
        </label>
      )}
      {ids.map((j) => {
        const r = p.routes[j];
        const fields =
          mode === 5
            ? [6]
            : [0, 1, ...(j > 1 ? [] : [2]), 4, ...(j ? [8, 6] : [6])];
        return (
          <details key={j} open>
            <summary>
              {j ? "Route " + String(j).padStart(2, "0") : "Route & train name"}
            </summary>
            {mode !== 5 && <Similar numbers={r.slice(0, 2)} />}
            {j > 1 && (
              <div className="connection">
                <MoveRight /> From {r[3] || "previous station"}
              </div>
            )}
            <div className="form">
              {fields.map((i) =>
                i >= 2 ? (
                  <HindiPair key={i} row={j} i={i} />
                ) : (
                  <Field
                    key={i}
                    name={labels[i]}
                    value={r[i]}
                    on={(v) => {
                      const routes = routeChange(p, j, i, v);

                      patch({ routes });
                    }}
                  />
                ),
              )}
            </div>
          </details>
        );
      })}
      {p.link && (
        <div className="line">
          {ids.length < 4 && (
            <button
              onClick={() => {
                set({ sel: undefined });
                patch({
                  routes: [
                    ...p.routes,
                    [
                      "",
                      "",
                      ...p.routes.at(-1)!.slice(4, 6),
                      "",
                      "",
                      "",
                      "",
                      "",
                      "",
                    ],
                  ],
                });
              }}
            >
              <Plus /> Add link
            </button>
          )}
          {ids.length > 2 && (
            <button
              onClick={() => {
                set({ sel: undefined });
                patch({ routes: p.routes.slice(0, -1) });
              }}
            >
              <Trash2 />
              Last link
            </button>
          )}
        </div>
      )}
      {mode === 1 && (
        <details>
          <summary>Route heading</summary>
          <Check
            label="Use station names"
            value={p.auto}
            on={(auto) => patch({ auto })}
          />
          {!p.auto && <HindiPair type="head" />}
        </details>
      )}
    </>
  );
}
