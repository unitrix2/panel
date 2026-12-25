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
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Cloud unavailable. Retry when online.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Request failed");
  return data;
}
export async function connect() {
  if (!cloud) return;
  session = await api<Session>("session");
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
