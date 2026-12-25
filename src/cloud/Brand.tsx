import React, { useState } from "react";
import { Config } from "./client";
import { Select, notice } from "../Dialogs";
import { Check } from "../controls";
import { emblem } from "../features/demand/directory";
import { demandSheet } from "../features/demand/letter";
import { useStore } from "../store";
import { ShieldCheck } from "lucide-react";
type Props = { cfg: Config; configure: (c: Config) => void };
async function image(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 12000000
  )
    throw Error("Use a PNG, JPG or WebP under 12 MB.");
  const img = await createImageBitmap(file);
  try {
    for (const max of [850, 640, 480, 360, 280, 220]) {
      const canvas = document.createElement("canvas"),
        scale = Math.min(1, max / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/png");
      if (data.length <= 220000) return data;
    }
    throw Error("Crop the picture and retry.");
  } finally {
    img.close();
  }
}
export function LetterSettings({ cfg, configure }: Props) {
  const p = useStore((s) => s.p);
  const v: NonNullable<Config["letter"]> = cfg.letter ?? {
    logo: "",
    signature: "",
    logoSize: 22,
    signSize: 35,
    align: "center",
    enclosure: true,
  };
  const edit = (patch: Partial<typeof v>) =>
    configure({ ...cfg, letter: { ...v, ...patch } });
  const { sheet, error } = demandSheet(p, true, v);
  const [busy, wait] = useState(false);
  function upload(key: "logo" | "signature") {
    const sign = key === "signature",
      src = v[key] || (!sign ? emblem : "");
    return (
      <section className="accountRow">
        <h3>{sign ? "Signature · optional" : "Letter logo"}</h3>
        {src && (
          <img
            style={{
              height: 82,
              width: "100%",
              objectFit: "contain",
              background: "white",
              borderRadius: 10,
            }}
            src={src}
            alt={key}
          />
        )}
        <input
          disabled={busy}
          aria-label={"Upload " + key}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            wait(true);
            try {
              edit({ [key]: await image(file) });
            } catch (e) {
              notice(String(e));
            } finally {
              wait(false);
            }
          }}
        />
        {v[key] && (
          <button type="button" onClick={() => edit({ [key]: "" })}>
            {sign ? "Remove signature" : "Restore original logo"}
          </button>
        )}
        {sign ? (
          <>
            <small>
              Only the Super Admin can include this image. Each letter starts
              unsigned. This is a scanned signature, not a digital certificate.
            </small>
            <label>
              Signature width · {v.signSize} mm
              <input
                type="range"
                min={10}
                max={50}
                value={v.signSize}
                onChange={(e) => edit({ signSize: +e.target.value })}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              Logo size · {v.logoSize} mm
              <input
                type="range"
                min={8}
                max={40}
                value={v.logoSize}
                onChange={(e) => edit({ logoSize: +e.target.value })}
              />
            </label>
            <Select
              value={v.align}
              onChange={(e) =>
                edit({ align: e.target.value as typeof v.align })
              }
            >
              {["left", "center", "right"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </>
        )}
      </section>
    );
  }
  return (
    <div className="brandFlex">
      <div>
        {upload("logo")}
        {upload("signature")}
        <Check
          label="Include sample enclosure line"
          value={v.enclosure}
          on={(enclosure) => edit({ enclosure })}
        />
      </div>
      <section>
        <h3>Live A4 preview</h3>
        {sheet ? (
          <svg
            style={{ width: "100%", maxHeight: "72dvh" }}
            viewBox="0 0 210 297"
          >
            {sheet.letter}
          </svg>
        ) : (
          <p role="alert">{error}</p>
        )}
      </section>
    </div>
  );
}
export function Appearance({ cfg, configure }: Props) {
  const b: NonNullable<Config["branding"]> = cfg.branding ?? {
    accent: "#5546df",
    theme: "light",
    force: false,
  };
  const edit = (patch: Partial<typeof b>) =>
    configure({ ...cfg, branding: { ...b, ...patch } });
  return (
    <div className="accountRow">
      <h3>Studio theme</h3>
      <div className="line">
        {["#5546df", "#2563eb", "#007d75", "#e75234", "#be185d", "#16213e"].map(
          (accent) => (
            <button
              type="button"
              key={accent}
              title={accent}
              style={{
                background: accent,
                color: "white",
                width: 40,
                height: 40,
              }}
              onClick={() => edit({ accent })}
            >
              {b.accent === accent ? "✓" : ""}
            </button>
          ),
        )}
      </div>
      <label>
        Default colour · {b.accent}
        <input
          type="color"
          value={b.accent}
          onChange={(e) => edit({ accent: e.target.value })}
        />
      </label>
      <Select
        value={b.theme}
        onChange={(e) => edit({ theme: e.target.value as typeof b.theme })}
      >
        {["light", "dark", "system"].map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </Select>
      <Check
        label="Enforce this theme on all devices"
        value={b.force}
        on={(force) => edit({ force })}
      />
      <div
        className="line"
        style={{
          padding: 20,
          borderRadius: 12,
          background: b.theme === "dark" ? "#15182b" : "white",
          color: b.accent,
        }}
      >
        <b>RailStudio</b>
        <span className="grow" />
        <button type="button" style={{ background: b.accent, color: "white" }}>
          Export
        </button>
      </div>
    </div>
  );
}
export function PasswordSettings() {
  return (
    <div className="accountRow">
      <h3>
        <ShieldCheck /> Protected PDF · AES-256
      </h3>
      <b>Opens without a password · Full quality printing</b>
      <small>
        Board PDFs, demand letters and estimates share one permissions password.
        PDF readers that honour restrictions block edits and copying. Existing
        downloads retain their previous password.
      </small>
      <label>
        New PDF permissions password
        <input
          required
          type="password"
          name="pdfSecret"
          minLength={4}
          autoComplete="new-password"
        />
      </label>
      <label>
        Confirm password
        <input
          required
          type="password"
          name="confirmation"
          minLength={4}
          autoComplete="new-password"
        />
      </label>
      <small>
        Use a unique password. The initial value appeared in the original public
        backup. Manage PNG, SVG and other exports under Permissions.
      </small>
    </div>
  );
}
