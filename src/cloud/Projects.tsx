import {
  Trash2,
  RotateCcw,
  CheckSquare,
  UserRound,
  Clock3,
} from "lucide-react";
import { Select } from "../Dialogs";
import {
  tabs,
  lookup,
  matches,
  person,
  QuickView,
  Summary,
} from "./ProjectTools";
import { activate, trains } from "../features/demand/orders";
import React, { useState, useEffect, useRef } from "react";
import {
  Star,
  CloudCheck,
  CloudOff,
  LoaderCircle,
  CloudUpload,
  LockKeyhole,
  Ellipsis,
  FolderOpen,
  Download,
  X,
  LayoutGrid,
  Rows3,
} from "lucide-react";
import { api, session } from "./client";
import {
  sync,
  flush,
  health,
  Head,
  safe,
  display,
  copyProject,
  updateHead,
} from "./sync";
import { snapshot, Snapshot } from "./archive";
import { state, useStore } from "../store";
import { ask, notice } from "../Dialogs";
import { Artwork } from "../Board";
import { ExportCenter } from "../features/ExportCenter";
import { Library } from "../Library";
import { blend } from "../engine/blend";
import { bgIndex, checked } from "../model";

import "./projects.css";
export const dateText = (v: number) =>
  new Date(v)
    .toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    .replaceAll("/", "-");
