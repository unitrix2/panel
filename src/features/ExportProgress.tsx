import { allowed, permit } from "../cloud/client";
import React, { useLayoutEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { TrainFront, Check, FileDown } from "lucide-react";
import "./progress.css";

export type Report = (fraction: number, step: string) => void;

function Progress({
  format,
  fraction,
  step,
  cancel,
}: {
  format: string;
  fraction: number;
  step: string;
  cancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const complete = fraction === 1,
    percent = Math.round(fraction * 100);
  return (
    <dialog
      ref={ref}
      className="exportProgress"
      aria-labelledby="exportTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!complete) cancel();
      }}
    >
      <div className="progressHead">
        <div className="progressIcon">
          {complete ? <Check /> : <FileDown />}
        </div>
        <div>
          <small>RAIL STUDIO · {format.toUpperCase()}</small>
          <h3 id="exportTitle">
            {complete ? "Export ready" : "Exporting artwork"}
          </h3>
        </div>
      </div>
      <div
        className="journey"
        style={{ "--done": percent + "%" } as React.CSSProperties}
      >
        <div className="engine">{complete ? <Check /> : <TrainFront />}</div>
        <div
          className="track"
          role="progressbar"
          aria-label="Export progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div />
        </div>
      </div>
      <div className="progressStatus">
        <span role="status">{step}</span>
        <b>{percent}%</b>
      </div>
      {!complete && <button onClick={cancel}>Cancel export</button>}
    </dialog>
  );
}

export async function withProgress(
  format: string,
  run: (report: Report, signal: AbortSignal) => Promise<void>,
) {
  if (!allowed()) return;
  await permit();
  const controller = new AbortController();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const report: Report = (fraction, step) =>
    flushSync(() =>
      root.render(
        <Progress
          format={format}
          fraction={fraction}
          step={step}
          cancel={() => controller.abort()}
        />,
      ),
    );
  try {
    report(0, "Preparing artwork…");
    await new Promise((r) => setTimeout(r, 35));
    controller.signal.throwIfAborted();
    await run(report, controller.signal);
    report(1, "Download started");
    await new Promise((r) => setTimeout(r, 650));
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  } finally {
    root.unmount();
    host.remove();
  }
}
