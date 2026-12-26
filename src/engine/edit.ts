import { key, Part, Project, Style } from "../model";
import { layout } from "./layout";
const location = (a: Part) => ["en", "hi"].includes(a.role);
const number = (a: Part) => ["upper", "lower"].includes(a.role);
export function change(
  p: Project,
  m: number,
  side: number,
  part: Part,
  props: Style,
) {
  const styles = { ...p.styles },
    locks = p.locks;
  const sides = (m < 2 || m === 4) && locks.sync ? [side, side ^ 1] : [side];
  for (const s of sides) {
    const mirrored = s !== side && location(part);
    const id =
      mirrored && m === 4
        ? part.id.replace(
            /-(\d+)-/,
            (_, i) => "-" + (p.routes.length - 1 - Number(i)) + "-",
          )
        : mirrored
          ? part.id.replace(/-([01])-/, (x, i) => (i === "1" ? "-0-" : "-1-"))
          : part.id;
    const all = layout(p, m, s),
      target = all.find((a) => a.id === id);
    if (!target) continue;
    const get = (a: Part) => p.styles[key(m, s, a.id)] || {};
    const scaledX = mirrored ? -1 : 1;
    const dx = ((props.x ?? get(part).x ?? 0) - (get(part).x ?? 0)) * scaledX;
    const dy = (props.y ?? get(part).y ?? 0) - (get(part).y ?? 0);
    const origin = p.styles[key(m, side, part.id)] || {};
    const deltaX =
      s === side
        ? dx
        : ((props.x ?? origin.x ?? 0) - (origin.x ?? 0)) * scaledX;
    const deltaY =
      s === side ? dy : (props.y ?? origin.y ?? 0) - (origin.y ?? 0);
    for (const a of all) {
      const base = get(a),
        same = a.id === id;
      if (base.locked && !same) continue;
      const row =
        a.row === target.row ||
        locks.links ||
        (m === 4 &&
          number(a) &&
          number(target) &&
          a.role === target.role &&
          locks.rows);
      const match = a.role === target.role;
      const val: Style = same ? { ...props } : {};
      if (same && s !== side && part.kind === "curve") {
        const d = props.decoration ?? origin.decoration ?? "classic";
        if (props.footerOptions || props.footerColors) val.decoration = d;
        if (props.footerOptions)
          val.footerOptions = {
            ...base.footerOptions,
            [d]: props.footerOptions[d] ?? {},
          };
        if (props.footerColors) {
          const colors = { ...base.footerColors };
          if (props.footerColors[d]) colors[d] = props.footerColors[d];
          else delete colors[d];
          val.footerColors = colors;
        }
      }
      let x = same,
        y = same,
        dir = 1;
      if (!same && (match || (number(a) && number(target)))) {
        if (locks.fonts && props.size !== undefined) val.size = props.size;
        if (locks.colors && props.color) val.color = props.color;
        if (locks.badges && a.kind === "badge")
          for (const k of [
            "shape",
            "width",
            "height",
            "padding",
            "radius",
          ] as const)
            if (k in props) Object.assign(val, { [k]: props[k] });
        if (
          match &&
          locks.rows &&
          row &&
          (location(a) || number(a) || a.role === "corner")
        )
          y = true;
      }
      if (row && location(target) && location(a)) {
        if (locks.columns && target.id.split("-")[1] === a.id.split("-")[1])
          x = true;
        if (locks.languageGap) y = true;
      }
      if (row && target.kind === "arrow" && number(a) && locks.arrow) {
        x = true;
        y = true;
      }
      if (
        m === 4 &&
        locks.rows &&
        number(a) &&
        number(target) &&
        !match &&
        locks.equal
      ) {
        y = true;
        dir = -1;
      }
      if (row && number(target) && a.row === target.row) {
        if (locks.center && (number(a) || a.kind === "arrow")) x = true;
        if (locks.equal && number(a) && !match) {
          y = true;
          dir = -1;
        }
      }
      if (row && target.kind === "badge" && a.role === "badgeText") {
        x = true;
        y = true;
      }
      if (
        locks.links &&
        target.id.replace(/\d/, "") === a.id.replace(/\d/, "")
      ) {
        x = true;
        y = true;
      }
      if (x && props.x !== undefined) val.x = (base.x || 0) + deltaX;
      if (y && props.y !== undefined) val.y = (base.y || 0) + deltaY * dir;
      if (locks.rows && match && location(a) && row && props.y !== undefined)
        val.y = (get(target).y || 0) + deltaY;
      if (
        locks.columns &&
        location(a) &&
        location(target) &&
        row &&
        target.id.split("-")[1] === a.id.split("-")[1] &&
        props.x !== undefined
      )
        val.x = (get(target).x || 0) + deltaX;
      if (Object.keys(val).length)
        styles[key(m, s, a.id)] = { ...base, ...val };
    }
  }
  return styles;
}
