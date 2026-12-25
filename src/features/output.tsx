import { checkExport, protectedPdf } from "../cloud/pdf";
import type { Report } from "./ExportProgress";
import {
  artView,
  logicalHeight,
  pixelsPerMM,
  pngDimensions,
} from "../engine/dimensions";
import { filenames } from "../engine/filename";
import { Sheet, SheetArt, photosFor } from "./sheets";
import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { zipSync } from "fflate";
import { reversePhotos, bgIndex, Project } from "../model";
import { Artwork } from "../Board";
import { CoachArt } from "./Coach";
import { Item, choice } from "./catalog";
import { blend } from "../engine/blend";
import { download } from "../engine/export";
export type Format = "Combined PDF" | "Separate PDFs" | "PNG" | "SVG";
export async function generate(
  primary: Project,
  items: Item[],
  format: Format,

  repeat: boolean,
  labels: boolean,
  custom: string,
  progress: Report,
  signal: AbortSignal,
) {
  if (format === "PNG" || format === "SVG")
    await checkExport(format === "PNG" ? "png" : "svg");
  const name = filenames(primary, custom);
  progress(0.03, "Loading fonts and export tools…");
  await document.fonts.ready;
  const pdfMode = format.includes("PDF"),
    files: Record<string, Uint8Array> = {};
  const PDF = pdfMode ? (await import("jspdf")).jsPDF : null;
  let pdf: import("jspdf").jsPDF | undefined;
  const host = document.createElement("div"),
    root = createRoot(host);
  const total = items.reduce(
    (a, i) => a + (repeat ? choice(i.owner ?? primary, i.id, i.base).qty : 1),
    0,
  );
  if (total > 500)
    throw Error(
      "For a large batch select up to 500 copies per export or turn off Repeat.",
    );
  let done = 0;
  const multiple = items.length > 1 || (!pdfMode && total > 1);
  const folder = name(
    format === "Combined PDF" && items.length === 1 && !("cells" in items[0])
      ? items[0].label
      : "",
  );
  try {
    for (const [index, i] of items.entries()) {
      const p = i.owner ?? primary;
      signal.throwIfAborted();
      const stage = (part: number) =>
        progress(
          0.06 + (0.87 * (done + part)) / total,
          index + 1 + " / " + items.length + " · " + i.label,
        );
      stage(0);
      const page = "cells" in i ? (i as Sheet) : null,
        photos = page
          ? await photosFor(
              p,
              page.cells.map((c) => c.item),
            )
          : {};
      const opt = page ? { qty: 1 } : choice(p, i.id, i.base),
        bg = page ? undefined : p.bg[bgIndex(p, i.m, i.s)];
      const photo =
        bg?.visible && bg.images.length
          ? await blend(
              bg,
              i.m === 7 ? (1220 * i.h) / i.w : logicalHeight(i.m),
              reversePhotos(bg, i.m, i.s),
            )
          : "";
      const base = name(
        i.label + (multiple && labels ? " Qty " + opt.qty : ""),
        multiple ? index : undefined,
      );
      flushSync(() =>
        root.render(
          <svg
            viewBox={artView(i.m, i.w, i.h)}
            width={i.w + "mm"}
            height={i.h + "mm"}
          >
            {page ? (
              <SheetArt p={p} page={page} photos={photos} />
            ) : i.m === 7 ? (
              <CoachArt item={i} p={p} photo={photo} />
            ) : (
              <Artwork p={p} m={i.m} side={i.s} photo={photo} />
            )}
          </svg>,
        ),
      );
      stage(0.25);
      const svg = host.querySelector("svg")!,
        serialize = () =>
          new Blob([new XMLSerializer().serializeToString(svg)], {
            type: "image/svg+xml;charset=utf-8",
          });
      let bytes: Uint8Array;
      if (format === "SVG")
        bytes = new Uint8Array(await serialize().arrayBuffer());
      else {
        const canvas = document.createElement("canvas");
        const density = page
          ? Math.min(12, 4200 / Math.max(i.w, i.h))
          : pixelsPerMM(i.m);
        canvas.width = Math.round(i.w * density);
        canvas.height = Math.round(i.h * density);
        svg.setAttribute("width", String(canvas.width));
        svg.setAttribute("height", String(canvas.height));
        const url = URL.createObjectURL(serialize()),
          img = new Image();
        try {
          img.src = url;
          await img.decode();
          canvas.getContext("2d")!.drawImage(img, 0, 0);
        } finally {
          URL.revokeObjectURL(url);
        }
        const blob = await new Promise<Blob>((ok, no) =>
          canvas.toBlob(
            (b) => (b ? ok(b) : no(Error("Canvas failed"))),
            "image/png",
          ),
        );
        canvas.width = 0;
        bytes = new Uint8Array(await blob.arrayBuffer());
        if (!PDF) bytes = pngDimensions(bytes, i.w, i.h);
      }
      stage(0.65);
      await new Promise((r) => setTimeout(r, 12));
      for (let copy = 0; copy < (repeat ? opt.qty : 1); copy++) {
        signal.throwIfAborted();
        if (PDF) {
          const landscape = i.w > i.h,
            orientation = landscape ? "landscape" : "portrait",
            size: [number, number] = [i.w, i.h];
          if (!pdf)
            pdf = new PDF({
              unit: "mm",
              format: size,
              orientation,
              compress: true,
            });
          else pdf.addPage(size, orientation);
          pdf.addImage(bytes, "PNG", 0, 0, i.w, i.h, String(index), "FAST");
        } else
          files[
            (repeat && opt.qty > 1 ? name(i.label, index, copy) : base) +
              "." +
              format.toLowerCase()
          ] = bytes;
        done++;
        stage(0);
        await new Promise((r) => setTimeout(r, 5));
      }
      if (pdf && format === "Separate PDFs") {
        progress((0.95 * done) / total, "Applying PDF protection…");
        files[base + ".pdf"] = new Uint8Array(
          await (
            await protectedPdf(pdf.output("blob"), signal, "pdf")
          ).arrayBuffer(),
        );
        pdf = undefined;
      }
    }
    signal.throwIfAborted();
    progress(
      0.96,
      pdf
        ? "Finalising PDF…"
        : multiple
          ? "Packing ZIP…"
          : "Preparing download…",
    );
    await new Promise((r) => setTimeout(r, 30));
    signal.throwIfAborted();
    if (pdf) {
      progress(0.97, "Applying PDF protection…");
      const kind = items.some((i) => i.id.endsWith("demand-letter"))
        ? items.length === 1
          ? "letter"
          : "combined"
        : "pdf";
      download(
        await protectedPdf(pdf.output("blob"), signal, kind),
        folder + ".pdf",
      );
    } else {
      const keys = Object.keys(files);
      if (keys.length === 1)
        download(new Blob([new Uint8Array(files[keys[0]])]), keys[0]);
      else
        download(
          new Blob([new Uint8Array(zipSync(files, { level: 0 }))], {
            type: "application/zip",
          }),
          folder + ".zip",
        );
    }
  } finally {
    root.unmount();
  }
}
