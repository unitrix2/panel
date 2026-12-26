import { decodeJwt } from "jose";
import { central, toolId } from "../src/cloud/central";
export async function verifyLaunch(
  ticket: unknown,
  service?: { fetch: typeof fetch },
) {
  const request = service ? service.fetch.bind(service) : fetch;
  if (typeof ticket !== "string" || ticket.length > 8192)
    throw Error("Invalid ticket");
  const claims = decodeJwt(ticket);
  const now = Date.now() / 1000;
  if (
    claims.appId !== "sso-ticket:" + toolId ||
    !claims.jti ||
    !claims.sub ||
    !claims.exp ||
    !claims.iat ||
    claims.exp <= now ||
    claims.iat > now + 10 ||
    claims.exp - claims.iat > 60
  )
    throw Error("Invalid launch");
  // Introspection returns the underlying session appId. Check the exact signed
  // ticket's audience above and require the same subject and live session below.
  const [auth, policy] = await Promise.all([
    request(central + "/api/auth/sso/introspect", {
      method: "POST",
      redirect: "manual",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: ticket }),
      signal: AbortSignal.timeout(9500),
    }),
    request(central + "/api/tools/" + toolId + "/policy", {
      redirect: "manual",
      headers: { "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(9500),
    }),
  ]).catch(() => {
    throw Error("Central transport");
  });
  if (!auth.ok || !policy.ok)
    throw Error("Central unavailable " + auth.status + "/" + policy.status);
  const v: any = await auth.json().catch(() => {
      throw Error("Central format");
    }),
    p: any = await policy.json().catch(() => {
      throw Error("Central format");
    });
  if (
    v.active !== true ||
    v.account?.status !== "ACTIVE" ||
    v.account.id !== claims.sub ||
    v.sessionId !== claims.jti ||
    p.id !== toolId ||
    p.isActive !== true ||
    p.ssoMode === "PUBLIC_OPEN" ||
    claims.exp <= Date.now() / 1000
  )
    throw Error("Central access denied");
  return {
    subject: claims.sub,
    verifiedId:
      typeof v.account.hrmsId === "string" &&
      /^[a-zA-Z0-9]+$/.test(v.account.hrmsId)
        ? v.account.hrmsId.toUpperCase()
        : "",
    hrms: String(v.account.hrmsId || "")
      .replace(/[^a-z0-9_-]/gi, "")
      .slice(0, 20)
      .toLowerCase(),
    expiry: claims.exp * 1000,
  };
}
