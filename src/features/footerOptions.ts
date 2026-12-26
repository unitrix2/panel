import type { Style } from "../model";
export type Option = [string, string, number, number, number, number?];
const gap = (label: string): Option => ["spacing", label, 5, 0, 12];
const bend: Option = ["bend", "Curve depth %", 100, 0, 155];
const width: Option = ["span", "Reach %", 100, 40, 108];
const base: Option = ["base", "Base thickness", 0, 0, 38];
const band: Option = ["band", "Stripe thickness %", 100, 40, 145];
const stripes: Option[] = [
  ["orange", "Upper stripe %", 100, 50, 150],
  ["white", "White stripe %", 100, 50, 150],
  ["green", "Lower stripe %", 100, 50, 150],
];
const count: Option = ["count", "Line count", 4, 2, 8];
export function options(id: string, h: number): [Option[], Option[]] {
  switch (id) {
    case "classic":
      return [
        [
          ["depth", "Curve depth", h, 5, 170],
          ["thickness", "Thickness", 5, 0, 90, 0.5],
        ],
        [
          ["round", "Roundness", 50, 0, 100],
          ["edge", "Side height adjustment", 0, -60, 80],
        ],
      ];
    case "wave":
      return [
        [
          bend,
          ["main", "Main thickness %", 100, 50, 150],
          ["second", "Accent thickness %", 100, 40, 160],
        ],
        [gap("Wave gap"), ["line", "White line %", 100, 0, 200]],
      ];
    case "india":
      return [
        [bend, base, band],
        [gap("White band spacing"), ...stripes],
      ];
    case "speed":
      return [
        [
          width,
          ["slope", "Angle %", 100, 30, 150],
          ["weight", "Thickness", 16, 3, 24],
        ],
        [count, gap("Line spacing"), ["tip", "Tip width", 0, 0, 10]],
      ];
    case "track":
      return [
        [bend, gap("Rail separation"), ["rail", "Rail thickness", 10, 5, 18]],
        [
          ["ties", "Sleeper count", 48, 16, 72],
          ["tieW", "Sleeper width", 14, 3, 26],
          ["tieH", "Sleeper length", 60, 30, 85],
        ],
      ];
    case "royal":
      return [
        [bend, base, ["gold", "Gold line width", 5, 1, 16]],
        [
          gap("Border gap"),
          ["corner", "Ornament %", 100, 30, 135],
          ["flower", "Flower %", 100, 20, 140],
        ],
      ];
    case "angles":
      return [
        [
          width,
          ["angle", "Slope %", 100, 30, 135],
          ["inner", "Inner triangle %", 100, 30, 130],
        ],
        [gap("Layer inset"), ["shine", "Highlight %", 26, 0, 100]],
      ];
    case "train":
      return [
        [
          ["engine", "Engine size %", 100, 55, 110],
          ["cars", "Coaches per side", 2, 1, 4],
          ["length", "Coach length %", 100, 45, 100],
        ],
        [
          ["space", "Coupling gap", 7, 2, 28],
          ["window", "Window size %", 100, 40, 125],
          ["rail", "Track thickness", 4, 1, 14],
        ],
      ];
    case "sweep":
      return [
        [width, bend, base, band],
        [
          gap("Upper edge lift"),
          ["centre", "Centre gap", 28, 0, 400],
          ["tip", "Tip width", 0, 0, 10],
          ...stripes,
        ],
      ];
    case "diamond":
      return [
        [
          ["v", "V depth %", 100, 20, 145],
          base,
          ["stripe", "Accent thickness", 10, 0, 24],
        ],
        [
          ["dw", "Diamond width %", 100, 20, 180],
          ["dh", "Diamond height %", 100, 15, 150],
          gap("Diamond lift"),
          ["offset", "Vertical offset", 0, -60, 8],
          ["tone", "Diamond intensity %", 20, 0, 100],
        ],
      ];
    default:
      return [
        [
          ["bar", "Base thickness", 39, 4, 90],
          ["line", "Line thickness", 7, 1, 25],
        ],
        [
          gap("Line gap"),
          ["length", "Line length %", 100, 10, 100],
          ["count", "Line count", 1, 1, 3],
        ],
      ];
  }
}
export const scale: Option = ["scale", "Height %", 100, 30, 210];
export function values(b: Style, id: string, h: number) {
  const raw = b.footerOptions?.[id] ?? {};
  const v: Record<string, number> = {};
  for (const [key, , d, min, max, step] of [scale, ...options(id, h).flat()]) {
    const legacy =
      key === "scale" && id !== "classic"
        ? b.footerScale
        : key === "spacing"
          ? b.footerGap
          : key === "depth"
            ? b.depth
            : key === "thickness"
              ? b.thickness
              : undefined;
    const n = raw[key] ?? legacy ?? d;
    v[key] = Math.min(max, Math.max(min, step ? n : Math.round(n)));
  }
  for (const k of [
    "asym",
    "unequal",
    "equal",
    "hideFlower",
    "hideCorner",
    "hideDiamond",
    "free",
    "straight",
  ])
    v[k] = raw[k] ? 1 : 0;
  v.right = v.asym ? Math.max(35, Math.min(165, raw.right ?? 100)) : 100;
  return v;
}
