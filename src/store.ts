import { create } from "zustand";
import Dexie from "dexie";
import { Project, sample, checked, Part, Photo } from "./model";
function storage(name: string) {
  const d = new Dexie(name);
  d.version(1).stores({ library: "name", drafts: "name", photos: "name" });
  d.version(2).stores({ orders: "id,created" });
  return d;
}
export let db = storage("PanelNewStudio");
type Selection = { side: number; part: Part };
type Store = {
  locked?: boolean;
  p: Project;
  mode: number;
  sel?: Selection;
  undo: Project[];
  redo: Project[];
  status: string;
  ready: boolean;
  update: (next: Project, merge?: boolean) => void;
};
export const useStore = create<Store>((set, get) => ({
  p: sample(),
  mode: 1,
  undo: [],
  redo: [],
  ready: false,
  status: "Opening…",
  update: (next, merge = false) => {
    if (get().locked) return;
    const { p, undo } = get();
    set({ p: next, undo: merge ? undo : [...undo.slice(-39), p], redo: [] });
  },
}));
export const state = useStore.getState,
  set = useStore.setState;
export function patch(change: Partial<Project>, merge = false) {
  state().update({ ...state().p, ...change }, merge);
}
export function travel(forward = false) {
  if (state().locked) return;
  const { undo, redo, p } = state();
  if (forward && redo.length)
    set({
      p: redo[0],
      undo: [...undo, p],
      redo: redo.slice(1),
      sel: undefined,
    });
  if (!forward && undo.length)
    set({
      p: undo.at(-1)!,
      undo: undo.slice(0, -1),
      redo: [p, ...redo],
      sel: undefined,
    });
}
export function load(project: unknown) {
  state().update(checked(project));
  set({ sel: undefined });
}
export async function start(scope?: string) {
  if (scope) db = storage("RailStudio-" + scope);
  try {
    const v = await db.table("drafts").get("last");
    if (v) {
      const p = checked(v.p);
      if (v.p.link === undefined) p.link = [2, 3].includes(v.mode);
      set({ p, mode: v.mode });
    }
    set({ status: "Saved locally" });
  } catch {
    set({ status: "Use JSON backup" });
  }
  set({ ready: true });
  let timer = 0,
    version = 0;
  function save() {
    const { p, mode } = state(),
      id = version;
    db.table("drafts")
      .put({ name: "last", mode, p })
      .then(() => {
        if (version === id) set({ status: "Saved locally" });
      })
      .catch(() => set({ status: "Use JSON backup" }));
  }
  useStore.subscribe((a, b) => {
    if (a.p === b.p && a.mode === b.mode) return;
    version++;
    set({ status: "Saving…" });
    clearTimeout(timer);
    if (
      a.p.selection !== b.p.selection ||
      a.p.warranty !== b.p.warranty ||
      a.p.coach.series !== b.p.coach.series
    )
      save();
    else timer = window.setTimeout(save, 400);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
}
export async function photoFrom(file: File): Promise<Photo> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw Error("Choose JPEG, PNG or WebP");
  const reader = new FileReader();
  const src = await new Promise<string>((ok, no) => {
    reader.onload = () => ok(String(reader.result));
    reader.onerror = no;
    reader.readAsDataURL(file);
  });
  const im = new Image();
  im.src = src;
  await im.decode();
  return {
    name: file.name,
    src,
    x: 50,
    y: 50,
    zoom: 1,
    weight: 1,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    opacity: 100,
  };
}
