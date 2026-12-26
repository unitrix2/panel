import { z } from "zod";
export const names = [
  "Destination",
  "Panel",
  "Link name plate",
  "Link panel",
  "Link destination",
  "Name plate",
  "Unreserved",
  "Coach indication",
];
export const samples = [
  [
    "04167",
    "04168",
    "कानपुर सेन्ट्रल",
    "KANPUR CENTRAL",
    "उधना जं.",
    "UDHANA Jn.",
    "साप्ताहिक पर्व विशेष गाड़ी",
    "WEEKLY FESTIVAL SPECIAL TRAIN",
  ],
  [
    "12451",
    "12452",
    "कानपुर सेन्ट्रल",
    "KANPUR CENTRAL",
    "नई दिल्ली",
    "NEW DELHI",
    "श्रमशक्ति एक्सप्रेस",
    "SHRAMSHAKTI EXP.",
    "श्रमशक्ति एक्सप्रेस",
    "SHRAM SHAKTI EXP.",
  ],
  [
    "20452",
    "20451",
    "नई दिल्ली",
    "NEW DELHI",
    "सोगरिया",
    "SOGARIYA",
    "इ. सुपर. एक्सप्रेस",
    "INTERCITY SUPERFAST EXP.",
    "इन्टरसिटी सुपरफास्ट एक्सप्रेस",
    "INTERCITY SUPERFAST EXP.",
  ],
];
const photo = z.object({
  src: z.string().regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  zoom: z.number().min(1),
  weight: z.number().positive(),
  brightness: z.number(),
  contrast: z.number(),
  saturation: z.number(),
  opacity: z.number(),
});
export type Photo = z.infer<typeof photo>;
export const background = z.object({
  images: z.array(photo),
  sameOrder: z.boolean().optional(),
  opacity: z.number(),
  blend: z.number(),
  visible: z.boolean(),
  brightness: z.number(),
  contrast: z.number(),
  saturation: z.number(),
});
export type Background = z.infer<typeof background>;
export const blankBg = (): Background => ({
  images: [],
  opacity: 18,
  blend: 25,
  visible: true,
  brightness: 100,
  contrast: 100,
  saturation: 100,
});
export const nodeStyle = z
  .object({
    x: z.number(),
    y: z.number(),
    size: z.number(),
    wide: z.number(),
    height: z.number(),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    font: z.string(),
    bold: z.boolean(),
    spacing: z.number(),
    angle: z.number(),
    hidden: z.boolean(),
    locked: z.boolean(),
    weight: z.number(),
    radius: z.number(),
    padding: z.number(),
    shape: z.enum(["fixed", "auto", "manual"]),
    align: z.enum(["start", "middle", "end"]),
    depth: z.number(),
    decoration: z.string(),
    footerOptions: z.record(
      z.string(),
      z.record(z.string(), z.number().finite().min(-200).max(500)),
    ),
    footerScale: z.number().min(30).max(210),
    footerGap: z.number().min(0).max(12),
    footerColors: z.record(
      z.string(),
      z.array(z.string().regex(/^#[0-9a-f]{6}$/i)),
    ),
    thickness: z.number().min(0).max(90),
    gap: z.number(),
    head: z.number(),
    text: z.string(),
    dash: z.number(),
    width: z.number(),
    opacity: z.number(),
    z: z.number(),
  })
  .partial();
export type Style = z.infer<typeof nodeStyle>;
export const initialLocks = {
  rows: true,
  columns: true,
  fonts: true,
  colors: true,
  arrow: true,
  center: true,
  equal: true,
  badges: true,
  reflow: true,
  sync: true,
  links: false,
  snap: false,
  languageGap: false,
};
export type Lock = keyof typeof initialLocks;

const positive = z.number().int().min(1).max(999);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const coach = z.object({
  series: z.array(
    z.object({
      id: z.string(),
      prefix: z.string(),
      from: positive,
      to: positive,
      qty: positive,
      single: z.boolean(),
      warranty: z.boolean().optional(),
    }),
  ),
  style: z.enum(["fraction", "simple", "both"]),
  double: z.boolean(),
  doubleSimple: z.boolean(),
  width: positive,
  height: positive,
  letter: z.number(),
  digit: z.number(),
  line: z.number(),
  gap: z.number(),
  span: z.number(),
  ink: hex,
  rule: hex,
  background: hex,
  border: z.number(),
  font: z.string(),
  numberFont: z.string(),
  letterWidth: z.number(),
  digitWidth: z.number(),
});
export type Coach = z.infer<typeof coach>;
export const coachDefaults = (): Coach => ({
  series: [
    { id: "s", prefix: "S", from: 1, to: 5, qty: 1, single: false },
    { id: "a", prefix: "A", from: 1, to: 1, qty: 1, single: false },
  ],
  style: "fraction",
  double: true,
  doubleSimple: false,
  width: 300,
  height: 260,
  letter: 93,
  digit: 95,
  line: 3,
  gap: 15,
  span: 74,
  ink: "#211a65",
  rule: "#bf3646",
  background: "#ffffff",
  border: 1,
  font: "Arial",
  numberFont: "Arial",
  letterWidth: 100,
  digitWidth: 100,
});
const trainSchema = z.object({
  hindiFields: z
    .record(
      z.string(),
      z.object({ english: z.string(), hindi: z.string(), manual: z.boolean() }),
    )
    .optional(),
  trainId: z.string().optional(),
  warranty: z.boolean().optional(),
  version: z.literal(1),
  sizingVersion: z.number().optional(),
  link: z.boolean().default(false),
  coach: coach.default(coachDefaults),
  plain: z.enum(["hi", "en", "inline", "stack", "separate"]).default("inline"),
  general: z
    .tuple([z.string(), z.string()])
    .default(["अनारक्षित", "UNRESERVED"]),
  selection: z
    .record(
      z.string(),
      z.object({
        on: z.boolean(),
        qty: positive,
        custom: z.string().optional(),
        warranty: z.boolean().optional(),
        warrantyQty: z.number().int().nonnegative().optional(),
        customNumber: z.string().optional(),
      }),
    )
    .default({}),
  variants: z
    .record(z.string(), z.array(z.number().int().min(0).max(5)))
    .default({}),
  linkedQty: z.array(z.number()).default([]),
  sequence: z.array(z.string()).default([]),
  order: z.array(z.number()).default([]),
  routes: z
    .array(z.array(z.string()).min(8))
    .min(3)
    .refine((a) => a.slice(1).every((r) => r.length >= 10)),
  head: z.array(z.string()).length(2),
  auto: z.boolean(),
  styles: z.record(z.string(), nodeStyle),
  locks: z.record(z.string(), z.boolean()),
  bg: z.array(background).min(8),
  ink: z.string().regex(/^#[0-9a-f]{6}$/i),
  size: z.number(),
  wide: z.number(),
  border: z.number(),
  bgSync: z.boolean(),
  sharedPhotos: z.boolean().optional(),
  qty: z.array(z.number()).length(7),
});
export const schema = trainSchema.extend({
  repeatSource: z.string().optional(),
  printPreset: z
    .object({
      actual: z.boolean(),
      repeat: z.boolean(),
      paper: z.string(),
      coachRows: positive,
      coachCols: positive,
      coachAuto: z.boolean(),
      w: z.number().positive(),
      h: z.number().positive(),
      landscape: z.boolean(),
      margin: z.number(),
      gap: z.number(),
      font: z.number(),
      color: z.string(),
      caption: z.string(),
      labels: z.boolean(),
    })
    .optional(),
  batch: z.array(trainSchema).optional(),
  position: z.number().int().nonnegative().optional(),
  demand: z
    .object({
      firm: z.string(),
      depot: z.string(),
      date: z.string(),
      ref: z.string(),
      include: z.boolean(),
      contract: z.string().optional(),
      contractDate: z.string().optional(),
    })
    .optional(),
});
export type Project = z.infer<typeof schema>;
export const sample = (): Project => ({
  version: 1,
  sizingVersion: 1,
  link: false,
  coach: coachDefaults(),
  general: ["अनारक्षित", "UNRESERVED"],
  plain: "inline",
  selection: {},
  variants: {},
  linkedQty: [],
  sequence: [],
  order: [],
  routes: structuredClone(samples),
  head: ["कानपुर सेन्ट्रल - उधना जं0", "KANPUR CENTRAL - UDHANA Jn."],
  auto: true,
  styles: {},
  locks: { ...initialLocks },
  bg: Array.from({ length: 17 }, blankBg),
  ink: "#1b155f",
  size: 100,
  wide: 100,
  border: 2,
  bgSync: true,
  sharedPhotos: true,
  qty: Array(7).fill(1),
});
export type Part = {
  id: string;
  kind: "text" | "arrow" | "badge" | "curve" | "divider" | "background";
  role: string;
  row: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  value?: string;
  hi?: boolean;
  field?: [number, number];
  baseSize?: number;
  baseWide?: number;
  white?: boolean;
};
export const key = (mode: number, side: number, id: string) =>
  [mode, side, id].join(":");
// Preserve existing project slots while sharing across directions and languages.
export const bgIndex = (_p: Project, m: number, _s: number) =>
  [0, 2, 4, 6, 8, 10, 15, 16][m];
export const directionalPhotos = (m: number) => [0, 1, 4].includes(m);
export const reversePhotos = (bg: Background, m: number, s: number) =>
  directionalPhotos(m) && s % 2 === 1 && !bg.sameOrder && bg.images.length > 1;
export const photoRenderKey = (p: Project, m: number, s: number) => {
  const index = bgIndex(p, m, s);
  return String(index) + (reversePhotos(p.bg[index], m, s) ? "-dn" : "");
};
export { logicalHeight as height } from "./engine/dimensions";
export const clamp = (v: number, a: number, b: number) =>
  Math.min(b, Math.max(a, v));
export function checked(v: unknown) {
  const p = schema.parse(v);
  if (p.batch) p.batch = p.batch.map((t) => checked(t));
  if (!p.sizingVersion && p.coach.width === 320 && p.coach.height === 250) {
    p.coach.width = 300;
    p.coach.height = 260;
  }
  p.sizingVersion = 1;
  p.locks = { ...initialLocks, ...p.locks };
  while (p.bg.length < 17) p.bg.push(blankBg());
  if (!p.sharedPhotos) {
    for (const m of [0, 1, 2, 4, 5]) {
      const n = bgIndex(p, m, 0);
      const active = m === 5 ? sides(p, m) : m !== 2 && p.bgSync ? [0] : [0, 1];
      const source = active
        .map((s) => n + s)
        .find((i) => p.bg[i]?.images.length);
      if (source !== undefined && source !== n)
        [p.bg[n], p.bg[source]] = [p.bg[source], p.bg[n]];
    }
    p.sharedPhotos = true;
  }
  return p;
}

export function routeChange(p: Project, j: number, i: number, v: string) {
  const routes = p.routes.map((r) => [...r]);
  routes[j][i] = v;
  if (j > 1 && (i === 2 || i === 3)) routes[j - 1][i + 2] = v;
  if (j > 0 && j < routes.length - 1 && (i === 4 || i === 5))
    routes[j + 1][i - 2] = v;
  return routes;
}
export const modes = (link: boolean) =>
  link ? [4, 3, 2, 6, 7] : [0, 1, 5, 6, 7];
const defaultSides = (p: Project, m: number) =>
  m === 5
    ? p.plain === "separate"
      ? [0, 1]
      : [["hi", "en", "inline", "stack"].indexOf(p.plain)]
    : [3, 6, 7].includes(m)
      ? [0]
      : [0, 1];
// Bilingual, Hindi and English each own a pair of direction slots.
export const sides = (p: Project, m: number) =>
  m !== 5 && p.variants[m]?.length ? p.variants[m] : defaultSides(p, m);
export const title = (m: number, s: number): string =>
  s >= 2 && m !== 5
    ? title(m, s % 2) + " · " + (s < 4 ? "Hindi" : "English")
    : m === 3
      ? "Combined"
      : m === 6
        ? "Unreserved"
        : [2, 5].includes(m)
          ? ["Hindi", "English", "Bilingual", "Two lines"][s]
          : s
            ? "DN"
            : "UP";
