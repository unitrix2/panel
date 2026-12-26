import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { accountLabel } from "./client";
import type { Head } from "./sync";
import type { Snapshot } from "./archive";
import { Artwork } from "../Board";
import { CoachArt } from "../features/Coach";
import { photosFor } from "../features/sheets";
import { catalog, choice } from "../features/catalog";
import { trains } from "../features/demand/orders";
import { artView } from "../engine/dimensions";
import { photoRenderKey, type Project } from "../model";

export function person(username: string, id: string) {
  const label = accountLabel({ username, id: id || "" });
  return label !== username ? label + " (SSO)" : label;
}
export const tabs = [
  "All",
  "Mine",
  "Masters",
  "Favourites",
  "Normal",
  "Link",
  "Recycle bin",
];
export function matches(r: Head, t: string) {
  const link = r.linked == null ? r.route.includes(" & ") : !!r.linked;
  return (
    !!r.deleted === (t === "Recycle bin") &&
    (t !== "Mine" || r.own) &&
    (t !== "Masters" || r.shared) &&
    (t !== "Favourites" || r.star) &&
    (t !== "Normal" || !link) &&
    (t !== "Link" || link)
  );
}
export function lookup(r: Head, search: string) {
  const text = [
    r.name,
    r.route,
    r.depot,
    r.keywords,
    person(r.username, r.uid),
    person(r.editor, r.editorId),
  ]
    .join(" ")
    .normalize()
    .toLowerCase();
  return search
    .trim()
    .normalize()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export function Summary({ p }: { p: Project }) {
  const counts = [0, 0, 0, 0, 0];
  for (const t of trains(p))
    for (const i of catalog(t)) {
      const c = choice(t, i.id, i.base);
      if (c.on) counts[[1, 0, 2, 0, 1, 2, 3, 4][i.m]] += c.qty;
    }
  return (
    <div className="boardCounts" aria-label="Selected quantities">
      {counts.some(Boolean)
        ? counts.map((v, i) =>
            v ? (
              <span key={i}>
                {["Panel", "Destination", "Name", "Unreserved", "Coach"][i]}{" "}
                <b>{v}</b>
              </span>
            ) : null,
          )
        : "No boards selected"}
    </div>
  );
}
export function QuickView({
  data,
  back,
}: {
  data: Snapshot;
  back: () => void;
}) {
  const list = React.useMemo(
    () =>
      trains(data.p).flatMap((p, n) => catalog(p).map((i) => ({ p, i, n }))),
    [data],
  );
  const [at, set] = useState(0),
    [photo, load] = useState("");
  const current = list[at];
  const move = (d: number) => set((v) => (v + d + list.length) % list.length);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!["Escape", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.key === "Escape") back();
      else move(e.key === "ArrowRight" ? 1 : -1);
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  useEffect(() => {
    let live = true;
    load("");
    if (current) {
      const { p, i } = current;
      photosFor(p, [i])
        .then((map) => {
          if (live) load(map[photoRenderKey(p, i.m, i.s)] || "");
        })
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [current]);
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) back();
      }}
    >
      <div className="library projectHub quickView">
        <div className="line">
          <h2 className="grow">Board preview</h2>
          <button aria-label="Close preview" onClick={back}>
            <X />
          </button>
        </div>
        {current ? (
          <>
            <svg viewBox={artView(current.i.m, current.i.w, current.i.h)}>
              {current.i.m === 7 ? (
                <CoachArt p={current.p} item={current.i} photo={photo} />
              ) : (
                <Artwork
                  p={current.p}
                  m={current.i.m}
                  side={current.i.s}
                  photo={photo}
                />
              )}
            </svg>
            <div className="line">
              <button aria-label="Previous board" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
              <b className="grow">
                {data.p.batch?.length ? "Train " + (current.n + 1) + " · " : ""}
                {current.i.label} · {at + 1}/{list.length}
              </b>
              <button aria-label="Next board" onClick={() => move(1)}>
                <ChevronRight />
              </button>
            </div>
          </>
        ) : (
          "No boards"
        )}
      </div>
    </div>
  );
}
