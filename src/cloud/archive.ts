import { db } from "../store";
import { Project, checked } from "../model";
import { meta, trains, today, route } from "../features/demand/orders";
import { defaults, Settings, pages } from "../features/sheets";
import { selected } from "../features/demand/orders";
import { demandSheet } from "../features/demand/letter";
import { generate } from "../features/output";
import { withProgress } from "../features/ExportProgress";
import { api, session, permit } from "./client";
export type RecordInfo = {
  id: string;
  name: string;
  kind: string;
  depot: string;
  route: string;
  created: number;
  username?: string;
  source?: string;
  pending?: boolean;
};
export type Snapshot = {
  p: Project;
  mode: number;
  cfg: Settings;
  actual: boolean;
  repeat: boolean;
};
export const description = (p: Project) =>
  trains(p)
    .map((t) => {
      const r = route(t);
      return [r.numbers, r.title].filter(Boolean).join(" · ");
    })
    .join(" + ") || "Untitled train";
export const currentLayout = () => ({
  ...defaults,
  ...JSON.parse(localStorage.getItem("sheetConfig") || "{}"),
});
export const snapshot = (
  p: Project,
  mode: number,
  cfg: Settings = p.printPreset ?? currentLayout(),
  actual = p.printPreset?.actual ?? false,
  repeat = p.printPreset?.repeat ?? false,
): Snapshot => ({ p: { ...p, demand: meta(p) }, mode, cfg, actual, repeat });
export async function archive(
  name: string,
  data: Snapshot,
  kind = "project",
  source?: string,
) {
  const info = {
    name: name.trim().slice(0, 240) || description(data.p).slice(0, 240),
    kind,
    route: description(data.p),
    depot: meta(data.p).depot,
    created: Date.now(),
    source,
  };
  if (session?.me) {
    const result = await api("save", { ...info, data });
    return result.id as string;
  }
  const id = crypto.randomUUID();
  await db.table("orders").put({ ...info, id, data });
  return id;
}
export async function records(): Promise<RecordInfo[]> {
  if (session?.me) return api("list");
  return (await db.table("orders").orderBy("created").reverse().toArray()).map(
    ({ data, ...r }) => r,
  );
}
export async function read(id: string): Promise<Snapshot> {
  const v = session?.me
    ? await api("read", { id })
    : (await db.table("orders").get(id))?.data;
  return { ...v, p: checked(v.p) };
}
export function reorder(v: Snapshot): Snapshot {
  const d = meta(v.p);
  return { ...v, p: { ...v.p, demand: { ...d, date: today(), ref: "" } } };
}
export async function quickPDF(record: RecordInfo) {
  const data = reorder(await read(record.id));
  const { p, cfg, actual, repeat } = data;
  const batch = trains(p);
  const docs = batch.flatMap((owner, k) => {
    const items = selected(owner);
    const prefix = batch.length > 1 ? "T" + (k + 1) + " · " : "";
    return (actual ? items : pages(items, cfg)).map((i) => ({
      ...i,
      owner,
      label: prefix + i.label,
    }));
  });
  if (!docs.length) throw Error("No boards selected. Use Repeat & edit.");
  if (meta(p).include) {
    const { sheet, error } = demandSheet(p);
    if (!sheet) throw Error(error + " Use Repeat & edit.");
    docs.unshift({ ...sheet, owner: p });
  }
  await withProgress("Repeat order", (progress, signal) =>
    generate(
      p,
      docs,
      "Combined PDF",
      actual && repeat,
      actual && cfg.labels,
      "",
      progress,
      signal,
    ).then(async () => {
      try {
        await archive(record.name, data, "order", record.id);
      } catch {
        throw Error(
          "PDF downloaded. Could not record this export. Original project is unchanged.",
        );
      }
    }),
  );
}
