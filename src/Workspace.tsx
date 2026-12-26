import { defaultStyles } from "./features/footerPresets";
import { ShieldCheck } from "lucide-react";
import { Projects, CloudStatus } from "./cloud/Projects";
import { safe, freshProject, copyProject, sync } from "./cloud/sync";
import { snapshot } from "./cloud/archive";
import { CircleUserRound } from "lucide-react";
import { cloud, account, accountLabel, session } from "./cloud/client";
import { BulkOrder, OrderSummary } from "./features/demand/OrderSwitch";
import { Calculator as CalcIcon } from "lucide-react";
import "./features/calculator/host.css";

import { ask, Select, Colour } from "./Dialogs";
import { logicalHeight } from "./engine/dimensions";
import { dismiss, useDisclosureMotion } from "./motion";
import React, { useState, useEffect, useRef } from "react";
import {
  TrainFront,
  Route,
  PanelTop,
  Tags,
  Ticket,
  TramFront,
  Settings2,
  Layers3,
  FolderOpen,
  Download,
  Undo2,
  Redo2,
  Copy,
  Plus,
  Sun,
  Moon,
  CloudCheck,
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
  Minus,
  Link2,
  Palette,
  RefreshCw,
  CheckCircle2,
  TriangleAlert,
  Scan,
} from "lucide-react";
import { names, modes, sides, title, sample, key, clamp } from "./model";
import { useStore, patch, set, state, travel } from "./store";
import { layout, typography } from "./engine/layout";
import { change } from "./engine/edit";
import { Board } from "./Board";
import { Inspector, Locks } from "./Inspector";
import { TrainForm } from "./features/TrainForm";
import { Library } from "./Library";
import { Language } from "./features/Language";
import { ExportCenter } from "./features/ExportCenter";
import { coachPhotos, CoachGrid } from "./features/Coach";
import { catalog, choice } from "./features/catalog";
import { Range, Check } from "./controls";

import { FileText, Megaphone } from "lucide-react";
import { Demand } from "./features/demand/Demand";
const icons = [Route, PanelTop, Tags, Ticket, TramFront],
  labels = ["Destination", "Panel", "Name plate", "Unreserved", "Coach"];

