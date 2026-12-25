import React, { useState, useEffect } from "react";
import {
  Printer,
  RotateCcw,
  Search,
  Cloud,
  HardDrive,
  Save,
} from "lucide-react";
import { state, set, load } from "../store";
import { notice } from "../Dialogs";
import { allowed, session } from "./client";
import {
  archive,
  snapshot,
  description,
  records,
  read,
  reorder,
  quickPDF,
  RecordInfo,
} from "./archive";
export function Repeat({ close }: { close: () => void }) {
  const [q, search] = useState(""),
    [items, list] = useState<RecordInfo[]>([]),
    [busy, working] = useState(false),
    [message, show] = useState("");
  const me = session?.me;
  async function refresh() {
    try {
      list(await records());
    } catch (e) {
      show(String(e));
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function run(fn: () => Promise<void>) {
    working(true);
    show("");
    try {
      await fn();
    } catch (e) {
      notice(String(e));
    } finally {
      working(false);
    }
  }
  async function save() {
    const { p, mode } = state();
    await archive(description(p), snapshot(p, mode));
    await refresh();
    show(me ? "Saved to depot" : "Saved on this device");
  }
  const matches = items.filter((i) =>
    [i.name, i.route, i.depot, i.username]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="repeatBox">
      <div className="line">
        <b className="grow">
          {me ? <Cloud /> : <HardDrive />}{" "}
          {me ? (me.role === "owner" ? "All depots" : me.depot) : "This device"}
        </b>
        <button className="primary" disabled={busy} onClick={() => run(save)}>
          <Save />
          Save train
        </button>
      </div>
      {!me && (
        <small>
          {location.hostname === "unitrix2.github.io" ? (
            <a
              href="https://panelboard.pages.dev/"
              target="_blank"
              rel="noreferrer"
            >
              Open RailStudio Cloud to sign in and save across devices ↗
            </a>
          ) : (
            "Sign in before designing to save to your depot. Guests save only in this browser."
          )}
        </small>
      )}
      <label className="line">
        <Search />
        <input
          className="grow"
          placeholder="Train number, station or project"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <small role="status">
        {message ||
          "Repeat uses today’s date and clears the old letter number. Saved designs and quantities stay intact."}
      </small>
      <div className="recordList">
        {matches.map((i) => (
          <div key={i.id} className="orderCard">
            <small>
              {i.kind === "order" ? "PDF export" : "Saved train"} · {i.depot} ·{" "}
              {new Date(i.created)
                .toLocaleDateString("en-GB")
                .replaceAll("/", "-")}{" "}
              {new Date(i.created).toLocaleTimeString("en-GB")} {i.username}
            </small>
            <b>{i.name}</b>
            {i.name !== i.route && <small>{i.route}</small>}
            <div className="line">
              <button
                className="active"
                disabled={busy}
                onClick={() => {
                  if (allowed())
                    run(async () => {
                      await quickPDF(i);
                      await refresh();
                    });
                }}
              >
                <Printer />
                Print PDF
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const v = reorder(await read(i.id));
                    load({
                      ...v.p,
                      repeatSource: i.id,
                      printPreset: {
                        ...v.cfg,
                        actual: v.actual,
                        repeat: v.repeat,
                      },
                    });
                    set({ mode: v.mode, sel: undefined });
                    close();
                  })
                }
              >
                <RotateCcw />
                Repeat & edit
              </button>
            </div>
          </div>
        ))}
        {!matches.length && (
          <p>
            {q ? "No matching trains" : "Save a train once to repeat it here."}
          </p>
        )}
      </div>
    </div>
  );
}
