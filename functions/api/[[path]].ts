// Only the production Pages hostname may reach the shared RailStudio service.
interface Bindings {
  RAIL_API?: { fetch(request: Request): Promise<Response> };
}
export async function onRequest({
  request,
  env,
}: {
  request: Request;
  env: Bindings;
}) {
  const url = new URL(request.url);
  if (url.hostname !== "panelboard.pages.dev" || !env.RAIL_API)
    return Response.json(
      { error: "Sign in at panelboard.pages.dev" },
      { status: 403 },
    );
  if (request.method !== "POST" || request.headers.get("origin") !== url.origin)
    return Response.json({ error: "Invalid request" }, { status: 403 });
  return env.RAIL_API.fetch(request);
}
