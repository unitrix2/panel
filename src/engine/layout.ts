import { height, key, Part, Project, Style, clamp } from "../model";
const measure = document.createElement("canvas").getContext("2d")!;
export function typography(part: Part, p: Project, a: Style) {
  const font = a.font || (part.hi ? "Nirmala UI" : "Arial");
  const size = ((a.size ?? part.baseSize ?? 36) * p.size) / 100;
  const weight = a.bold === false ? 400 : 700;
  measure.font = weight + " " + size + 'px "' + font + '", Arial, sans-serif';
  const value = part.value || "";
  const natural =
    measure.measureText(value).width + (a.spacing || 0) * value.length;
  const desired =
    (((natural * (a.wide ?? part.baseWide ?? 100)) / 100) * p.wide) / 100;
  const limit = a.width ?? part.w;
  return {
    font,
    size,
    weight,
    natural,
    desired,
    length: Math.max(1, Math.min(limit, desired)),
    value,
  };
}
export function layout(p: Project, m: number, s: number) {
  const H = height(m),
    parts: Part[] = [],
    rev = s % 2 === 1;
  const style = (id: string) => p.styles[key(m, s, id)] || {};
  const put = (a: Part) => {
    parts.push(a);
    return a;
  };
  function txt(
    id: string,
    role: string,
    row: number,
    label: string,
    x: number,
    y: number,
    w: number,
    size: number,
    value: string,
    hi = false,
    field?: [number, number],
    wide = 100,
  ) {
    return put({
      id,
      role,
      row,
      kind: "text",
      label,
      x,
      y,
      w,
      h: size,
      baseSize: size,
      baseWide: wide,
      value,
      hi,
      field,
    });
  }
  put({
    id: "paper",
    role: "paper",
    kind: "background",
    label: "Board background",
    row: -1,
    x: 0,
    y: 0,
    w: 1220,
    h: H,
  });
  if (m === 1 || m === 3)
    put({
      id: "curve",
      role: "curve",
      kind: "curve",
      label: "Footer curve",
      row: -1,
      x: 0,
      y: H,
      w: 1220,
      h: m === 1 ? 100 : 40,
    });
  if (m === 2 || m === 3)
    put({
      id: "divider",
      role: "divider",
      kind: "divider",
      label: "Divider",
      row: -1,
      x: 610,
      y: H / 2,
      w: 1182,
      h: 2,
    });
  function arrow(
    row: number,
    x: number,
    y: number,
    k: number,
    reverse = false,
  ) {
    const id = "arrow" + row,
      r = p.routes[row],
      a = style(id),
      h = a.height ?? 44 * k;
    put({
      id,
      kind: "arrow",
      role: "arrow",
      row,
      label: "Direction arrows",
      x,
      y,
      w: 188 * k,
      h: 44 * k,
    });
    for (let i = 0; i < 2; i++) {
      const n = reverse ? 1 - i : i,
        sz = 35 * k;
      txt(
        "number" + row + "-" + i,
        i ? "lower" : "upper",
        row,
        i ? "Lower number" : "Upper number",
        x,
        y + (i ? 1 : -1) * (h * 0.28 + (a.gap ?? 7 * k)) + (i ? sz * 0.76 : 0),
        185 * k,
        sz,
        r[n],
        false,
        [row, n],
      );
    }
  }
  function stations(
    row: number,
    left: number,
    right: number,
    y: number,
    sz: number,
    gap: number,
    w: number,
    reverse = false,
  ) {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const n = (reverse ? 1 - i : i) * 2 + 2 + j;
        txt(
          "station" + row + "-" + i + "-" + j,
          j ? "en" : "hi",
          row,
          (i ? "Right" : "Left") + " station · " + (j ? "English" : "Hindi"),
          i ? right : left,
          y + (j ? gap : 0),
          w,
          j ? sz * 0.79 : sz,
          p.routes[row][n],
          !j,
          [row, n],
        );
      }
  }
  const r = p.routes[0],
    legs = p.routes.length - 1;
  if (m === 4) {
    const factor = 2 / legs,
      step = 900 / legs;
    for (let i = 0; i <= legs; i++) {
      const n = rev ? legs - i : i,
        j = n === 0 ? 1 : n,
        k = n === 0 ? 2 : 4;
      for (let l = 0; l < 2; l++)
        txt(
          "station0-" + i + "-" + l,
          l ? "en" : "hi",
          0,
          "Station " + (n + 1) + (l ? " · English" : " · Hindi"),
          160 + i * step,
          l ? 117 : 72,
          Math.min(290, step * 0.64),
          l ? 34 : 43,
          p.routes[j][k + l],
          !l,
          [j, k + l],
        );
      if (i < legs)
        arrow(
          rev ? legs - i : i + 1,
          160 + (i + 0.5) * step,
          76,
          0.74 * factor,
          rev,
        );
    }
  }
  if (m === 5 || m === 6) {
    const text = m === 6 ? p.general : r.slice(6, 8);
    const inline = m === 6 || s === 2;
    for (let j = 0; j < 2; j++) {
      if (!inline && s < 2 && s !== j) continue;
      const t = txt(
        "plain" + j,
        j ? "en" : "hi",
        0,
        j ? "English" : "Hindi",
        inline ? (j ? 920 : 302) : 610,
        inline ? 105 : s === 3 ? (j ? 137 : 65) : 110,
        inline ? 520 : 1150,
        inline ? (j ? 71 : 78) : s === 3 ? 57 : 94,
        text[j],
        !j,
        m === 6 ? undefined : [0, 6 + j],
      );
      if (m === 6) t.role = "general";
    }
    if (inline)
      put({
        id: "slash",
        role: "slash",
        kind: "divider",
        label: "Separator",
        row: 0,
        x: 610,
        y: 76,
        w: 95,
        h: 12,
      });
  }
  if (m === 0) {
    stations(0, rev ? 222 : 250, rev ? 950 : 1000, 68, 59, 58, 444, rev);
    arrow(0, rev ? 548 : 644, 78, 1.02, rev);
  }
  if (m === 1) {
    for (let i = 0; i < 2; i++) {
      txt(
        "corner" + i,
        "corner",
        0,
        i ? "DN corner" : "UP corner",
        i ? 1126 : 95,
        54,
        31 * 5.65,
        31,
        r[i] + (i ? " DN" : " UP"),
        false,
        [0, i],
      );
      txt(
        "heading" + i,
        "heading" + i,
        0,
        "Route heading",
        610,
        i ? 134 : 68,
        i ? 1120 : 800,
        i ? 47 : 54,
        p.auto ? [r[i + 2], r[i + 4]].filter(Boolean).join(" - ") : p.head[i],
        !i,
      );
      txt(
        "train" + i,
        "train" + i,
        0,
        "Train name",
        610,
        i ? 258 : 208,
        i ? 1140 : 1150,
        i ? 44 : 57,
        r[i + 6],
        !i,
        [0, i + 6],
      );
    }
    stations(0, rev ? 235 : 316, rev ? 914 : 971, 323, 50, 54, 434, rev);
    arrow(0, rev ? 498 : 676, 332, 0.92, rev);
  }
  if (m === 2) {
    const widths = [1, 2].map((row) => {
      const a = style("badge" + row),
        t = style("name" + row);
      const part: Part = {
        id: "",
        kind: "text",
        role: "",
        row,
        label: "",
        x: 0,
        y: 0,
        w: 600,
        h: 32,
        baseSize: s ? 31 : 34,
        baseWide: s ? 77 : 100,
        hi: !s,
        value: p.routes[row][6 + s],
      };
      return clamp(
        a.shape === "auto"
          ? typography(part, p, t).desired + 2 * (a.padding ?? 10)
          : a.shape === "manual"
            ? (a.width ?? 300)
            : s
              ? 292
              : 270,
        105,
        560,
      );
    });
    for (let i = 0; i < 2; i++) {
      const row = i + 1,
        y = i * 76.5,
        r = p.routes[row],
        x = s ? 35 : 26,
        w = p.locks.badges ? Math.max(...widths) : widths[i],
        id = "badge" + row,
        a = style(id);
      put({
        id,
        kind: "badge",
        role: "badge",
        row,
        label: "Name badge " + row,
        x: x + w / 2,
        y: y + 38,
        w,
        h: 52,
      });
      txt(
        "name" + row,
        "badgeText",
        row,
        "Train name " + row,
        x + w / 2,
        y + 51,
        Math.max(20, w - 2 * (a.padding ?? 10)),
        s ? 31 : 34,
        r[6 + s],
        !s,
        [row, 6 + s],
        s ? 77 : 100,
      ).white = true;
      const start = p.locks.reflow ? x + w + 12 : 335,
        free = 1200 - start;
      const ax = start + free * 0.46;
      const leftEnd = ax - 84,
        rightStart = ax + 84;
      txt(
        "station" + row + "-0-" + s,
        s ? "en" : "hi",
        row,
        "From · " + row,
        (start + leftEnd) / 2,
        y + 52,
        leftEnd - start,
        s ? 36 : 39,
        r[2 + s],
        !s,
        [row, 2 + s],
        s ? 76 : 100,
      );
      txt(
        "station" + row + "-1-" + s,
        s ? "en" : "hi",
        row,
        "To · " + row,
        (rightStart + 1200) / 2,
        y + 52,
        1200 - rightStart,
        s ? 36 : 39,
        r[4 + s],
        !s,
        [row, 4 + s],
        s ? 76 : 100,
      );
      arrow(row, ax, y + 37, 0.67);
    }
  }
  if (m === 3)
    for (let i = 0; i < 2; i++) {
      const row = i + 1,
        y = i * 228,
        r = p.routes[row];
      txt(
        "link" + row,
        "link",
        row,
        "Train title " + row,
        610,
        y + 67,
        1140,
        i ? 43 : 49,
        [r[8], r[9]].filter(Boolean).join(" / "),
        true,
        undefined,
        91,
      );
      stations(row, 300, 950, y + 143, 46, 43, 452);
      arrow(row, 610, y + 153, 0.74);
    }

  if ((m === 2 || m === 3) && legs > 2) {
    const factor = 2 / legs;
    for (const a of parts) {
      if (a.id === "divider") {
        a.y = H / legs;
        continue;
      }
      if (a.row < 1) continue;
      a.y *= factor;
      a.h *= factor;
      if (a.baseSize) a.baseSize *= factor;
      if (a.kind === "arrow") a.w *= factor;
    }
    for (let j = 3; j <= legs; j++) {
      put({
        ...parts.find((a) => a.id === "divider")!,
        id: "divider" + j,
        y: ((j - 1) * H) / legs,
      });
      for (const orig of parts.filter((a) => a.row === 2)) {
        const a = {
          ...orig,
          id: orig.id.replace("2", String(j)),
          row: j,
          y: orig.y + ((j - 2) * H) / legs,
          label: orig.label.replace("2", String(j)),
        };
        if (orig.field) {
          a.field = [j, orig.field[1]];
          a.value = p.routes[j][orig.field[1]];
        }
        if (orig.role === "link")
          a.value = p.routes[j].slice(8, 10).join(" / ");
        put(a);
      }
    }
  }
  if (s < 2 || m === 5) return parts;
  const hi = s < 4;
  return parts.filter((a) => {
    if (a.id === "slash") return false;
    if (a.kind !== "text") return true;
    if (a.role === "link") {
      a.value = p.routes[a.row][hi ? 8 : 9];
      a.hi = hi;
      a.field = [a.row, hi ? 8 : 9];
      return true;
    }
    if (!/^(station|heading|train|plain)/.test(a.id)) return true;
    if (!!a.hi !== hi) return false;
    const scale = 2 / legs;
    let size = hi ? 82 : 68,
      center = 76.5;
    if (m === 6) {
      a.x = 610;
      a.w = 1150;
      size = 94;
    }
    if (m === 4) size = hi ? 64 : 54;
    if (m === 3) {
      size = (hi ? 60 : 52) * scale;
      center = ((a.row - 1) * 228 + 153) * scale;
    }
    if (m === 1) {
      if (a.id.startsWith("heading")) {
        center = 83;
        size = hi ? 72 : 61;
        a.w = 810;
      } else if (a.id.startsWith("train")) {
        center = 207;
        size = hi ? 86 : 70;
      } else {
        center = 332;
        size = hi ? 67 : 57;
      }
    }
    a.baseSize = a.h = size;
    a.y = center + size * (hi ? 0.34 : 0.36);
    return true;
  });
}
