import { protectedPdf } from "../../cloud/pdf";
import { session } from "../../cloud/client";
import { useStore } from "../../store";
import { meta } from "../demand/orders";
import React, { useRef } from "react";
import { Calculator as Icon, X } from "lucide-react";
import { ask, notice } from "../../Dialogs";
import { download } from "../../engine/export";
import { withProgress } from "../ExportProgress";
import css from "./calculator.css?raw";
import theme from "./theme.css?raw";
import markup from "./markup.html?raw";
import adapter from "./adapter.js?raw";
import controls from "./controls.js?raw";
import calculator from "./quantity.js?raw";
import reports from "./reports.js?raw";

// Only the static calculator module is loaded here. Project data stays in its own storage.
const source =
  '<!doctype html><html><head><meta charset="utf-8"><style>' +
  css +
  "\n" +
  theme +
  "</style></head><body>" +
  markup +
  '<div hidden id="toast" role="status"></div><script>' +
  [controls, adapter, calculator, reports].join("\n") +
  "</script></body></html>";
async function pdf(pages: string[], filename: string) {
  try {
    await withProgress("Estimate PDF", async (report, signal) => {
      const [{ jsPDF }, { default: canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);
      const doc = new jsPDF({
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      });
      const host = document.createElement("div");
      host.style.cssText =
        "position:fixed;left:-10000px;top:0;width:794px;color-scheme:light;letter-spacing:normal";
      document.body.append(host);
      try {
        for (const [i, page] of pages.entries()) {
          signal.throwIfAborted();
          report(
            i / pages.length,
            "Estimate · " + (i + 1) + " / " + pages.length,
          );
          host.innerHTML = page;
          const cv = await canvas(host.firstElementChild as HTMLElement, {
            scale: 2,
            logging: false,
            backgroundColor: "#fff",
            windowWidth: 1100,
          });
          if (i) doc.addPage();
          const ratio = cv.height / cv.width,
            w = Math.min(210, 297 / ratio);
          doc.addImage(
            cv.toDataURL("image/jpeg", 0.97),
            "JPEG",
            (210 - w) / 2,
            0,
            w,
            w * ratio,
          );
          cv.width = 0;
        }
        signal.throwIfAborted();
        report(0.97, "Applying PDF protection…");
        download(
          await protectedPdf(doc.output("blob"), signal, "estimate"),
          filename,
        );
      } finally {
        host.remove();
      }
    });
  } catch (e) {
    notice("Estimate export failed. " + String(e));
  }
}
export function Calculator({ close }: { close: () => void }) {
  const contract =
    session?.settings.contracts?.[meta(useStore((s) => s.p)).depot];
  const ref = useRef<HTMLIFrameElement>(null);
  function mount() {
    const frame = ref.current!,
      win = frame.contentWindow as Window & { mount: (api: unknown) => void };
    const style = getComputedStyle(document.documentElement),
      root = frame.contentDocument!.documentElement;
    for (const [name, key] of Object.entries({
      acc: "accent",
      tx: "ink",
      tx2: "muted",
      bord: "line",
      surf2: "tint",
      surf3: "bg",
      surface: "surface",
      bg: "bg",
    }))
      root.style.setProperty("--" + name, style.getPropertyValue("--" + key));
    win.mount({
      close,
      pdf,
      download,
      notice,
      ask: (msg: string) => ask("Calculator", msg, "Confirm"),
    });
  }
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="calcWindow" role="dialog" aria-label="Calculator">
        <div className="line">
          <Icon />
          <h3>Calculator</h3>
          <span className="grow" />
          <button aria-label="Close calculator" onClick={close}>
            <X />
          </button>
        </div>
        <iframe
          ref={ref}
          title="Unit and quantity converter"
          srcDoc={
            !contract
              ? source
              : source.replace(
                  "qcLoad();",
                  "qcLoad();" +
                    (contract.rate
                      ? "for(const item of qc.items){item.unit='Sq Feet';item.rate=" +
                        Number(contract.rate) +
                        ";}"
                      : "") +
                    "qc.gst={mode:'" +
                    (contract.gst ? "add" : "off") +
                    "',pct:" +
                    Number(contract.gst) +
                    "};",
                )
          }
          onLoad={mount}
        />
      </section>
    </div>
  );
}