export function CloudStatus() {
  const { head, online, saving, dirty, error, last, peers } = sync(),
    locked = useStore((s) => s.locked);
  const [open, toggle] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function out(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) toggle(false);
    }
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, []);
  const Icon =
    !online || error
      ? CloudOff
      : saving
        ? LoaderCircle
        : locked
          ? LockKeyhole
          : dirty
            ? CloudUpload
            : CloudCheck;
  const label = error
    ? "Sync failed"
    : !online
      ? "Offline"
      : saving
        ? "Saving…"
        : locked
          ? "View only"
          : dirty
            ? "Pending"
            : head
              ? "Cloud saved"
              : "Connected";
  return (
    <div ref={ref} className="cloudDot">
      <button
        aria-label={"Cloud · " + label}
        onClick={() => toggle(!open)}
        style={{
          color:
            error || !online
              ? "#ec634e"
              : saving || dirty
                ? "var(--accent)"
                : "#099879",
        }}
      >
        <Icon className={saving ? "spinIcon" : "pulseIcon"} />
        <span>
          {label}
          {peers.length ? " · " + peers.length + " editing" : ""}
        </span>
      </button>
      {open && (
        <section className="cloudMenu">
          <strong>{head?.name || "RailStudio Cloud"}</strong>
          <b>
            {online ? "Turso connected" : "Connection unavailable"} · {label}
          </b>
          {last > 0 && (
            <small>
              Version {head?.rev} · {dateText(last)}
            </small>
          )}
          {peers.length > 0 && <small>Also open by {peers.join(", ")}</small>}
          {error && <small role="alert">{error}</small>}
          <button onClick={() => void health()}>Check connection</button>
          {!locked && (
            <button
              className="primary"
              disabled={saving}
              onClick={() => void flush(true)}
            >
              {error ? "Retry" : "Save now"}
            </button>
          )}
          {session?.power.copy && (
            <button
              disabled={saving}
              onClick={async () => {
                try {
                  if (!error) await safe();
                  await copyProject(
                    snapshot(state().p, state().mode),
                    head?.id,
                  );
                  toggle(false);
                } catch (e) {
                  notice(String(e));
                }
              }}
            >
              Make editable copy
            </button>
          )}
        </section>
      )}
    </div>
  );
}
function Thumb({ r, preview }: { r: Head; preview: () => void }) {
  const [photo, setPhoto] = useState("");
  const ref = useRef<HTMLDivElement>(null),
    [data, show] = useState<Snapshot>();
  useEffect(() => {
    let active = true;
    const ob = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        ob.disconnect();
        api("open", { id: r.id, preview: true })
          .then((x) => {
            if (active) {
              show({ ...x.data, p: checked(x.data.p) });
              const p = x.data.p,
                bg = p.bg[bgIndex(p, p.link ? 3 : 1, 0)];
              if (bg.visible && bg.images.length)
                blend(bg, 457.5)
                  .then((v) => active && setPhoto(v))
                  .catch(() => {});
            }
          })
          .catch(() => {});
      }
    });
    ob.observe(ref.current!);
    return () => {
      active = false;
      ob.disconnect();
    };
  }, [r.id, r.rev]);
  return (
    <>
      <div ref={ref}>
        <button
          className="trainThumb"
          aria-label={"Preview boards " + r.name}
          onClick={preview}
        >
          {data ? (
            <svg viewBox="0 0 1220 457.5">
              <Artwork
                p={data.p}
                m={data.p.link ? 3 : 1}
                side={0}
                photo={photo}
              />
            </svg>
          ) : (
            <FolderOpen />
          )}
        </button>
      </div>
      {data && <Summary p={data.p} />}
    </>
  );
}
export function Projects({ close, bin }: { close: () => void; bin?: boolean }) {
  const [list, setList] = useState<Head[]>([]),
    [search, q] = useState(""),
    [filter, tab] = useState(bin ? "Recycle bin" : "All"),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [more, options] = useState(""),
    [rename, name] = useState(""),
    [history, versions] = useState<any[]>([]),
    [output, show] = useState<{
      data: Snapshot;
      preview: boolean;
      ids: string[];
    }>(),
    [rows, layout] = useState(false),
    [scope, share] = useState<string[]>([]);
  const detached = useRef("");
  const current = sync((s) => s.head?.id);
  const [sort, order] = useState("Recently updated"),
    [selected, select] = useState<string[]>([]),
    [multi, choose] = useState(false),
    [undo, stash] = useState<Head[]>([]),
    [quick, peek] = useState<Snapshot>(),
    [exports, track] = useState<any[]>([]);
  const timer = useRef(0),
    held = useRef(false);
  useEffect(() => {
    if (!undo.length) return;
    const t = setTimeout(() => stash([]), 10000);
    return () => clearTimeout(t);
  }, [undo]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function toggle(id: string) {
    select((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  }
  async function bulk(items: Head[], action: string) {
    const done: Head[] = [];
    try {
      for (const r of items) {
        if (action === "archive" && r.id === current) await safe();
        const result = await api("manage", {
          id: r.id,
          rev: r.rev,
          action,
          value: true,
        });
        done.push({ ...r, rev: result.rev });
        if (action === "archive" && current === r.id) {
          detached.current = r.id;
          await display(snapshot(state().p, state().mode));
        }
        if (
          action === "restore" &&
          detached.current === r.id &&
          !sync.getState().head &&
          !sync.getState().dirty
        ) {
          const x = await api("open", { id: r.id });
          await display(x.data, x.head);
          detached.current = "";
        }
      }
    } finally {
      if (action === "archive" && done.length) stash(done);
      if (action === "restore")
        stash((u) => u.filter((r) => !done.some((d) => d.id === r.id)));
      select([]);
      choose(false);
      options("");
      await refresh();
    }
  }
  async function batchExport(items: Head[]) {
    const ids: string[] = [],
      all = [];
    let first: Snapshot | undefined;
    for (const item of items) {
      const x = await api("open", { id: item.id, preview: true });
      const data = { ...x.data, p: checked(x.data.p) };
      first ??= data;
      for (const t of trains(data.p)) {
        ids.push(item.id);
        all.push({ ...t, trainId: crypto.randomUUID() });
      }
    }
    if (first)
      show({
        data: { ...first, p: activate(first.p, all, 0) },
        ids,
        preview: false,
      });
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    setList(await api("projects"));
  }
  useEffect(() => {
    void run(async () => {
      await flush();
      await refresh();
    });
  }, []);
  async function manage(r: Head, action: string, value?: any) {
    const result = await api("manage", { id: r.id, rev: r.rev, action, value });
    if (action !== "star") {
      await updateHead(r.id, {
        rev: result.rev,
        ...(action === "rename" ? { name: value } : {}),
      });
      options("");
    }
    await refresh();
  }
  async function open(r: Head, mode: string, version?: string) {
    const x = await api("open", {
      id: r.id,
      version,
      preview: ["preview", "export", "quick"].includes(mode),
    });
    const data = { ...x.data, p: checked(x.data.p) };
    if (mode === "quick") {
      peek(data);
      return;
    }
    if (["preview", "export"].includes(mode)) {
      show({
        data,
        ids: trains(data.p).map(() => r.id),
        preview: mode === "preview",
      });
      return;
    }
    if (version && !(await ask("Restore this version?", r.name, "Restore")))
      return;
    if (
      sync.getState().error.includes("conflict") &&
      mode === "load" &&
      (await ask(
        "Replace local edits?",
        "Open the latest cloud version and discard unsynced edits?",
        "Open latest",
      ))
    ) {
    } else await safe();
    if (mode === "copy") await copyProject(data, r.id);
    else {
      await display(data, x.head);
      if (version) {
        state().update({ ...state().p });
        await safe();
      }
    }
    close();
  }
  if (quick) return <QuickView data={quick} back={() => peek(undefined)} />;
  if (output)
    return (
      <ExportCenter
        source={output.data}
        projectIds={output.ids}
        close={() => {
          show(undefined);
          options("");
          void run(refresh);
        }}
        initial={output.preview}
        demand={() => notice("Open the project to edit its demand letter.")}
      />
    );
  if (filter === "Device") return <Library close={close} />;
  const searched = list.filter((r) => lookup(r, search));
  const filtered = searched
    .filter((r) => matches(r, filter))
    .sort((a, b) =>
      sort === "Recently created"
        ? b.created - a.created
        : sort === "Most exported"
          ? b.exports - a.exports
          : sort === "Train number"
            ? a.route.localeCompare(b.route, undefined, { numeric: true })
            : sort === "Station name"
              ? a.route
                  .replace(/^[^·]*·/, "")
                  .localeCompare(b.route.replace(/^[^·]*·/, ""))
              : b.updated - a.updated,
    );
  const picks = filtered.filter((r) => selected.includes(r.id));
  const deleted = filter === "Recycle bin";

  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="library projectHub">
        <div className="line">
          <h2 className="grow">Cloud projects</h2>
          <button
            aria-pressed={multi}
            onClick={() => {
              choose(!multi);
              select([]);
            }}
          >
            <CheckSquare />
            {multi ? "Done" : "Select"}
          </button>
          <button aria-label="Switch view" onClick={() => layout(!rows)}>
            {rows ? <LayoutGrid /> : <Rows3 />}
          </button>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="projectSearch">
          <input
            placeholder="Train, station, depot or HRMS ID"
            value={search}
            onChange={(e) => {
              q(e.target.value);
              select([]);
            }}
          />
          <Select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            {[
              "Recently updated",
              "Recently created",
              "Train number",
              "Station name",
              "Most exported",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </Select>
        </div>
        <div className="line projectTabs">
          {[...tabs, "Device"].map((t) => (
            <button
              key={t}
              className={filter === t ? "active" : ""}
              onClick={() => {
                tab(t);
                select([]);
                options("");
              }}
            >
              {t}{" "}
              {t !== "Device" && (
                <span>{searched.filter((r) => matches(r, t)).length}</span>
              )}
            </button>
          ))}
        </div>
        {multi && (
          <fieldset disabled={busy} className="line bulkTools">
            <button
              onClick={() =>
                select(
                  picks.length === filtered.length
                    ? []
                    : filtered.map((r) => r.id),
                )
              }
            >
              {picks.length === filtered.length ? "Clear" : "Select all"}
            </button>
            <strong>{picks.length} selected</strong>
            {!deleted && (
              <>
                <button
                  disabled={!picks.length}
                  onClick={() => run(() => bulk(picks, "star"))}
                >
                  <Star />
                  Favourite
                </button>
                <button
                  disabled={!picks.length || picks.length > 100}
                  onClick={() => run(() => batchExport(picks))}
                >
                  <Download />
                  Export
                </button>
              </>
            )}
            <button
              disabled={!picks.length || picks.some((r) => !r.remove)}
              onClick={() =>
                run(() => bulk(picks, deleted ? "restore" : "archive"))
              }
            >
              {deleted ? <RotateCcw /> : <Trash2 />}
              {deleted ? "Restore" : "Recycle"}
            </button>
          </fieldset>
        )}
        {undo.length > 0 && (
          <div className="undoProject" role="status">
            {undo.length} moved to Recycle Bin
            <button
              disabled={busy}
              onClick={() => run(() => bulk(undo, "restore"))}
            >
              Undo
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {busy && <small>Syncing…</small>}
        {!busy && !filtered.length && (
          <p>{deleted ? "Recycle bin is empty." : "No matching projects."}</p>
        )}
        <fieldset
          disabled={busy}
          className={"projectGrid " + (rows ? "listView" : "")}
        >
          {filtered.map((r) => (
            <section
              key={r.id}
              className={selected.includes(r.id) ? "projectPicked" : ""}
              onPointerDown={(e) => {
                held.current = false;
                if (e.pointerType !== "touch" || busy || multi) return;
                timer.current = window.setTimeout(() => {
                  held.current = true;
                  choose(true);
                  select([r.id]);
                }, 550);
              }}
              onPointerMove={() => clearTimeout(timer.current)}
              onPointerUp={() => clearTimeout(timer.current)}
              onPointerCancel={() => clearTimeout(timer.current)}
              onClickCapture={(e) => {
                if (held.current || multi) {
                  e.stopPropagation();
                  e.preventDefault();
                  if (!held.current && !busy) toggle(r.id);
                  held.current = false;
                }
              }}
            >
              <div className="line">
                {multi && (
                  <input
                    aria-label={"Select " + r.name}
                    type="checkbox"
                    checked={selected.includes(r.id)}
                    readOnly
                  />
                )}
                <strong className="grow">
                  {r.shared
                    ? "★ Master"
                    : r.own
                      ? "My project"
                      : r.edit
                        ? "Editable"
                        : "View only"}{" "}
                  · {r.depot}
                </strong>
                {!multi && !r.deleted && (
                  <button
                    aria-label="Favourite"
                    onClick={() => run(() => manage(r, "star", !r.star))}
                  >
                    <Star fill={r.star ? "#eda926" : "none"} />
                  </button>
                )}
                {!multi && r.remove && (
                  <button
                    className={r.deleted ? "" : "trashProject"}
                    aria-label={r.deleted ? "Restore" : "Move to recycle bin"}
                    onClick={() =>
                      run(() => bulk([r], r.deleted ? "restore" : "archive"))
                    }
                  >
                    {r.deleted ? <RotateCcw /> : <Trash2 />}
                  </button>
                )}
              </div>
              {current === r.id && (
                <small className="openProject">Currently open</small>
              )}
              {!rows && !r.deleted && (
                <Thumb r={r} preview={() => run(() => open(r, "quick"))} />
              )}
              <b>{r.name}</b>
              {r.route !== r.name && <small>{r.route}</small>}
              <div className="cardMeta">
                <span>
                  <UserRound />
                  {person(r.editor, r.editorId).endsWith(" (SSO)") ? (
                    <>
                      {person(r.editor, r.editorId).slice(0, -6)}{" "}
                      <em className="ssoBadge">(SSO)</em>
                    </>
                  ) : (
                    r.editor
                  )}
                </span>
                <small>v{r.rev}</small>
              </div>
              <small className="cardTime">
                <Clock3 />
                {dateText(r.deleted || r.updated)}
                {r.deleted ? " · Recycled" : ""}
              </small>
              {!r.deleted && !multi && (
                <>
                  <div className="line">
                    <button
                      className="primary"
                      onClick={() => run(() => open(r, "load"))}
                    >
                      Open
                    </button>
                    <button onClick={() => run(() => open(r, "preview"))}>
                      Preview
                    </button>
                    <button onClick={() => run(() => open(r, "export"))}>
                      <Download />
                      Export
                    </button>
                    <button
                      aria-label="More"
                      onClick={() => {
                        options(more === r.id ? "" : r.id);
                        name(r.name);
                        versions([]);
                        track([]);
                        if (more !== r.id)
                          void run(async () =>
                            track(await api("exportHistory", { id: r.id })),
                          );
                        share(
                          r.shared
                            .split(",")
                            .filter((c) =>
                              session!.settings.depots.some(
                                (d) => d.code === c,
                              ),
                            ),
                        );
                      }}
                    >
                      <Ellipsis />
                    </button>
                  </div>
                  {more === r.id && (
                    <div className="projectTools">
                      <small>
                        Created by {person(r.username, r.uid)} ·{" "}
                        {dateText(r.created)}
                      </small>
                      <details>
                        <summary>
                          Exports · {r.exports}{" "}
                          {exports.length
                            ? " · " + dateText(exports[0].created)
                            : ""}
                        </summary>
                        {exports.map((x, i) => (
                          <details key={i}>
                            <summary>
                              {dateText(x.created)} · {person(x.username, x.id)}{" "}
                              · {x.format}
                            </summary>
                            <small style={{ whiteSpace: "pre-wrap" }}>
                              {x.detail}
                            </small>
                          </details>
                        ))}
                        {exports.length === 0 && (
                          <small>No linked exports yet</small>
                        )}
                      </details>
                      {session!.power.copy && (
                        <button onClick={() => run(() => open(r, "copy"))}>
                          Duplicate project
                        </button>
                      )}
                      {r.edit && (
                        <>
                          <input
                            value={rename}
                            onChange={(e) => name(e.target.value)}
                          />
                          <button
                            onClick={() =>
                              run(() => manage(r, "rename", rename))
                            }
                          >
                            Rename
                          </button>
                          <button
                            onClick={() =>
                              run(async () =>
                                versions(await api("versions", { id: r.id })),
                              )
                            }
                          >
                            Version history
                          </button>
                          {history.map((v) => (
                            <button
                              key={v.id}
                              onClick={() => run(() => open(r, "load", v.id))}
                            >
                              Restore · {dateText(v.created)} ·{" "}
                              {person(v.username, v.editorId)}
                            </button>
                          ))}
                        </>
                      )}
                      {r.promote && (
                        <>
                          <button
                            onClick={() =>
                              run(() =>
                                manage(r, "master", r.shared ? "" : "local"),
                              )
                            }
                          >
                            {r.shared ? "Remove master" : "Make depot master"}
                          </button>
                          {session?.me?.role === "owner" && (
                            <>
                              <button
                                onClick={() =>
                                  run(() => manage(r, "master", "all"))
                                }
                              >
                                Master · All depots
                              </button>
                              {session.settings.depots.map((d) => (
                                <label key={d.code}>
                                  <input
                                    type="checkbox"
                                    checked={scope.includes(d.code)}
                                    onChange={(e) =>
                                      share(
                                        e.target.checked
                                          ? [...scope, d.code]
                                          : scope.filter((c) => c !== d.code),
                                      )
                                    }
                                  />{" "}
                                  {d.code}
                                </label>
                              ))}
                              <button
                                disabled={!scope.length}
                                onClick={() =>
                                  run(() =>
                                    manage(r, "master", scope.join(",")),
                                  )
                                }
                              >
                                Share master with selected depots
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
