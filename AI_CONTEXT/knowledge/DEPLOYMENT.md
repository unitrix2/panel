# Production topology

| Component | Current target |
|---|---|
| Source | unitrix2/panel, main |
| Static frontend | Cloudflare Pages project panelboard, https://panelboard.pages.dev/ |
| Pages API | functions/api/[[path]].ts → RAIL_API production binding |
| Backend | railstudio-panel-new via wrangler.worker.jsonc |
| Central service | CNB bound to cnb-depot |
| Storage | Turso via Worker environment |

.github/workflows/pages.yml runs Node 22, npm ci, build and server tests. It is a verification workflow. Production Pages has used Git integration. Check the actual deployment instead of assuming a successful push means live code. Only dist belongs in the public build. Keep backup and AI_CONTEXT out of public assets.

## When a release is requested

1. Inspect branch, remote, credentials availability and diff. Follow [testing](../guides/TESTING.md). For schema edits plan compatibility and recovery before writing.
2. A backend change needs a Worker deployment. When compatible with old clients, deploy the tested Worker first using `npm run cloud:deploy`. Verify required bindings and environment names in the intended account. Never print values.
3. Publish the intended commit to the correct branch within the requested scope. Watch Pages status. Use `npm run pages:deploy` only as an authorized manual production alternative. A manual Pages deploy and a Worker deploy are separate operations.
4. Confirm the production HTML references the new bundle, then exercise a relevant UI path and API. A Pages preview hostname cannot exercise the production API proxy. Use synthetic projects or an authorized session. Report local, GitHub, Worker and Pages results separately.
5. Document release status and remaining limitations. For rollback see [recovery](../guides/RECOVERY.md).

A context-only change needs no manual site, Worker or database deployment. Existing push automation may still run.
