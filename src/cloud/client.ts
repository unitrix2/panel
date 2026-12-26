import type { SavedFooter } from "../features/footerPresets";
import { launch, central, pages, toolId } from "./central";
import type { Power, Rules } from "./rights";
import directory from "../features/demand/defaults.json";
import { applyDirectory } from "../features/demand/directory";
export type User = {
  id: string;
  username: string;
  email: string;
  role: string;
  depot: string;
  status: string;
};
export type Config = typeof directory & {
  autoHindi?: boolean;
  retentionDays?: number;
  footerDefault?: SavedFooter;
  branding?: {
    accent: string;
    theme: "light" | "dark" | "system";
    force: boolean;
  };
  letter?: {
    logo: string;
    signature: string;
    logoSize: number;
    signSize: number;
    align: "left" | "center" | "right";
    enclosure: boolean;
  };
  defaults?: { ink: string; border: number; opacity: number; heading: string };
  contracts?: Record<
    string,
    { firm: string; rate: number; gst: number; expiry?: string }
  >;
  rules?: Rules;
  policy: "A" | "B" | "C";
  register: boolean;
  google: boolean;
  googleClient?: string;
};
export type Session = {
  footers?: SavedFooter[];
  power: Record<Power, boolean>;
  me: User | null;
  settings: Config;
  revision: number;
  setup: boolean;
  googleId: string;
};
export const cloud =
  location.hostname === "panelboard.pages.dev" ||
  location.hostname.endsWith(".workers.dev") ||
  location.port === "8787" ||
  document.querySelector("meta[name=rail-cloud]") !== null;
export let session: Session | undefined;
export async function api<T = any>(
  path: string,
  body: unknown = {},
): Promise<T> {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session ? { "X-Rail-User": session.me?.id ?? "guest" } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Cloud unavailable. Retry when online.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Request failed");
  return data;
}
export function startSSO() {
  sessionStorage.setItem("rail-sso-start", String(Date.now()));
  location.assign(launch);
}
export function hasTicket() {
  return new URLSearchParams(location.hash.slice(1)).has("sso_ticket");
}
export async function connect() {
  if (!cloud) return;
  let uid: string | undefined;
  if (hasTicket()) {
    const q = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname + location.search);
    if (
      q.get("tool_id") !== toolId ||
      ![central, pages].includes(q.get("sso_origin") || "")
    )
      throw Error("Unrecognised RailStudio launch. Start SSO again.");
    const result = await api("sso", { ticket: q.get("sso_ticket") });
    uid = result.uid;
    sessionStorage.removeItem("rail-sso-start");
  }
  session = await api<Session>("session");
  if (uid && session.me?.id !== uid)
    throw Error("SSO session did not open. Allow cookies and retry.");
  applyDirectory(session.settings);
}
export async function permit() {
  if (cloud) await api("permit");
}
export const account = () => window.dispatchEvent(new Event("rail-account"));
export function allowed() {
  if (session && !session.me && session.settings.policy !== "C") {
    account();
    return false;
  }
  return true;
}

export function accountLabel(user?: Pick<User, "username" | "id"> | null) {
  if (!user) return "Sign in";
  const match = /^sso-([a-z0-9_-]+)-([a-f0-9]{10})$/.exec(user.username);
  if (!match || !user.id.startsWith(match[2])) return user.username;
  return match[1] === "user" ? "SSO Account" : match[1].toUpperCase();
}
