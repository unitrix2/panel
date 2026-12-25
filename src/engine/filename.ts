import type { Project } from "../model";
const two = (n: number) => String(n).padStart(2, "0");
const clean = (v: string) =>
  v
    .replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[. ]+|[. ]+$/g, "");
function limit(text: string, max: number) {
  const enc = new TextEncoder();
  if (enc.encode(text).length <= max) return text;
  let out = "";
  for (const ch of text) {
    if (enc.encode(out + ch).length > max) break;
    out += ch;
  }
  return out.trimEnd();
}
export function filenames(p: Project, custom = "", now = new Date()) {
  const routes = p.link ? p.routes.slice(1) : [p.routes[0]];
  const stations = [
    routes[0][3].trim() || routes[0][2],
    ...routes.map((r) => r[5].trim() || r[4]),
  ];
  const route = stations
    .map((s) => clean(s.toUpperCase()))
    .filter(Boolean)
    .join(" - ");
  const numbers = routes
    .map((r) => r.slice(0, 2).map(clean).filter(Boolean).join("-"))
    .filter(Boolean)
    .join(" ");
  const stamp =
    two(now.getDate()) +
    two(now.getMonth() + 1) +
    now.getFullYear() +
    " " +
    two(now.getHours()) +
    two(now.getMinutes()) +
    two(now.getSeconds());
  const manual = clean(custom)
    .replace(/\.(pdf|svg|zip|png)$/i, "")
    .trim();
  function name(label = "", index?: number, copy?: number) {
    const prefix =
      index === undefined ? "" : String(index + 1).padStart(3, "0") + " - ";
    const desc =
      limit(clean(label.replace(/ · /g, " ")), 58) +
      (copy === undefined ? "" : " Copy " + (copy + 1));
    const main =
      manual ||
      [limit(route, 110), limit(numbers, 55)].filter(Boolean).join(" ") ||
      "Train";
    const tail = [desc, manual ? "" : stamp].filter(Boolean).join(" ");
    const safe =
      manual && index === undefined
        ? limit(manual, 200)
        : limit(main, 205 - new TextEncoder().encode(tail).length) + " " + tail;
    const base = clean(prefix + safe);
    return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(base)
      ? "_" + base
      : base;
  }
  return name;
}
