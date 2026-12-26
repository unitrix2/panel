# Accounts and access

The production editor is [RailStudio](https://panelboard.pages.dev/). Central Tools is [CNB](https://ncccnb.pages.dev/tools). Look in src/cloud/central.ts for the launch URL and tool ID. Central app code lives separately.

## Session flow

- src/cloud/Account.tsx waits for account readiness before opening the studio or /admin. Normal login accepts username or email. Google code requires configured OAuth. Do not infer live availability from a visible button.
- A new SSO launch takes priority over an old local session. src/cloud/client.ts checks origin and tool, removes the fragment, exchanges the ticket and reads back the session identity. Restart through Tools after an invalid launch.
- server/central.ts verifies ticket audience and time constraints, consults CNB introspection and policy via the Worker binding, and checks active status, subject, session and expiry. Keep redirect handling compatible with Workers. Decoding alone never establishes identity. server/api.ts records replay prevention and issues a fresh RailStudio session.
- The central subject maps to a separate local identity. The verified HRMS allowlist SSO_OWNER_IDS controls SSO owner access. Other new SSO identities begin as users. Preserve local promotions. Do not inherit owner rights from a central role label or merge password accounts by display name.
- Use accountLabel() and the project person() formatter to show an uppercase HRMS label and (SSO) where appropriate. An identity label is for display only.

## Authorization

Roles are owner, admin and user. The owner is Super Admin. Check src/cloud/rights.ts for defaults, per-role and per-user overrides. These include Control Panel, activity, user management, edit levels, shared masters, copies, deletion and export formats. Server-side visibility and action checks are decisive. Preserve depot scope and explicit master sharing.

Access policies A, B and C govern sign-in requirements, guest editing and guest export. Verify the configured policy on a target installation. Never log raw session cookies, tickets, credentials, signatures or private HRMS IDs. Use synthetic test accounts.

## Auto Hindi · 2026-12-27

Signed-in users learn personal spellings on Hindi blur. Only owners publish globally and approve or reject suggestions. All signed-in depots share approved words.
