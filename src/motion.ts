import { useLayoutEffect, useRef } from "react";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = "cubic-bezier(.2,.82,.2,1)";
export function dismiss(element: HTMLElement | null, done: () => void) {
  if (!element || reduced()) return done();
  if (element.dataset.leaving) return;
  element.dataset.leaving = "true";
  const modal = element.closest(".shade");
  if (modal)
    modal.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 200,
      fill: "forwards",
    });
  const a = element.animate(
    [
      { opacity: 1, transform: "none" },
      {
        opacity: 0,
        transform: modal
          ? "translateY(18px) scale(.94)"
          : "translateY(16px) scale(.78,.48)",
      },
    ],
    { duration: 190, easing: "cubic-bezier(.4,0,.8,.3)", fill: "forwards" },
  );
  a.onfinish = () => {
    if (element.isConnected) done();
  };
}
export function useInspectorMotion(mini: boolean) {
  const ref = useRef<HTMLElement>(null),
    prev = useRef<DOMRect | null>(null);
  function capture() {
    prev.current = ref.current?.getBoundingClientRect() || null;
  }
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const old = prev.current;
    prev.current = null;
    el.getAnimations().forEach((a) => a.cancel());
    const box = el.getBoundingClientRect();
    if (!old) {
      el.animate(
        [
          { transform: "translateY(30px) scale(.82,.62)", opacity: 0 },
          {
            transform: "translateY(-2px) scale(1.008)",
            opacity: 1,
            offset: 0.78,
          },
          { transform: "none" },
        ],
        { duration: 370, easing: ease },
      );
      return;
    }

    const frames = [
      {
        height: old.height + "px",
        width: old.width + "px",
        transform: "scale(1)",
      },
      {
        height: box.height + "px",
        width: box.width + "px",
        transform: "scale(1)",
      },
    ];
    el.animate(frames, { duration: 330, easing: ease });
    el.animate(
      [{ scale: "1 1" }, { scale: ".965 1", offset: 0.44 }, { scale: "1 1" }],
      { duration: 330, easing: "ease-in-out" },
    );
    if (!mini)
      el.querySelector(".inside")?.animate(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 300, easing: ease },
      );
  }, [mini]);
  return { ref, capture };
}
export function useDisclosureMotion() {
  useLayoutEffect(() => {
    function toggle(e: MouseEvent) {
      if (reduced() || !(e.target instanceof Element)) return;
      const summary = e.target.closest("summary"),
        details = summary?.parentElement;
      if (
        !(details instanceof HTMLDetailsElement) ||
        e.target.closest("button,input,select")
      )
        return;
      e.preventDefault();
      const before = details.offsetHeight,
        opening = details.dataset.to
          ? details.dataset.to === "closed"
          : !details.open;
      details.getAnimations().forEach((a) => a.cancel());
      details.open = opening;
      const after = details.offsetHeight;
      details.open = true;
      details.dataset.to = opening ? "open" : "closed";
      details.style.overflow = "hidden";
      const a = details.animate(
        [{ height: before + "px" }, { height: after + "px" }],
        { duration: 260, easing: ease },
      );
      a.onfinish = () => {
        details.open = opening;
        details.style.overflow = "";
        delete details.dataset.to;
      };
    }
    document.addEventListener("click", toggle);
    return () => document.removeEventListener("click", toggle);
  }, []);
}
