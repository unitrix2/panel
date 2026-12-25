import { PDF } from "@libpdf/core";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
type Secrets = { PDF_KEY?: string; PDF_INITIAL?: string };
export function seal(password: string, env: Secrets) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", Buffer.from(env.PDF_KEY!, "hex"), iv);
  return Buffer.concat([
    iv,
    c.update(password, "utf8"),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64");
}
function password(value: string | undefined, env: Secrets) {
  if (!value) return env.PDF_INITIAL;
  const raw = Buffer.from(value, "base64");
  const c = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(env.PDF_KEY!, "hex"),
    raw.subarray(0, 12),
  );
  c.setAuthTag(raw.subarray(-16));
  return Buffer.concat([c.update(raw.subarray(12, -16)), c.final()]).toString(
    "utf8",
  );
}
export async function protect(
  req: Request,
  value: string | undefined,
  env: Secrets,
) {
  const ownerPassword = password(value, env);
  if (!ownerPassword) throw Error("Missing PDF secret");
  const document = await PDF.load(new Uint8Array(await req.arrayBuffer()));
  document.setProtection({
    algorithm: "AES-256",
    userPassword: "",
    ownerPassword,
    permissions: {
      print: true,
      printHighQuality: true,
      modify: false,
      copy: false,
      assemble: false,
      annotate: false,
      fillForms: true,
      accessibility: true,
    },
  });
  const bytes = await document.save();
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "attachment; filename=protected.pdf",
    },
  });
}
