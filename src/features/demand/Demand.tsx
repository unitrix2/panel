import { canExport } from "../../cloud/pdf";
import { session, api } from "../../cloud/client";
import React, { useState } from "react";
import { X, Plus, Download, Trash2, TrainFront } from "lucide-react";
import { patch, useStore } from "../../store";
import { ask, Select, notice } from "../../Dialogs";
import { Check } from "../../controls";

import { Proof } from "../sheets";
import { generate } from "../output";
import { withProgress } from "../ExportProgress";
import { meta, Meta, trains, activate, fresh, route, summary } from "./orders";
import { firms, depots } from "./directory";
import { demandSheet } from "./letter";
import { Project } from "../../model";
import "./demand.css";
export function Demand({
  close,
  change,
  exportAll,
}: {
  close: () => void;
  change: (p: Project) => void;
  exportAll: () => void;
}) {
  const { p } = useStore(),
    d = meta(p),
    list = trains(p),
    pos = p.position ?? 0;
  const edit = (v: Partial<Meta>) => patch({ demand: { ...d, ...v } });
  const [busy, setBusy] = useState(false);
  const f = firms.find((f) => f.id === d.firm) ?? firms[0];
  const [signed, sign] = useState(false);
  const { sheet, error } = demandSheet(p, signed);

  const rows = summary(p).rows;
  async function save() {
    if (!sheet) return;
    setBusy(true);
    try {
      await withProgress("Demand Letter", (progress, signal) =>
        generate(
          p,
          [sheet],
          "Combined PDF",
          false,
          false,
          "Demand Letter " + d.date,
          progress,
          signal,
        ),
      );
      if (session?.me)
        await api("exportLog", {
          format: "Demand PDF",
          detail: route(p).numbers + " · " + d.date,
        }).catch(() => notice("Downloaded. Activity log unavailable."));
    } catch (e) {
      notice(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <div className="exportBox demandBox">
        <div className="line">
          <h2>Demand letter</h2>
          <span className="grow" />
          <button aria-label="Close" disabled={busy} onClick={close}>
            <X />
          </button>
        </div>
        <div className="demandBody">
          <fieldset disabled={busy}>
            <div className="line">
              <b>Trains · {list.length}</b>
              <span className="grow" />
              <button
                className="primary"
                onClick={() =>
                  change(activate(p, [...list, fresh()], list.length))
                }
              >
                <Plus /> Add train
              </button>
            </div>
            {list.map((t, n) => (
              <div className="line" key={n}>
                <button
                  className={pos === n ? "active grow" : "grow"}
                  onClick={() => change(activate(p, list, n))}
                >
                  <TrainFront />
                  {n + 1}. {route(t).numbers || "New train"} ·{" "}
                  {pos === n ? "Edit" : "Open"}
                </button>
                {list.length > 1 && (
                  <button
                    aria-label={"Remove train " + (n + 1)}
                    onClick={async () => {
                      if (
                        await ask(
                          "Remove train?",
                          "Remove this train and its boards from the batch?",
                          "Remove",
                        )
                      )
                        change(
                          activate(
                            p,
                            list.filter((_, k) => n !== k),
                            n < pos ? pos - 1 : Math.min(pos, list.length - 2),
                          ),
                        );
                    }}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))}
            <small>
              Open a train to edit its boards. All trains in this project export
              together.
            </small>
            <h3>Letter details</h3>
            <label>
              Firm
              <Select
                value={d.firm}
                onChange={(e) =>
                  edit({
                    firm: e.target.value,
                    contract: undefined,
                    contractDate: undefined,
                  })
                }
              >
                {firms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              Depot
              <Select
                value={d.depot}
                onChange={(e) =>
                  edit({
                    depot: e.target.value,
                    firm:
                      session?.settings.contracts?.[e.target.value]?.firm ??
                      meta(p).firm,
                  })
                }
              >
                {depots.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              Demand date
              <input
                aria-label="Demand date"
                placeholder="DD-MM-YYYY"
                maxLength={10}
                value={d.date}
                onChange={(e) => edit({ date: e.target.value })}
              />
            </label>
            <label>
              Letter No. (optional)
              <input
                maxLength={100}
                value={d.ref}
                onChange={(e) => edit({ ref: e.target.value })}
              />
            </label>
            <details open={!!error && error.includes("contract")}>
              <summary>Contract reference</summary>
              <label>
                Contract No.
                <input
                  value={d.contract ?? f.contract_no}
                  onChange={(e) => edit({ contract: e.target.value })}
                />
              </label>
              <label>
                Contract date
                <input
                  maxLength={10}
                  placeholder="DD-MM-YYYY"
                  value={d.contractDate ?? f.contract_date}
                  onChange={(e) => edit({ contractDate: e.target.value })}
                />
              </label>
            </details>
            <Check
              label="Include as first PDF page"
              value={d.include}
              on={(include) => edit({ include })}
            />
            {session?.me?.role === "owner" &&
              session.settings.letter?.signature && (
                <Check
                  label="Include signature on this letter"
                  value={signed}
                  on={sign}
                />
              )}
            <h3>Combined totals · New / Warranty</h3>
            {rows.map((r) => (
              <div className="line" key={r.name}>
                <span className="grow">{r.name}</span>
                <b>
                  {r.n} / {r.w}
                </b>
              </div>
            ))}
          </fieldset>
          {sheet ? (
            <Proof p={p} docs={[sheet]} />
          ) : (
            <div className="demandError" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="line">
          <button
            disabled={busy || !sheet || !canExport("letter")}
            onClick={save}
          >
            <Download />
            Letter PDF
          </button>
          <span className="grow" />
          <button className="primary" disabled={busy} onClick={exportAll}>
            Export centre
          </button>
        </div>
      </div>
    </div>
  );
}
