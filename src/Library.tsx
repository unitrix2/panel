import { canExport, checkExport } from "./cloud/pdf";
import { freshProject, safe, copyProject } from "./cloud/sync";
import { Repeat } from "./cloud/Repeat";
import { allowed, session } from "./cloud/client";
import { archive, snapshot } from "./cloud/archive";
import { notice, ask } from "./Dialogs";
import React, { useState, useEffect, useRef } from "react";
import { names, sample, key, Project } from "./model";
import { useStore, db, set, patch, travel, load, state } from "./store";
import { download } from "./engine/export";
import { layout, typography } from "./engine/layout";
import { Field, Range, Check } from "./controls";
import { Board } from "./Board";
import { Inspector, Locks } from "./Inspector";
export function Library({ close }: { close: () => void }) {
  const { p, mode } = useStore(),
    [items, list] = useState<
      { name: string; p: Project; mode: number; design: boolean }[]
    >([]),
    [name, rename] = useState("");
  const [tab, go] = useState(session?.me ? 1 : 0);
  const file = useRef<HTMLInputElement>(null);
  async function refresh() {
    try {
      list(await db.table("library").toArray());
    } catch {
      notice("Storage unavailable. Use JSON instead.");
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function save(design: boolean) {
    if (!name.trim()) return notice("Enter a name first.");
    if (
      items.some((v) => v.name === name) &&
      !(await ask("Replace saved item?", name, "Replace"))
    )
      return;
    try {
      await db.table("library").put({
        name,
        mode,
        design,
        p: design
          ? { ...p, routes: sample().routes, auto: true, head: ["", ""] }
          : p,
      });
      if (!design && session?.me) {
        try {
          await safe();
        } catch (e) {
          notice("Local copy saved. Cloud save failed. " + String(e));
          return;
        }
      }
      rename("");
      refresh();
    } catch {
      notice("Unable to save. Download a JSON backup.");
    }
  }
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="library">
        <div className="line">
          <h2>Projects & templates</h2>
          <span className="grow" />
          <button onClick={close}>×</button>
        </div>
        <div className="tabs">
          {!session?.me && (
            <button className={!tab ? "active" : ""} onClick={() => go(0)}>
              Repeat orders
            </button>
          )}
          <button className={tab ? "active" : ""} onClick={() => go(1)}>
            Projects & templates
          </button>
        </div>
        {!tab ? (
          <Repeat close={close} />
        ) : (
          <>
            <p>
              Saved in this browser. Download JSON to keep a portable copy
              including photos.
            </p>
            <Field name="Name" value={name} on={rename} />
            <div className="line">
              <button className="active" onClick={() => save(false)}>
                Save project
              </button>
              <button onClick={() => save(true)}>Save design only</button>
            </div>
            <div className="line">
              <button
                disabled={!canExport("json")}
                onClick={async () => {
                  if (!allowed()) return;
                  try {
                    await checkExport("json");
                    download(
                      new Blob([JSON.stringify({ p, mode })], {
                        type: "application/json",
                      }),
                      "Rail-Studio.json",
                    );
                  } catch (e) {
                    notice(String(e));
                  }
                }}
              >
                Download JSON
              </button>
              <button onClick={() => file.current?.click()}>Open JSON</button>
            </div>
            <input
              hidden
              type="file"
              ref={file}
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const v = JSON.parse(await f.text());
                  if (session?.me) await freshProject();
                  if (v.data?.routes?.length === 3) {
                    const next = sample();
                    next.routes[0] = v.data.routes[0];
                    for (const j of [1, 2])
                      next.routes[j] = [
                        ...v.data.routes[j],
                        ...v.data.titles.slice((j - 1) * 2, j * 2),
                      ];
                    next.head = v.data.head;
                    next.auto = v.data.auto;
                    load(next);
                    notice(
                      "Imported the trial train details. Layout and photos use new defaults.",
                    );
                  } else
                    load({ ...v.p, link: v.p.link ?? [2, 3].includes(v.mode) });
                  set({
                    mode: [0, 1, 2, 3, 4, 5, 6, 7].includes(v.mode)
                      ? v.mode
                      : 1,
                  });
                  close();
                } catch {
                  notice("Select a Rail Studio JSON file.");
                }
              }}
            />
            {items.map((v) => (
              <div key={v.name} className="line">
                <button
                  className="grow"
                  onClick={async () => {
                    if (session?.me) {
                      try {
                        await freshProject();
                      } catch (e) {
                        notice(String(e));
                        return;
                      }
                    }
                    load(
                      v.design
                        ? {
                            ...v.p,
                            routes: p.routes,
                            link: p.link,
                            general: p.general,
                            selection: p.selection,
                            coach: { ...v.p.coach, series: p.coach.series },
                            auto: p.auto,
                            head: p.head,
                            qty: p.qty,
                          }
                        : v.p,
                    );
                    set({ mode: v.mode });
                    close();
                  }}
                >
                  {v.name} · {v.design ? "Design" : "Project"}
                </button>
                {!v.design && (
                  <button
                    onClick={async () => {
                      try {
                        if (session?.me) {
                          await safe();
                          await copyProject(snapshot(v.p, v.mode));
                          close();
                        } else {
                          await archive(v.name, snapshot(v.p, v.mode));
                          go(0);
                        }
                      } catch (e) {
                        notice(String(e));
                      }
                    }}
                  >
                    Save for repeat
                  </button>
                )}
                <button
                  onClick={async () => {
                    if (await ask("Delete saved item?", v.name, "Delete")) {
                      await db.table("library").delete(v.name);
                      refresh();
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
