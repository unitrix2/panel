import React, { useState, useEffect } from "react";
import { Entry, norm } from "./engine";
import { sync, useDictionary } from "./Pair";
import { Select } from "../Dialogs";
const blank = { kind: "station", english: "", hindi: "", code: "" };
export function Dictionary() {
  const { rows, message } = useDictionary(),
    [q, search] = useState(""),
    [item, edit] = useState<Entry>(blank),
    [error, warn] = useState(""),
    [limit, more] = useState(30);
  useEffect(() => {
    sync();
  }, []);
  const shared = rows.filter((x) => x.scope === "global");
  const list = rows
    .filter((x) => x.pending)
    .concat(shared)
    .filter((x) =>
      norm([x.kind, x.code, x.english, x.hindi].join(" ")).includes(norm(q)),
    );
  function download() {
    const csv = [
      Object.keys(blank),
      ...shared.map((x) => [x.kind, x.english, x.hindi, x.code]),
    ]
      .map((a) => a.map((v) => '"' + v.replaceAll('"', '""') + '"').join(","))
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "RailStudio-Hindi.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section className="hiAdmin">
      <h3>Shared Hindi spellings</h3>
      <small>
        Super Admin corrections are shared on leaving a Hindi field. Other users
        keep personal spellings until reviewed. Changes below apply immediately.
      </small>
      <Select
        value={item.kind}
        onChange={(e) => edit({ ...item, kind: e.target.value })}
      >
        {["station", "train", "badge", "text"].map((k) => (
          <option key={k}>{k}</option>
        ))}
      </Select>
      {(["english", "hindi", "code"] as const).map((k) => (
        <input
          key={k}
          placeholder={k}
          aria-label={k}
          value={item[k]}
          onChange={(e) => edit({ ...item, [k]: e.target.value })}
        />
      ))}
      <div>
        <button
          type="button"
          disabled={!item.english || !item.hindi}
          onClick={() => sync({ action: "publish", entries: [item] })}
        >
          Save spelling
        </button>
        <button type="button" onClick={download}>
          Export CSV
        </button>
      </div>
      <label>
        Import UTF-8 CSV · kind, english, hindi, code · max 100 rows
        <input
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            warn("");
            try {
              if (f.size > 200000) throw Error();
              const [header, ...lines] = (await f.text()).trim().split(/\r?\n/);
              if (
                header.replaceAll('"', "").toLowerCase() !==
                  "kind,english,hindi,code" ||
                lines.length > 100 ||
                !lines.length
              )
                throw Error();
              const entries = lines.map((line) => {
                const a = Array.from(
                  (line + ",").matchAll(/(?:"((?:[^"]|"")*)"|([^",]*)),/g),
                );
                if (
                  a.length !== 4 ||
                  a.map((m) => m[0]).join("") !== line + ","
                )
                  throw Error();
                const [kind, english, hindi, code] = a.map((m) =>
                  (m[1] ?? m[2]).replaceAll('""', '"'),
                );
                return { kind, english, hindi, code };
              });
              sync({ action: "publish", entries });
            } catch {
              warn(
                "Invalid CSV. Use the exported template and up to 100 entries.",
              );
            }
          }}
        />
      </label>
      <small role="status">{error || message}</small>
      <input
        placeholder="Search spellings or code"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {list.slice(0, limit).map((x) => (
        <article key={JSON.stringify([x.scope, x.kind, x.english])}>
          <small>
            {x.pending ? "Pending" : "Shared"} · {x.kind} {x.code}
          </small>
          <div>
            {x.english} — {x.hindi}
          </div>
          {x.pending ? (
            <>
              {["approve", "reject"].map((action) => (
                <button
                  type="button"
                  key={action}
                  onClick={() =>
                    sync({
                      action,
                      entries: [x],
                      scope: x.scope,
                      updated: x.updated,
                    })
                  }
                >
                  {action}
                </button>
              ))}
            </>
          ) : (
            <>
              <button type="button" onClick={() => edit(x)}>
                Edit
              </button>
              <button
                type="button"
                onClick={() => sync({ action: "remove", entries: [x] })}
              >
                Remove
              </button>
            </>
          )}
        </article>
      ))}
      {limit < list.length && (
        <button type="button" onClick={() => more(limit + 30)}>
          More
        </button>
      )}
    </section>
  );
}
