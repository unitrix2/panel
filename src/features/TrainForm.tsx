import { Similar } from "../cloud/Similar";
import { Select } from "../Dialogs";
import React from "react";
import { useStore, patch, set } from "../store";
import { routeChange } from "../model";
import { Field, Check } from "../controls";
import { CoachForm } from "./Coach";
import { Plus, Trash2, MoveRight } from "lucide-react";
const labels = [
  "UP number",
  "DN number",
  "From · हिन्दी",
  "From · English",
  "To · हिन्दी",
  "To · English",
  "Name · हिन्दी",
  "Name · English",
  "Title · हिन्दी",
  "Title · English",
];
export function TrainForm() {
  const { p, mode } = useStore();
  if (mode === 7) return <CoachForm />;
  if (mode === 6)
    return (
      <>
        <h3>Board text</h3>
        {p.general.map((v, i) => (
          <Field
            key={i}
            name={i ? "English" : "Hindi"}
            value={v}
            on={(value) =>
              patch({
                general: i ? [p.general[0], value] : [value, p.general[1]],
              })
            }
          />
        ))}
        <small>
          Edit both labels here. Select the slash to adjust its angle, length or
          colour.
        </small>
      </>
    );
  const ids = p.link ? p.routes.slice(1).map((_, i) => i + 1) : [0];
  return (
    <>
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
            ? [6, 7]
            : [
                0,
                1,
                ...(j > 1 ? [] : [2, 3]),
                4,
                5,
                ...(j ? [8, 9, 6, 7] : [6, 7]),
              ];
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
              {fields.map((i) => (
                <Field
                  key={i}
                  name={
                    j && (i === 6 || i === 7)
                      ? "Short badge · " + (i === 6 ? "हिन्दी" : "English")
                      : labels[i]
                  }
                  value={r[i]}
                  on={(v) => {
                    const routes = routeChange(p, j, i, v);
                    if (j && i >= 8 && (!r[i - 2] || r[i - 2] === r[i]))
                      routes[j][i - 2] = v;
                    patch({ routes });
                  }}
                />
              ))}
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
          {!p.auto &&
            p.head.map((v, i) => (
              <Field
                key={i}
                name={i ? "English" : "Hindi"}
                value={v}
                on={(val) => {
                  const head = [...p.head];
                  head[i] = val;
                  patch({ head });
                }}
              />
            ))}
        </details>
      )}
    </>
  );
}