const Calculator = React.lazy(() =>
  import("./features/calculator/Calculator").then((m) => ({
    default: m.Calculator,
  })),
);
export default function Workspace() {
  useDisclosureMotion();
  const brand = session?.settings.branding,
    changed =
      brand && localStorage.getItem("studioDefaults") !== JSON.stringify(brand);
  const globalStyle = brand && (brand.force || changed);
  const { p, mode, sel, undo, redo, status, ready, locked } = useStore();
  const [tab, show] = useState(0),
    [awareness, aw] = useState(false),
    [popup, open] = useState(""),
    [only, toggle] = useState(false),
    [zoom, scale] = useState(100),
    [focus, expand] = useState(false),
    [selected, filter] = useState(false),
    [side, view] = useState(-1),
    [night, dark] = useState(
      globalStyle
        ? brand!.theme === "dark" ||
            (brand!.theme === "system" &&
              matchMedia("(prefers-color-scheme: dark)").matches)
        : localStorage.getItem("railTheme") === "dark",
    ),
    [accent, paint] = useState(
      globalStyle
        ? brand!.accent
        : localStorage.getItem("studioAccent") ||
            (localStorage.getItem("accent") !== "#e75234" &&
              localStorage.getItem("accent")) ||
            "#5546df",
    ),
    [message, notify] = useState("");
  const index = modes(p.link).indexOf(mode),
    m = index === -1 ? modes(p.link)[0] : mode;
  const boards = sides(p, m),
    items = catalog(p),
    on = items.filter((i) => choice(p, i.id, i.base).on);
  const designCount =
    m === 7 ? items.filter((i) => i.m === 7).length : boards.length;
  const visible = boards.filter(
    (s) =>
      (!boards.includes(side) || s === side) &&
      (!selected || choice(p, m + "-" + s).on),
  );
  function close() {
    set({ sel: undefined });
    toggle(false);
  }
  useEffect(() => {
    // Capture before board pointer handlers select a new element. A scroll is not a tap.
    let outside: ReturnType<typeof state>["sel"];
    function mark(e: PointerEvent) {
      outside = undefined;
      if (
        !e.isPrimary ||
        e.button ||
        !(e.target instanceof Element) ||
        e.target.closest(".inspector,dialog,.dropList,.shade,.stage .element")
      )
        return;
      outside = state().sel;
    }
    function finish(e: MouseEvent) {
      const before = outside;
      outside = undefined;
      if (
        !before ||
        state().sel !== before ||
        !(e.target instanceof Element) ||
        e.target.closest(".inspector,dialog,.dropList,.shade")
      )
        return;
      dismiss(document.querySelector(".inspector"), () => {
        if (state().sel === before) close();
      });
    }
    document.addEventListener("pointerdown", mark, true);
    document.addEventListener("click", finish, true);
    return () => {
      document.removeEventListener("pointerdown", mark, true);
      document.removeEventListener("click", finish, true);
    };
  }, []);
  function switchTo(n: number) {
    aw(false);
    close();
    view(-1);
    scale(100);
    set({ mode: n });
    show(0);
    filter(false);
  }
  function type(link: boolean) {
    if (link === p.link) return;
    patch({ link });
    switchTo(modes(link)[Math.max(0, index)]);
  }
  function exitModal() {
    dismiss(document.querySelector(".exportBox,.library,.calcWindow"), () =>
      open(""),
    );
  }
  function section(i: number) {
    show(i);
    expand(false);
    if (innerWidth < 801)
      document.querySelector(".rail")?.scrollIntoView({ behavior: "smooth" });
  }
  useEffect(() => {
    function launch(event: Event) {
      if (!session?.power.panel) return;
      const tool = (event as CustomEvent).detail;
      if (tool === "Boards") return modal("export");
      if (tool === "Recycle bin") return modal("bin");
      if (tool === "Design") return section(1);
      if (tool === "Photos") {
        if (m === 7) {
          const first = items.find((i) => i.m === 7);
          if (first) coachPhotos(first);
          return;
        }
        set({
          sel: {
            side: visible[0] ?? boards[0],
            part: layout(p, m, visible[0] ?? boards[0])[0],
          },
        });
      }
    }
    window.addEventListener("studio-tool", launch);
    return () => window.removeEventListener("studio-tool", launch);
  });
  function modal(v: string) {
    close();
    open(v);
  }
  useEffect(() => {
    if (index === -1) switchTo(m);
  }, [index, m]);
  useEffect(() => {
    document.documentElement.dataset.theme = night ? "dark" : "light";
    localStorage.setItem("railTheme", night ? "dark" : "light");
  }, [night]);
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", accent);
    localStorage.setItem("studioAccent", accent);
    if (brand) localStorage.setItem("studioDefaults", JSON.stringify(brand));
  }, [accent]);
  useEffect(() => {
    if (!sel || sel.part.kind !== "background") toggle(false);
  }, [sel]);
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => notify(""), 2300);
      return () => clearTimeout(timer);
    }
  }, [message]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (document.querySelector("dialog[open],.accountShade")) return;
      if (e.key === "Escape") {
        if (
          document.querySelector(
            '.exportBox button[aria-label="Close"]:disabled',
          )
        )
          return;
        if (popup) exitModal();
        else if (state().sel)
          dismiss(document.querySelector(".inspector"), close);
        else expand(false);
        return;
      }
      if (
        popup ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if ((e.ctrlKey || e.metaKey) && ["z", "y"].includes(e.key)) {
        e.preventDefault();
        travel(e.shiftKey || e.key === "y");
        return;
      }
      const { sel, p, mode } = state();
      if (sel && e.key.startsWith("Arrow")) {
        const a = sel.part,
          b = p.styles[key(mode, sel.side, a.id)] || {};
        if (b.locked || a.kind === "background") return;
        e.preventDefault();
        let v =
          (e.shiftKey ? 5 : 1) *
          (["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1);
        patch(
          {
            styles: change(
              p,
              mode,
              sel.side,
              a,
              ["ArrowUp", "ArrowDown"].includes(e.key)
                ? { y: (b.y || 0) + v }
                : { x: (b.x || 0) + v },
            ),
          },
          e.repeat,
        );
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [popup]);
  const pinch = useRef({ d: 0, z: 100 });
  if (!ready) return <div className="loading">Opening Rail Studio…</div>;
  async function reset(blank: boolean) {
    if (
      !(await ask(
        blank ? "New train" : "Restore samples",
        blank
          ? "Clear current train details and apply any new train defaults?"
          : "Replace the current project with sample boards?",
        blank ? "Clear details" : "Restore",
      ))
    )
      return;
    if (session?.me) {
      try {
        await freshProject(blank);
      } catch (e) {
        notify(String(e));
        return;
      }
    }
    close();
    if (blank) {
      const routes = structuredClone(p.routes);
      for (const j of p.link ? routes.slice(1) : [routes[0]]) j.fill("");
      const d = session?.settings.defaults;
      const footer = session?.settings.footerDefault;
      patch({
        routes,
        hindiFields: undefined,
        ...(footer ? { styles: defaultStyles(p, footer.style) } : {}),
        auto: true,
        head: ["", ""],
        ...(d
          ? {
              ink: d.ink,
              border: d.border,
              bg: p.bg.map((x) => ({ ...x, opacity: d.opacity })),
            }
          : {}),
      });
      switchTo(modes(p.link)[0]);
    } else {
      state().update({
        ...sample(),
        link: p.link,
        batch: p.batch,
        position: p.position,
        demand: p.demand,
        trainId: p.trainId,
      });
      switchTo(modes(p.link)[0]);
    }
  }
  async function duplicate() {
    try {
      if (session?.me) {
        if (!session.power.copy) return notify("Copying disabled");
        await safe();
        await copyProject(snapshot(p, mode), sync.getState().head?.id);
      } else await dbSave();
      notify("Project copy saved in Projects");
    } catch {
      notify("Could not save a copy");
    }
  }
  async function dbSave() {
    const { db } = await import("./store");
    await db.table("library").put({
      name:
        (p.routes[p.link ? 1 : 0][0] || "Train") +
        " · " +
        new Date().toLocaleString(),
      p,
      mode: m,
      design: false,
    });
  }
  const issues = new Set<string>();
  for (const s of boards)
    if (m !== 7) {
      const boxes: {
        x: number;
        y: number;
        w: number;
        h: number;
        name: string;
      }[] = [];
      for (const a of layout(p, m, s)) {
        const b = p.styles[key(m, s, a.id)] || {};
        if (b.hidden || a.kind !== "text") continue;
        const t = typography(a, p, b);
        if (!a.value?.trim()) issues.add(a.label + " is blank");
        else if (t.length / t.natural < 0.55)
          issues.add(a.label + " is compressed");
        const x =
            a.x +
            (b.x || 0) -
            t.length * (b.align === "start" ? 0 : b.align === "end" ? 1 : 0.5),
          y = a.y + (b.y || 0),
          h = ((t.size * (b.height ?? 100)) / 100) * 0.7;
        if (x < 0 || x + t.length > 1220 || y - h < 0 || y > logicalHeight(m))
          issues.add(a.label + " near edge");
        if (
          boxes.some(
            (box) =>
              x < box.x + box.w - 2 &&
              x + t.length > box.x + 2 &&
              y > box.y - box.h + 2 &&
              y - h < box.y - 2,
          )
        )
          issues.add("Check spacing near " + a.label);
        boxes.push({ x, y, w: t.length, h, name: a.label });
      }
    }
  const activeRoute = p.routes[p.link ? 1 : 0];
  return (
    <div className={"studio " + (focus ? "focus" : "")}>
      <header>
        <div className="logo">
          <span>
            <TrainFront />
          </span>
          <b>
            Rail<em>Studio</em>
          </b>
        </div>
        <div className="fileName">
          <span className="trainTag">
            <TrainFront />
            {activeRoute[0] || "New train"}
          </span>
          {!session?.me && (
            <small>
              <CloudCheck />
              {status}
            </small>
          )}
        </div>
        {session?.me && <CloudStatus />}
        <span className="grow" />
        <button
          data-tip="New train"
          aria-label="New train"
          onClick={() => reset(true)}
        >
          <Plus />
          <span> New train</span>
        </button>
        {!cloud && location.hostname === "unitrix2.github.io" && (
          <a
            aria-label="RailStudio Cloud"
            className="cloudLink"
            href="https://panelboard.pages.dev/"
            target="_blank"
            rel="noreferrer"
          >
            <CloudCheck />
            <span>Cloud</span>
          </a>
        )}

        <button
          data-tip="Projects"
          aria-label="Projects"
          onClick={() => modal("projects")}
        >
          <FolderOpen />
          <span>Projects</span>
        </button>

        <button
          data-tip="Undo"
          aria-label="Undo"
          disabled={!undo.length}
          onClick={() => travel()}
        >
          <Undo2 />
        </button>
        <button
          data-tip="Redo"
          aria-label="Redo"
          disabled={!redo.length}
          onClick={() => travel(true)}
        >
          <Redo2 />
        </button>

        <button
          data-tip="Print preview"
          aria-label="Print preview"
          onClick={() => modal("preview")}
        >
          <Eye />
          <span>Preview</span>
        </button>
        <button className="primary" onClick={() => modal("export")}>
          <Download />
          Export <b>{on.length}</b>
        </button>

        <button
          data-tip="Change theme"
          disabled={brand?.force}
          aria-label="Change theme"
          onClick={() => dark(!night)}
        >
          {night ? <Sun /> : <Moon />}
        </button>

        {cloud && (
          <button aria-label="Account" onClick={account}>
            <CircleUserRound />
            <span>{accountLabel(session?.me)}</span>
          </button>
        )}
      </header>
      <div className="shell">
        <div
          className="dock"
          style={{ "--tool": tab === 2 ? 1 : 0 } as React.CSSProperties}
        >
          <button
            className={tab === 0 ? "picked" : ""}
            onClick={() => section(0)}
          >
            <TrainFront />
            Train
          </button>
          <button aria-label="Demand" onClick={() => modal("demand")}>
            <FileText />
            Demand
          </button>
          <button aria-label="Calculator" onClick={() => modal("calculator")}>
            <CalcIcon />
            Calculator
          </button>
          <button onClick={duplicate}>
            <Copy />
            Clone
          </button>
          <span className="grow" />
          {session?.power.panel && (
            <button
              aria-label="Control Panel"
              onClick={() => {
                history.replaceState(null, "", "/admin");
                window.dispatchEvent(new Event("rail-admin"));
              }}
            >
              <ShieldCheck />
              Admin
            </button>
          )}
          <button
            className={"lastLayers " + (tab === 2 ? "picked" : "")}
            onClick={() => section(2)}
          >
            <Layers3 />
            Layers
          </button>
        </div>
        <section className="rail">
          <div className="line">
            <h3>
              {tab === 0
                ? m === 7
                  ? "Coach settings"
                  : p.link
                    ? "Linked routes"
                    : "Train details"
                : tab === 1
                  ? "Design settings"
                  : "Layers"}
            </h3>
            <span className="grow" />
            <button
              data-tip="Restore samples"
              aria-label="Restore samples"
              onClick={() => reset(false)}
            >
              <RefreshCw />
            </button>
          </div>
          {locked && (
            <div className="accountRow">
              <b>View only</b>
              <small>Choose quantities and warranty in Export.</small>
              {session?.power.copy && (
                <button onClick={duplicate}>Make editable copy</button>
              )}
            </div>
          )}
          <div inert={locked} className="tabs trainType" data-linked={p.link}>
            {[false, true].map((v) => (
              <button
                key={String(v)}
                className={p.link === v ? "active" : ""}
                onClick={() => type(v)}
              >
                {v ? <Link2 /> : <TrainFront />}
                {v ? "Link train" : "Normal"}
              </button>
            ))}
          </div>
          <div inert={locked} className="railContents" key={m + "-" + tab}>
            {tab === 0 && (
              <>
                <Language
                  reset={() => {
                    close();
                    view(-1);
                  }}
                />
                <BulkOrder />
                <TrainForm />
              </>
            )}
            {tab === 1 && (
              <details open>
                <summary>Project design</summary>
                <h3>
                  <Palette /> Accent
                </h3>
                <div className="line">
                  {["#5546df", "#e75234", "#2455ca", "#007d75", "#7944bf"].map(
                    (c) => (
                      <button
                        key={c}
                        aria-label={c}
                        className="swatch"
                        style={{ background: c }}
                        disabled={brand?.force}
                        onClick={() => paint(c)}
                      >
                        {accent === c && <CheckCircle2 />}
                      </button>
                    ),
                  )}
                </div>
                {m === 7 ? (
                  <TrainForm />
                ) : (
                  <>
                    <label className="line">
                      Default ink
                      <Colour
                        value={p.ink}
                        onChange={(e) => patch({ ink: e.target.value })}
                      />
                    </label>
                    <Range
                      name="Font size"
                      min={60}
                      max={125}
                      value={p.size}
                      on={(size) => patch({ size })}
                    />
                    <Range
                      name="Text width"
                      min={50}
                      max={125}
                      value={p.wide}
                      on={(wide) => patch({ wide })}
                    />
                    <Range
                      name="Border"
                      min={0}
                      max={8}
                      step={0.5}
                      value={p.border}
                      on={(border) => patch({ border })}
                    />
                    <h3>Alignment & sync</h3>
                    <Locks />
                    <button
                      onClick={() =>
                        patch({
                          styles: Object.fromEntries(
                            Object.entries(p.styles).filter(
                              ([k]) => !k.startsWith(m + ":"),
                            ),
                          ),
                        })
                      }
                    >
                      Reset layout
                    </button>
                  </>
                )}
              </details>
            )}
            {tab === 2 &&
              (m === 7 ? (
                <p>Coach styles are shared. Use Train to edit the series.</p>
              ) : (
                boards.map((s) => (
                  <details key={s} open>
                    <summary>{title(m, s)}</summary>
                    {layout(p, m, s).map((a) => {
                      const id = key(m, s, a.id),
                        b = p.styles[id] || {};
                      return (
                        <div key={id} className="line">
                          <button
                            className="grow"
                            onClick={() => {
                              view(-1);
                              filter(false);
                              set({ sel: { part: a, side: s } });
                            }}
                          >
                            {a.label}
                          </button>
                          {a.kind !== "background" && (
                            <button
                              onClick={() =>
                                patch({
                                  styles: {
                                    ...p.styles,
                                    [id]: { ...b, hidden: !b.hidden },
                                  },
                                })
                              }
                            >
                              {b.hidden ? <EyeOff /> : <Eye />}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </details>
                ))
              ))}
          </div>
        </section>
        <section className="workspace">
          <nav
            style={{ "--slot": awareness ? 5 : index } as React.CSSProperties}
          >
            {icons.map((I, i) => (
              <button
                key={i}
                className={!awareness && i === index ? "current" : ""}
                onClick={() => switchTo(modes(p.link)[i])}
              >
                <I />
                {labels[i]}
              </button>
            ))}
            <button
              aria-label="Other Awareness"
              className={awareness ? "current" : ""}
              onClick={() => {
                close();
                aw(true);
              }}
            >
              <Megaphone />
              <span>Other Awareness</span>
            </button>
          </nav>
          {awareness ? (
            <div className="canvas" aria-label="Other Awareness" />
          ) : (
            <>
              <div className="canvas" key={m}>
                <div className="line">
                  <div>
                    <small className="kicker">
                      <span className="beacon" />
                      {p.link ? "Link train" : "Normal train"} <i />{" "}
                      {designCount} {designCount === 1 ? "design" : "designs"}
                    </small>
                    <h2>{names[m]}</h2>
                  </div>
                  <span className="grow" />
                  {boards.length > 1 && (
                    <Select
                      aria-label="Board view"
                      value={side}
                      onChange={(e) => {
                        close();
                        view(+e.target.value);
                      }}
                    >
                      <option value="-1">Show all</option>
                      {boards.map((s) => (
                        <option value={s} key={s}>
                          {title(m, s)}
                        </option>
                      ))}
                    </Select>
                  )}
                  <button
                    data-tip="Focus mode"
                    aria-label="Focus mode"
                    onClick={() => expand(!focus)}
                  >
                    {focus ? <Minimize2 /> : <Maximize2 />}
                  </button>
                </div>
                <div
                  className="previewArea"
                  onTouchStart={(e) => {
                    if (e.touches.length === 2) {
                      const [a, b] = Array.from(e.touches);
                      pinch.current = {
                        d: Math.hypot(
                          a.clientX - b.clientX,
                          a.clientY - b.clientY,
                        ),
                        z: zoom,
                      };
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 2 && pinch.current.d) {
                      const [a, b] = Array.from(e.touches);
                      scale(
                        clamp(
                          Math.round(
                            (pinch.current.z *
                              Math.hypot(
                                a.clientX - b.clientX,
                                a.clientY - b.clientY,
                              )) /
                              pinch.current.d,
                          ),
                          100,
                          450,
                        ),
                      );
                    }
                  }}
                >
                  {m === 7 ? (
                    <CoachGrid selected={selected} />
                  ) : (
                    visible.map((s) => (
                      <Board key={s} side={s} zoom={zoom} onlyBg={only} />
                    ))
                  )}
                  {m !== 7 && !visible.length && (
                    <p>
                      Nothing selected here. Turn off Selected only or open
                      Export.
                    </p>
                  )}
                </div>
                {!!issues.size && (
                  <div className="warning">
                    <TriangleAlert /> {[...issues].join(" · ")}
                  </div>
                )}
                <div className="tip">
                  <Settings2 />
                  Select a board element to edit. Drag to position or use the
                  arrow keys.
                </div>
              </div>
              <footer>
                <Check label="Selected only" value={selected} on={filter} />
                <span className="grow" />
                {m !== 7 && (
                  <div className="line">
                    <button
                      data-tip="Zoom out"
                      aria-label="Zoom out"
                      onClick={() => scale(Math.max(100, zoom - 25))}
                    >
                      <Minus />
                    </button>
                    <button
                      data-tip="Fit"
                      aria-label="Fit"
                      onClick={() => scale(100)}
                    >
                      <Scan />
                      {zoom}%
                    </button>
                    <button
                      data-tip="Zoom in"
                      aria-label="Zoom in"
                      onClick={() => scale(Math.min(450, zoom + 25))}
                    >
                      <Plus />
                    </button>
                  </div>
                )}
                <span className="grow" />
                <OrderSummary exportBoards={() => modal("export")} />
              </footer>
            </>
          )}
        </section>
      </div>
      {sel && !popup && !locked && (
        <Inspector
          key={m + ":" + sel.side + ":" + sel.part.id}
          only={only}
          toggle={toggle}
        />
      )}
      {popup === "demand" && (
        <Demand
          close={exitModal}
          exportAll={() => modal("export")}
          change={(next) => {
            state().update(next);
            switchTo(modes(next.link)[Math.max(0, index)]);
            open("");
          }}
        />
      )}
      {popup === "calculator" && (
        <React.Suspense
          fallback={
            <div className="shade">
              <div className="toast">Opening calculator…</div>
            </div>
          }
        >
          <Calculator close={exitModal} />
        </React.Suspense>
      )}
      {(popup === "projects" || popup === "bin") &&
        (session?.me ? (
          <Projects bin={popup === "bin"} close={exitModal} />
        ) : (
          <Library close={exitModal} />
        ))}
      {["export", "preview"].includes(popup) && (
        <ExportCenter
          demand={() => modal("demand")}
          initial={popup === "preview"}
          close={exitModal}
        />
      )}
      {message && <div className="toast">{message}</div>}
    </div>
  );
}
