import { session } from "../../cloud/client";
import { Project, sample } from "../../model";
import { catalog, choice, Item } from "../catalog";
import { firms, depots } from "./directory";
export const today = () =>
  new Date().toLocaleDateString("en-GB").replaceAll("/", "-");
export const validDate = (v: string) => {
  if (!/^\d{2}-\d{2}-\d{4}$/.test(v)) return false;
  const [d, m, y] = v.split("-").map(Number),
    date = new Date(y, m - 1, d);
  return (
    date.getDate() === d &&
    date.getMonth() === m - 1 &&
    date.getFullYear() === y
  );
};
export type Meta = NonNullable<Project["demand"]>;
export const meta = (p: Project): Meta =>
  p.demand ?? {
    firm: session?.settings.contracts?.[depots[0].code]?.firm ?? firms[0].id,
    depot: depots[0].code,
    date: today(),
    ref: "",
    include: false,
  };
function snapshot({
  batch,
  position,
  demand,
  printPreset,
  repeatSource,
  ...train
}: Project) {
  return train;
}
export function trains(p: Project) {
  const list: Project[] = [...(p.batch ?? [])];
  list.splice(p.position ?? 0, 0, p);
  return list;
}
export function activate(p: Project, list: Project[], index: number): Project {
  const all = list.map((t) => ({
    ...snapshot(t),
    trainId: t.trainId ?? crypto.randomUUID(),
  }));
  const [current] = all.splice(index, 1);
  return {
    ...current,
    position: index,
    batch: all,
    demand: meta(p),
    printPreset: p.printPreset,
    repeatSource: p.repeatSource,
  };
}
export function fresh() {
  const t = sample();
  t.head = ["", ""];
  t.routes = t.routes.map((r) => r.map(() => ""));
  return t;
}
export function route(t: Project) {
  const rs = t.link ? t.routes.slice(1) : [t.routes[0]];
  const title = [rs[0][3] || rs[0][2], ...rs.map((r) => r[5] || r[4])]
    .filter(Boolean)
    .join(" – ");
  const numbers = rs
    .map((r) =>
      r
        .slice(0, 2)
        .map((s) => s.trim())
        .filter(Boolean)
        .join("/"),
    )
    .filter(Boolean)
    .join(" & ");
  return {
    title,
    numbers,
    ready: rs.every(
      (r) =>
        !!(r[0].trim() || r[1].trim()) &&
        !!(r[2].trim() || r[3].trim()) &&
        !!(r[4].trim() || r[5].trim()),
    ),
  };
}
export const selected = (p: Project) =>
  catalog(p).filter((i) => choice(p, i.id, i.base).on);
export function split(t: Project, i: Pick<Item, "id" | "base">) {
  const opt = choice(t, i.id, i.base);
  const series = i.id.startsWith("7-")
    ? t.coach.series.find((r) => i.id.startsWith("7-" + r.id + "-"))
    : undefined;
  const full = opt.warranty ?? series?.warranty ?? t.warranty;
  const warranty = Math.min(opt.qty, opt.warrantyQty ?? (full ? opt.qty : 0));
  return [opt.qty - warranty, warranty];
}
export const categories = [
  "Destination boards",
  "Panel boards",
  "Coach indication boards",
];
export function summary(p: Project) {
  const totals = categories.map(() => [0, 0]);
  const lines = trains(p).flatMap((t) => {
    const items = selected(t);
    if (!items.length) return [];
    const count = [0, 0];
    for (const i of items) {
      const row = totals[i.m === 7 ? 2 : [1, 3].includes(i.m) ? 1 : 0];
      split(t, i).forEach((qty, k) => {
        row[k] += qty;
        count[k] += qty;
      });
    }
    return [{ ...route(t), count }];
  });
  const rows = totals
    .map(([n, w], j) => ({ name: categories[j], n, w }))
    .filter((r) => r.n + r.w);
  return {
    lines,
    rows,
    hasNew: rows.some((r) => r.n),
    hasWarranty: rows.some((r) => r.w),
  };
}
