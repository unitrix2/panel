import { api, session } from "./client";
import { db, state, set, useStore } from "../store";
import { snapshot, description, Snapshot } from "./archive";
import { create } from "zustand";
import { checked } from "../model";
import { meta } from "../features/demand/orders";
export type Head = {
  id: string;
  rev: number;
  name: string;
  route: string;
  username: string;
  depot: string;
  editor: string;
  editorId: string;
  uid: string;
  keywords?: string;
  linked?: number;
  created: number;
  exports: number;
  updated: number;
  edit: boolean;
  remove: boolean;
  promote: boolean;
  shared: string;
  deleted: number;
  star: boolean;
  own: boolean;
};
type Sync = {
  head?: Head;
  dirty: boolean;
  saving: boolean;
  error: string;
  online: boolean;
  last: number;
  peers: string[];
  candidate?: string;
};
export const sync = create<Sync>(() => ({
  dirty: false,
  saving: false,
  error: "",
  online: true,
  last: 0,
  peers: [],
}));
const get = sync.getState,
  change = sync.setState;
let skipBlank = false,
  timer = 0,
  switching = false,
  running: Promise<void> | undefined;
function stash() {
  const { head, dirty, candidate } = get();
  return db
    .table("drafts")
    .put({
      name: "cloud",
      p: state().p,
      mode: state().mode,
      head,
      dirty,
      candidate,
    })
    .catch(() => {
      set({ status: "Local draft failed" });
    });
}
export async function health() {
  const me = session?.me;
  if (!me) return;
  try {
    const { peers } = await api("health", { id: get().head?.id });
    change({ online: true, peers: peers.map((r: any) => r.username) });
    if (get().dirty && !get().saving && !get().error.includes("conflict"))
      void flush();
  } catch {
    change({ online: false, peers: [] });
  }
}
export function install() {
  useStore.subscribe((s, old) => {
    if (switching || s.p === old.p) return;
    if (skipBlank) {
      skipBlank = false;
      void stash();
      return;
    }
    change({
      dirty: true,
      error: "",
      candidate: get().candidate || crypto.randomUUID(),
    });
    clearTimeout(timer);
    void stash();
    timer = window.setTimeout(flush, 1600);
  });
  window.addEventListener("online", health);
  window.addEventListener("offline", () => change({ online: false }));
  setInterval(() => {
    if (!document.hidden) void health();
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void flush();
    else void health();
  });
  window.addEventListener("beforeunload", (e) => {
    if (get().dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void flush(true);
    }
  });
}
export async function resume() {
  const v = await db.table("drafts").get("cloud");
  if (v?.dirty) {
    change({ head: v.head, dirty: true, candidate: v.candidate });
    set({ p: checked(v.p), mode: v.mode, locked: false });
  } else if (v?.head) {
    try {
      const x = await api("open", { id: v.head.id, preview: true });
      await display(x.data, x.head);
    } catch {
      set({ locked: true });
      change({
        head: { ...v.head, edit: false },
        error: "Reopen from Projects",
      });
    }
  }
  install();
  if (v?.dirty) void flush();
  else if (v?.head) void health();
}
export async function flush(force = false) {
  if (!session?.me) return;
  if (running) {
    await running;
    if (!get().dirty || get().error) return;
  }
  if (state().locked || (!get().dirty && (!force || get().head))) return;
  if (running) return running;
  const { p, mode } = state(),
    { head } = get();

  const candidate = get().candidate || crypto.randomUUID();
  change({ saving: true, error: "", dirty: true, candidate });
  running = (async () => {
    try {
      const data = snapshot(p, mode),
        route = description(p),
        name = head?.name || route.slice(0, 240);
      const r = await api("save", {
        kind: "project",
        project: head?.id,
        rev: head?.rev,
        candidate,
        name,
        route,
        data,
      });
      const updated = {
        ...head,
        id: r.id,
        name: r.name ?? name,
        edit: true,
        rev: r.rev,
        route,
        updated: Date.now(),
      } as Head;
      change({
        head: updated,
        last: Date.now(),
        online: true,
        dirty: p !== state().p,
        candidate: undefined,
      });
      await stash();
    } catch (e) {
      change({ error: String(e), online: false });
    } finally {
      change({ saving: false });
      running = undefined;
    }
  })();
  await running;
  if (get().dirty && !get().error) await flush();
}
export async function safe() {
  await flush();
  if (!get().head && get().dirty && !get().error) await flush(true);
  if (get().dirty)
    throw Error(
      get().error || "Save pending. Retry before switching projects.",
    );
}
export async function display(data: Snapshot, head?: Head) {
  switching = true;
  try {
    const p = checked(data.p);
    set({
      p,
      mode: data.mode,
      undo: [],
      redo: [],
      sel: undefined,
      locked: !!head && !head.edit,
    });
    change({
      head,
      dirty: false,
      error: "",
      candidate: undefined,
      last: head?.updated || 0,
      peers: [],
    });
  } finally {
    switching = false;
  }
  await stash();
}
export async function freshProject(blank = false) {
  await safe();
  await display(snapshot(state().p, state().mode));
  skipBlank = blank;
}
export async function copyProject(data: Snapshot, source?: string) {
  const me = session!.me!;
  if (me.role !== "owner")
    data = {
      ...data,
      p: {
        ...data.p,
        demand: {
          ...meta(data.p),
          depot: me.depot,
          firm: session!.settings.firms[0].id,
        },
      },
    };
  const route = description(data.p);
  const { id } = await api("save", {
    name: ("Copy · " + route).slice(0, 240),
    kind: "project",
    source,
    route,
    data,
  });
  const x = await api("open", { id });
  await display(x.data, x.head);
}
export async function updateHead(id: string, values: Partial<Head>) {
  const h = get().head;
  if (h?.id === id) {
    change({ head: { ...h, ...values } });
    await stash();
  }
}
