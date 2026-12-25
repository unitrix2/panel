import { session } from "../../cloud/client";
import React from "react";
import { Project } from "../../model";
import { Sheet, defaults } from "../sheets";
import { meta, summary, validDate } from "./orders";
import { firms, depots, emblem } from "./directory";
const ctx = document.createElement("canvas").getContext("2d")!;
export function demandSheet(
  p: Project,
  signed = false,
  prefs = session?.settings.letter,
): { sheet?: Sheet; error: string } {
  const d = meta(p),
    f = firms.find((x) => x.id === d.firm),
    depot = depots.find((x) => x.code === d.depot);
  const { rows, lines, hasNew, hasWarranty } = summary(p);
  if (!f || !depot) return { error: "Select a firm and depot." };
  const contract = (d.contract ?? f.contract_no).trim(),
    cd = d.contractDate ?? f.contract_date;
  if (!validDate(d.date))
    return { error: "Enter a valid demand date (DD-MM-YYYY)." };
  if (!contract || /^0+$/.test(contract) || !validDate(cd))
    return {
      error: "Enter the verified contract number and date for this firm.",
    };
  if (!rows.length) return { error: "Select at least one board." };
  if (lines.some((t) => !t.ready))
    return {
      error: "Complete the route and train numbers for each selected train.",
    };
  const multi = lines.length > 1,
    mix = hasNew && hasWarranty;
  const items = rows.map((r) => r.name.replace(" boards", "").toLowerCase());
  const join = (a: string[]) =>
    a.length === 1 ? a[0] : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  const description = join(items) + " boards";
  const heading =
    session?.settings.defaults?.heading ??
    "Demand for Supply and Pasting of Panel and Destination Boards";
  const service = multi
    ? "the trains listed below"
    : "Train Nos. " + lines[0].numbers + " (" + lines[0].title + ")";
  const subject =
    "Supply and pasting of vinyl-coated " +
    description +
    " for " +
    service +
    ".";
  const body =
    "Under the above contract, your firm is requested to supply and paste the following boards on the designated coaches.";
  for (let font = 15.5; font >= 12; font -= 0.5) {
    const nodes: React.ReactNode[] = [];
    const compact = (font - 12) / 3.5,
      lh = font * 1.36,
      gap = 6 + 8 * compact,
      L = 48 + 14 * compact,
      R = 794 - L,
      W = R - L;
    let y = 24;
    function width(v: string, size: number, bold = false) {
      ctx.font = (bold ? "bold " : "") + size + "px Arial";
      return ctx.measureText(v).width;
    }
    function text(
      v: string,
      x: number,
      base: number,
      size = font,
      b = false,
      align: "start" | "middle" | "end" = "start",
      extra = 0,
    ) {
      nodes.push(
        <text
          key={nodes.length}
          x={x}
          y={base}
          fontSize={size}
          fontWeight={b ? 700 : 400}
          textAnchor={align}
          wordSpacing={extra}
        >
          {v}
        </text>,
      );
    }
    function wrap(v: string, w: number, size: number, b = false) {
      const a: string[] = [];
      let line = "";
      for (const token of v.trim().split(/\s+/)) {
        if (line && width(line + " " + token, size, b) > w) {
          a.push(line);
          line = "";
        }
        if (width(token, size, b) <= w) {
          line += (line ? " " : "") + token;
          continue;
        }
        for (const c of (line ? " " : "") + token) {
          if (width(line + c, size, b) > w) {
            a.push(line);
            line = "";
          }
          line += c;
        }
      }
      return [...a, line];
    }
    function paragraph(v: string, bold = false, justify = false) {
      const a = wrap(v, W - 6, font, bold);
      a.forEach((s, j) => {
        const extra =
          (W - 6 - width(s, font)) / Math.max(1, s.split(" ").length - 1);
        text(
          s,
          L,
          y + font,
          font,
          bold,
          "start",
          justify && j < a.length - 1 && extra < font * 0.7 ? extra : 0,
        );
        y += lh;
      });
    }
    function table(
      headers: string[],
      data: string[][],
      ratios: number[],
      left: number,
    ) {
      const size = font * 0.91;
      [headers, ...data].forEach((cells, j) => {
        const a = cells.map((s, k) => wrap(s, W * ratios[k] - 18, size, !j));
        const h =
          Math.max(...a.map((r) => r.length)) * size * 1.28 + 8 + compact * 5;
        let x = L;
        a.forEach((lines, k) => {
          const w = W * ratios[k];
          nodes.push(
            <rect
              key={nodes.length}
              x={x}
              y={y}
              width={w}
              height={h}
              fill={j ? "white" : "#e8eff6"}
              stroke="#67809a"
              strokeWidth=".8"
            />,
          );
          lines.forEach((s, l) =>
            text(
              s,
              x + (k === left ? 8 : w / 2),
              y +
                h / 2 +
                (l - (lines.length - 1) / 2) * size * 1.28 +
                size * 0.33,
              size,
              !j,
              k === left ? "start" : "middle",
            ),
          );
          x += w;
        });
        y += h;
      });
      y += gap;
    }
    const mm = 794 / 210,
      logo = prefs ? prefs.logoSize * mm : 62 + 26 * compact;
    nodes.push(
      <image
        key="logo"
        href={prefs?.logo || emblem}
        x={
          prefs?.align === "left"
            ? L
            : prefs?.align === "right"
              ? R - logo
              : 397 - logo / 2
        }
        y={y}
        width={logo}
        height={logo}
      />,
    );
    y += logo + gap;
    for (const s of wrap(heading, W - 6, 21, true)) {
      text(s, 397, y + 20, 21, true, "middle");
      y += 26;
    }
    y += gap;
    nodes.push(
      <path key="rule" stroke="#193655" d={"M" + L + " " + y + "H" + R} />,
    );
    y += gap;
    if (d.ref.trim())
      for (const s of wrap("No. " + d.ref.trim(), W * 0.55, font, true)) {
        text(s, L, y + font, font, true);
        y += lh;
      }
    text(
      depot.place + ", " + d.date,
      R,
      y + font - (d.ref.trim() ? lh : 0),
      font,
      true,
      "end",
    );
    if (!d.ref.trim()) y += lh;
    y += gap;
    paragraph("To,");
    paragraph(f.name, true);
    f.address
      .trim()
      .split(/\n/)
      .forEach((s) => paragraph(s));
    y += gap;
    paragraph("Subject: " + subject, true);
    y += gap * 0.6;
    paragraph(
      "Ref.: " +
        (/no\./i.test(contract) ? contract : "Contract No. " + contract) +
        " dated " +
        cd,
    );
    y += gap;
    paragraph(body, false, true);
    y += gap;
    if (multi)
      table(
        ["S. No.", "Train Nos.", "Demand type"],
        lines.map((t, i) => [
          String(i + 1),
          t.numbers,
          t.count[0] && t.count[1]
            ? "New + warranty"
            : t.count[1]
              ? "Under warranty"
              : "New demand",
        ]),
        [0.11, 0.61, 0.28],
        1,
      );
    table(
      [
        "S. No.",
        "Description of item",
        "Unit",
        ...(mix
          ? ["New Demand", "Under Warranty"]
          : [hasWarranty ? "Under Warranty" : "Quantity"]),
      ],
      rows.map((r, i) => [
        String(i + 1),
        r.name,
        "Nos.",
        ...(mix
          ? [String(r.n || "–"), String(r.w || "–")]
          : [String(r.n + r.w)]),
      ]),
      mix ? [0.11, 0.36, 0.1, 0.2, 0.23] : [0.11, 0.53, 0.13, 0.23],
      1,
    );
    paragraph(
      "Your authorized representative is requested to coordinate the work with the depot supervisor. The work shall be completed within the stipulated period in accordance with the approved designs, specifications and terms of the contract.",
      false,
      true,
    );
    y += gap;
    paragraph("This may kindly be treated as urgent.", true);
    if (prefs?.enclosure !== false) {
      y += gap / 2;
      paragraph("Encl.: Sample designs of the required boards.");
    }
    const top = y + 20 * mm;
    if (top + 2 * lh > 1080) continue;
    if (signed && prefs?.signature && session?.me?.role === "owner") {
      const w = prefs.signSize * mm,
        h = 16 * mm;
      nodes.push(
        <image
          key="sig"
          href={prefs.signature}
          x={R - w}
          y={top - h - 3}
          width={w}
          height={h}
          preserveAspectRatio="xMaxYMax meet"
        />,
      );
    }
    text(depot.sign_title, R, top + font, font, true, "end");
    text(depot.sign_zone, R, top + font + lh, font, true, "end");
    const letter = (
      <g
        fontFamily="Arial, sans-serif"
        fill="#152238"
        transform="scale(0.26448)"
      >
        <rect width="794" height="1123" fill="white" />
        {nodes}
      </g>
    );
    return {
      error: "",
      sheet: {
        id: "demand-letter",
        label: "Demand Letter",
        m: 7,
        s: 0,
        w: 210,
        h: 297,
        base: 1,
        cells: [],
        settings: defaults,
        letter,
      },
    };
  }
  return {
    error:
      "The demand exceeds one readable A4 page. Shorten the reference or split the train batch.",
  };
}
