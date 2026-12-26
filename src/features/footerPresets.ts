import { z } from "zod";
import { nodeStyle, key, type Style, type Project } from "../model";
export const footerPreset = z.object({
  name: z.string().trim().min(1).max(48),
  style: nodeStyle.pick({
    decoration: true,
    footerOptions: true,
    footerColors: true,
    footerGap: true,
    footerScale: true,
    depth: true,
    thickness: true,
    opacity: true,
    color: true,
  }),
});
export type SavedFooter = z.infer<typeof footerPreset>;
export function saved(user?: string): SavedFooter[] {
  try {
    return footerPreset
      .array()
      .parse(JSON.parse(localStorage.getItem(storageKey(user)) || "[]"));
  } catch {
    return [];
  }
}
export const storageKey = (user?: string) =>
  "rail:footers:" + (user || "guest");
export function copyFooter(source: Style, target: Style = {}): Style {
  const id = source.decoration ?? "classic";
  const opts = { ...source.footerOptions?.[id] };
  if (id === "classic") {
    if (source.depth !== undefined) opts.depth ??= source.depth;
    opts.thickness ??= source.thickness ?? 5;
  } else {
    opts.scale ??= source.footerScale ?? 100;
    opts.spacing ??= source.footerGap ?? 5;
  }
  const colors = { ...target.footerColors };
  if (source.footerColors?.[id]) colors[id] = source.footerColors[id];
  else delete colors[id];
  return {
    decoration: id,
    footerOptions: { ...target.footerOptions, [id]: opts },
    footerColors: colors,
    color: source.color,
    opacity: source.opacity,
    ...(id === "classic" ? { depth: undefined, thickness: undefined } : {}),
  };
}
export function defaultStyles(p: Project, style: Style) {
  const styles = { ...p.styles };
  for (const [m, s] of [
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [3, 0],
    [3, 2],
    [3, 4],
  ]) {
    const k = key(m, s, "curve");
    styles[k] = { ...styles[k], ...copyFooter(style, styles[k]) };
  }
  return styles;
}
