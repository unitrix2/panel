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
function Thumb({ r }: { r: Head }) {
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
              show(x.data);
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
    <div className="trainThumb" ref={ref}>
      {data ? (
        <svg viewBox="0 0 1220 457.5">
          <Artwork p={data.p} m={data.p.link ? 3 : 1} side={0} photo={photo} />
        </svg>
      ) : (
        <FolderOpen />
      )}
    </div>
  );
}
export function Projects({ close }: { close: () => void }) {
  const [list, setList] = useState<Head[]>([]),
    [search, q] = useState(""),
    [filter, tab] = useState("All"),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [more, options] = useState(""),
    [rename, name] = useState(""),
    [history, versions] = useState<any[]>([]),
    [output, show] = useState<{ data: Snapshot; preview: boolean }>(),
    [rows, layout] = useState(false),
    [scope, share] = useState<string[]>([]);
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
    if (
      action === "archive" &&
      !(await ask("Move to recycle bin?", r.name, "Move"))
    )
      return;
    const result = await api("manage", { id: r.id, rev: r.rev, action, value });
    if (action !== "star") {
      if (sync.getState().head?.id === r.id && action === "archive") {
        await display(snapshot(state().p, state().mode));
      } else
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
      preview: mode === "preview" || mode === "export",
    });
    const data = { ...x.data, p: checked(x.data.p) };
    if (["preview", "export"].includes(mode)) {
      show({ data, preview: mode === "preview" });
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
  if (output)
    return (
      <ExportCenter
        source={output.data}
        close={() => show(undefined)}
        initial={output.preview}
        demand={() => notice("Open the project to edit its demand letter.")}
      />
    );
  if (filter === "Device") return <Library close={close} />;
  const filtered = list
    .filter(
      (r) =>
        !!r.deleted === (filter === "Recycle bin") &&
        (filter !== "Mine" || r.own) &&
        (filter !== "Masters" || r.shared) &&
        (filter !== "Favourites" || r.star) &&
        (filter !== "Link" || r.route.includes(" & ")) &&
        (filter !== "Normal" || !r.route.includes(" & ")) &&
        [r.name, r.route, r.depot, r.username]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => Number(!!b.shared) - Number(!!a.shared));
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
          <button onClick={() => layout(!rows)}>
            {rows ? <LayoutGrid /> : <Rows3 />}
          </button>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        <input
          placeholder="Search train number, route, depot or creator"
          value={search}
          onChange={(e) => q(e.target.value)}
        />
        <div className="line projectTabs">
          {[
            "All",
            "Mine",
            "Masters",
            "Favourites",
            "Normal",
            "Link",
            "Recycle bin",
            "Device",
          ].map((t) => (
            <button
              className={filter === t ? "active" : ""}
              onClick={() => tab(t)}
              key={t}
            >
              {t}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        {busy && <small>Syncing…</small>}
        {!busy && !filtered.length && (
          <p>No matching projects. Designs save automatically when you edit.</p>
        )}
        <fieldset
          disabled={busy}
          className={"projectGrid " + (rows ? "listView" : "")}
        >
          {filtered.map((r) => (
            <section key={r.id}>
              <div className="line">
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
                <button
                  aria-label="Favourite"
                  onClick={() => run(() => manage(r, "star", !r.star))}
                >
                  <Star fill={r.star ? "#eda926" : "none"} />
                </button>
              </div>
              {!rows && !r.deleted && <Thumb r={r} />}
              <b>{r.name}</b>
              {r.route !== r.name && <small>{r.route}</small>}
              <small>
                {r.username} · v{r.rev} · {dateText(r.updated)} · {r.editor}
              </small>
              {r.deleted ? (
                <button onClick={() => run(() => manage(r, "restore"))}>
                  Restore
                </button>
              ) : (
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
                      {session!.power.copy && (
                        <button onClick={() => run(() => open(r, "copy"))}>
                          Make editable copy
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
                              Restore · {dateText(v.created)} · {v.username}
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
                      {r.remove && (
                        <button onClick={() => run(() => manage(r, "archive"))}>
                          Move to recycle bin
                        </button>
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
