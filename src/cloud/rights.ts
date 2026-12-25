export const permissions = {
  pdf: "Board PDF export",
  letter: "Demand letter PDF",
  estimate: "Calculator PDF",
  png: "PNG download",
  svg: "SVG download",
  json: "Project JSON download",
  panel: "Open Control Panel",
  activity: "View depot activity",
  users: "Manage depot users",
  same: "Edit same level",
  junior: "Edit junior projects",
  senior: "Edit senior projects",
  master: "Manage depot masters",
  remove: "Archive others’ projects",
  copy: "Make copies",
  create: "Create projects",
};
export type Power = keyof typeof permissions;
export type Rules = Record<string, Partial<Record<Power, boolean>>>;
export function rights(me: any, rules: Rules = {}) {
  const initial: Partial<Record<Power, boolean>> = {
    pdf: true,
    letter: true,
    estimate: true,
    png: true,
    svg: true,
    json: true,
    same: true,
    junior: true,
    create: true,
    copy: true,
  };
  return Object.fromEntries(
    (Object.keys(permissions) as Power[]).map((k) => [
      k,
      !!me &&
        (me.role === "owner" ||
          (rules[me.id]?.[k] ?? rules[me.role]?.[k] ?? initial[k] ?? false)),
    ]),
  ) as Record<Power, boolean>;
}
export function access(me: any, r: any, p: ReturnType<typeof rights>) {
  const own = me.id === r.uid,
    owner = me.role === "owner",
    local = r.depot === me.depot,
    master = !!r.shared;
  const level =
    me.role === r.role
      ? "same"
      : me.role === "admin" && r.role === "user"
        ? "junior"
        : "senior";
  const edit =
    owner ||
    (local &&
      (own || p[level]) &&
      (!master || (p.master && r.shared === "local")));
  return {
    edit,
    remove: edit && (owner || own || p.remove),
    promote: owner || (edit && p.master),
    own,
  };
}
