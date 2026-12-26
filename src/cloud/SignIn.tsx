import { startSSO } from "./client";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  TrainFront,
  UserRound,
  X,
  LoaderCircle,
} from "lucide-react";
import { api, session } from "./client";
import { Select } from "../Dialogs";
import "./signin.css";

let sdk: Promise<void> | undefined;
function googleSdk() {
  if ((window as any).google?.accounts?.id) return Promise.resolve();
  return (sdk ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdk = undefined;
      reject(
        Error(
          "Google could not load. Check your connection or browser settings.",
        ),
      );
    };
    document.head.append(script);
  }));
}
type Stage = { credential: string; username?: string };
export function SignIn({
  close,
  go,
  derive,
}: {
  close?: () => void;
  go: (tab: string) => void;
  derive: (p: string, u: string) => Promise<string>;
}) {
  const { googleId, settings, setup } = session!;
  const [busy, working] = useState(false),
    [message, notify] = useState(""),
    [visible, reveal] = useState(false),
    [stage, next] = useState<Stage>(),
    [depot, choose] = useState(""),
    [loaded, ready] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const enabled = settings.google && !!googleId;
  async function run(task: () => Promise<void>) {
    working(true);
    notify("");
    try {
      await task();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to sign in. Try again.");
    } finally {
      working(false);
    }
  }
  async function google(
    credential: string,
    extra: Record<string, string> = {},
  ) {
    const r = await api("google", { credential, ...extra });
    if (r.pending) {
      next(undefined);
      notify("Your request is awaiting Super Admin approval.");
      return;
    }
    if (r.link || r.chooseDepot) {
      next({ credential, username: r.username });
      reveal(false);
      return;
    }
    location.reload();
  }
  useEffect(() => {
    if (!enabled || stage) return;
    let active = true;
    ready(false);
    googleSdk()
      .then(() => {
        if (!active || !host.current) return;
        const g = (window as any).google.accounts.id;
        g.initialize({
          client_id: googleId,
          auto_select: false,
          callback: ({ credential }: { credential: string }) => {
            if (active) void run(() => google(credential));
          },
        });
        host.current.replaceChildren();
        g.renderButton(host.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          width: Math.min(
            360,
            host.current.parentElement!.querySelector("form")!.clientWidth,
          ),
        });
        ready(true);
      })
      .catch((e) => {
        if (active) notify(e.message);
      });
    return () => {
      active = false;
    };
  }, [enabled, stage, googleId]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      username = String(form.get("username") || "").trim(),
      password = String(form.get("password") || "");
    await run(async () => {
      if (stage)
        return google(
          stage.credential,
          stage.username
            ? { password: await derive(password, stage.username) }
            : { depot },
        );
      await api("login", {
        username,
        password: username.includes("@")
          ? password
          : await derive(password, username),
      });
      location.reload();
    });
  }
  return (
    <div
      className="shade accountShade authShade"
      onClick={(e) => {
        if (!busy && e.target === e.currentTarget) close?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="authTitle"
        className="authCard"
      >
        <div className="authBrand">
          <span>
            <TrainFront size={23} />
          </span>
          RailStudio
          {close && (
            <button type="button" aria-label="Close" onClick={close}>
              <X />
            </button>
          )}
        </div>
        <h2 id="authTitle">
          {stage
            ? stage.username
              ? "Link your account"
              : "Choose your depot"
            : "Welcome back"}
        </h2>
        <p>
          {stage
            ? stage.username
              ? "Enter your RailStudio password once to connect your verified Google account."
              : "New accounts need approval from the Super Admin."
            : "Sign in to access your projects and designs."}
        </p>
        <form onSubmit={submit} key={stage ? "google" : "login"}>
          {!stage && (
            <label>
              Username or email
              <div>
                <UserRound />
                <input
                  name="username"
                  required
                  placeholder="Enter username or email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
            </label>
          )}
          {stage && !stage.username ? (
            <Select value={depot} onChange={(e) => choose(e.target.value)}>
              {[
                <option key="empty" value="">
                  Select depot
                </option>,
                ...settings.depots.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name}
                  </option>
                )),
              ]}
            </Select>
          ) : (
            <label>
              RailStudio password
              <div>
                <LockKeyhole />
                <input
                  required
                  name="password"
                  placeholder="Enter password"
                  autoComplete="current-password"
                  type={visible ? "text" : "password"}
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => reveal(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
          )}
          {message && <small role="status">{message}</small>}
          <button
            disabled={busy || !!(stage && !stage.username && !depot)}
            className="primary"
          >
            {busy ? (
              <LoaderCircle className="spinIcon" />
            ) : stage ? (
              stage.username ? (
                "Link & sign in"
              ) : (
                "Request access"
              )
            ) : (
              "Sign in"
            )}
            {!busy && <ArrowRight />}
          </button>
        </form>
        {stage ? (
          <button
            className="authBack"
            onClick={() => {
              next(undefined);
              notify("");
              reveal(false);
            }}
          >
            Back to sign in
          </button>
        ) : (
          <>
            <div className="authOr">or continue with</div>
            <button
              type="button"
              className="authSso liveSso"
              disabled={busy}
              onClick={startSSO}
            >
              <Building2 />
              Sign in with SSO <small>CNB</small>
            </button>
            <div className="authGoogle" ref={host} hidden={!loaded} />
            {!loaded && (
              <button className="authSso" disabled>
                <b>G</b>Continue with Google
                <small>{enabled ? "Loading…" : "Setup pending"}</small>
              </button>
            )}
            {(settings.register || setup) && (
              <div className="authActions">
                {settings.register && (
                  <button onClick={() => go("Register")}>
                    Request an account
                  </button>
                )}
                {setup && (
                  <button onClick={() => go("Setup")}>Owner setup</button>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
