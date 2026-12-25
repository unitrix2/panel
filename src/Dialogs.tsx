import { createPortal } from "react-dom";
import React, { useState, useRef, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { Check, ChevronDown, Info, TriangleAlert, X } from "lucide-react";
import "./dialogs.css";

type Choice = { value: string; text: string };
type Request = {
  title: string;
  body?: string;
  confirm?: string;

  value?: string;
};
function launch(opts: Request) {
  return new Promise<string | null>((resolve) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    root.render(
      <Dialog
        {...opts}
        finish={(value) => {
          root.unmount();
          host.remove();
          resolve(value);
        }}
      />,
    );
  });
}
export function notice(body: string) {
  void launch({ title: "Rail Studio", body });
}
export async function ask(title: string, body: string, confirm: string) {
  return (await launch({ title, body, confirm })) === "yes";
}
function Dialog({
  title,
  body,
  confirm,
  value,
  finish,
}: Request & { finish: (s: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [hex, set] = useState(value || "#191662");
  const valid = /^#[0-9a-f]{6}$/i.test(hex);
  const colour = value !== undefined;
  const palette = [
    "#191662",
    "#172554",
    "#075985",
    "#0f766e",
    "#15803d",
    "#7138bb",
    "#be123c",
    "#ef4444",
    "#eb712e",
    "#eab308",
    "#000000",
    "#ffffff",
  ];
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    (
      el.querySelector("[aria-selected=true],.cancel,.ok") as HTMLElement
    )?.focus();
  }, []);
  function end(v: string | null) {
    ref.current?.close();
    finish(v);
  }
  function channel(index: number) {
    return parseInt(
      (valid ? hex : "#000000").slice(index * 2 + 1, index * 2 + 3),
      16,
    );
  }
  return (
    <dialog
      ref={ref}
      className="appDialog"
      aria-labelledby="dialogTitle"
      onCancel={(e) => {
        e.preventDefault();
        end(null);
      }}
      onClick={(e) => {
        if (e.target === ref.current) end(null);
      }}
    >
      <div className="dialogContent">
        <div className="line">
          {confirm ? <TriangleAlert /> : <Info />}
          <h3 id="dialogTitle">{title}</h3>
          <span className="grow" />
          <button aria-label="Close dialog" onClick={() => end(null)}>
            <X />
          </button>
        </div>
        {body && <p>{body}</p>}
        {colour && (
          <>
            <div className="palette">
              {palette.map((c) => (
                <button
                  aria-label={c}
                  key={c}
                  style={{ background: c }}
                  onClick={() => set(c)}
                />
              ))}
            </div>
            <label className="line">
              <span
                className="colourSample"
                style={{ background: valid ? hex : "transparent" }}
              />
              Hex
              <input
                aria-label="Hex"
                type="text"
                maxLength={7}
                value={hex}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            {["Red", "Green", "Blue"].map((name, i) => (
              <label className="channel" key={name}>
                {name}
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={channel(i)}
                  onChange={(e) =>
                    set(
                      "#" +
                        [0, 1, 2]
                          .map((j) =>
                            (i === j ? +e.target.value : channel(j))
                              .toString(16)
                              .padStart(2, "0"),
                          )
                          .join(""),
                    )
                  }
                />
                {channel(i)}
              </label>
            ))}
          </>
        )}
        <div className="line">
          <span className="grow" />
          {(confirm || colour) && (
            <button className="cancel" onClick={() => end(null)}>
              Cancel
            </button>
          )}
          <button
            className="primary ok"
            disabled={colour && !valid}
            onClick={() => end(colour ? hex : "yes")}
          >
            {confirm || (colour ? "Apply" : "OK")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
type Props = {
  value: string | number;
  onChange: (e: { target: { value: string } }) => void;
  children?: React.ReactNode;
  "aria-label"?: string;
};
export function Select(props: Props) {
  const choices: Choice[] = [];
  React.Children.forEach(props.children, (o) => {
    if (
      React.isValidElement<{
        children: React.ReactNode;
        value?: string | number;
      }>(o)
    ) {
      const text = React.Children.toArray(o.props.children).join("");
      choices.push({ text, value: String(o.props.value ?? text) });
    }
  });
  const value = String(props.value);
  const selected = Math.max(
    0,
    choices.findIndex((c) => c.value === value),
  );
  const [open, show] = useState(false),
    [active, highlight] = useState(selected);
  const button = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const id = React.useId();
  function toggle() {
    highlight(selected);
    show(!open);
  }
  function choose(index: number) {
    const option = choices[index];
    if (!option) return;
    show(false);
    button.current?.focus({ preventScroll: true });
    props.onChange({ target: { value: option.value } });
  }
  useLayoutEffect(() => {
    if (!open) return;
    const trigger = button.current!,
      list = menu.current!;
    function place() {
      const box = trigger.getBoundingClientRect();
      const top =
        document.querySelector(".credit")?.getBoundingClientRect().top ||
        innerHeight;
      const bottomSpace = top - box.bottom - 14,
        topSpace = box.top - 14;
      const up =
        bottomSpace < Math.min(300, list.scrollHeight + 2) &&
        topSpace > bottomSpace;
      const width = Math.min(innerWidth - 16, Math.max(box.width, 180));
      list.dataset.side = up ? "top" : "bottom";
      Object.assign(list.style, {
        width: width + "px",
        maxHeight:
          Math.max(36, Math.min(300, up ? topSpace : bottomSpace)) + "px",
        left: Math.max(8, Math.min(box.left, innerWidth - width - 8)) + "px",
        top: up ? "auto" : box.bottom + 6 + "px",
        bottom: up ? innerHeight - box.top + 6 + "px" : "auto",
      });
    }
    function outside(e: Event) {
      if (
        !list.contains(e.target as Node) &&
        !trigger.contains(e.target as Node)
      )
        show(false);
    }
    place();
    const frame = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", outside, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", outside, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open || !menu.current) return;
    const list = menu.current,
      item = list.children[active] as HTMLElement;
    if (!item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [open, active]);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="uiSelect"
        role="combobox"
        aria-label={props["aria-label"]}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        onClick={toggle}
        onKeyDown={(e) => {
          const k = e.key;
          if (k === "Tab") {
            show(false);
            return;
          }
          if (!open && k !== "ArrowDown" && k !== "ArrowUp") return;
          if (
            ![
              "ArrowDown",
              "ArrowUp",
              "Enter",
              " ",
              "Escape",
              "Home",
              "End",
            ].includes(k)
          )
            return;
          e.stopPropagation();
          e.preventDefault();
          if (!open) {
            toggle();
            return;
          }
          if (k === "Escape") show(false);
          else if (k === "Enter" || k === " ") choose(active);
          else
            highlight(
              k === "Home"
                ? 0
                : k === "End"
                  ? choices.length - 1
                  : (active + (k === "ArrowDown" ? 1 : -1) + choices.length) %
                    choices.length,
            );
        }}
      >
        <span>{choices.find((c) => c.value === value)?.text || value}</span>
        <ChevronDown />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            id={id}
            className="choices dropList"
            role="listbox"
            aria-label={props["aria-label"] || "Options"}
          >
            {choices.map((c, i) => (
              <button
                type="button"
                tabIndex={-1}
                id={id + "-" + i}
                key={c.value}
                role="option"
                aria-selected={c.value === value}
                className={i === active ? "highlight" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  choose(i);
                }}
              >
                {c.text}
                {c.value === value && <Check />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
export function Colour({ value, onChange }: Props) {
  return (
    <button
      type="button"
      className="uiColour"
      aria-label="Choose colour"
      aria-haspopup="dialog"
      onClick={async () => {
        const v = await launch({
          title: "Choose colour",
          value: String(value),
        });
        if (v) onChange({ target: { value: v } });
      }}
    >
      <span style={{ background: String(value) }} />
      {value}
    </button>
  );
}

export function Tooltips() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tip = ref.current!;
    let timer = 0;
    function hide() {
      clearTimeout(timer);
      tip.hidden = true;
    }
    function show(e: PointerEvent) {
      hide();
      if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
      const button = e.target.closest<HTMLElement>("[data-tip]");
      if (!button) return;
      timer = window.setTimeout(() => {
        if (!button.isConnected || !button.matches(":hover")) return;
        const box = button.getBoundingClientRect();
        tip.textContent = button.dataset.tip || "";
        tip.hidden = false;
        tip.style.left =
          Math.max(
            6,
            Math.min(
              innerWidth - tip.offsetWidth - 6,
              box.left + (box.width - tip.offsetWidth) / 2,
            ),
          ) + "px";
        tip.style.top =
          (box.bottom + tip.offsetHeight + 40 < innerHeight
            ? box.bottom + 7
            : box.top - tip.offsetHeight - 7) + "px";
      }, 420);
    }
    document.addEventListener("pointerover", show);
    const events = ["pointerout", "scroll", "pointerdown", "keydown"];
    events.forEach((t) => document.addEventListener(t, hide, true));
    return () => {
      hide();
      document.removeEventListener("pointerover", show);
      events.forEach((t) => document.removeEventListener(t, hide, true));
    };
  }, []);
  return <div ref={ref} hidden className="appTip" role="tooltip" />;
}
