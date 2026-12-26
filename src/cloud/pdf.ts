import { api, cloud, session } from "./client";
export type ExportKind = "pdf" | "letter" | "estimate" | "svg" | "png" | "json";
export const canExport = (kind: ExportKind) =>
  !session?.me || !!session.power[kind];
export async function checkExport(kind: ExportKind) {
  if (!canExport(kind)) throw Error("Export disabled by administrator");
  if (cloud) await api("permit", { kind });
}
export async function protectedPdf(
  blob: Blob,
  signal: AbortSignal,
  kind: "pdf" | "estimate" | "combined" | "letter",
) {
  if (!cloud) return blob;
  if (blob.size > 20000000)
    throw Error("PDF exceeds 20 MB. Export fewer boards at once.");
  const r = await fetch("/api/protect?kind=" + kind, {
    method: "POST",
    headers: {
      "Content-Type": "application/pdf",
      "X-Rail-User": session?.me?.id ?? "guest",
    },
    body: blob,
    signal,
  });
  if (!r.ok || r.headers.get("content-type") !== "application/pdf") {
    const msg = await r.json().catch(() => ({}));
    throw Error(msg.error || "PDF protection failed. No file downloaded.");
  }
  const result = await r.blob();
  if (!(await result.slice(-4096).text()).includes("/Encrypt"))
    throw Error("Protection could not be confirmed. No file downloaded.");
  signal.throwIfAborted();
  return result;
}
