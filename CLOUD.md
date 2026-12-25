# RailStudio Cloud

Production runs at https://panelboard.pages.dev/ from the main branch of unitrix2/panel. Pages Functions pass same-origin API requests to the railstudio-panel-new Worker using the RAIL_API service binding. The Worker URL remains a separate browser origin with the same Turso database. Sign in again on the Pages origin. Browser-local records do not transfer between origins.

The original 29 files at a359ba48 are preserved in backup/original-panel-a359ba48.zip. SHA-256 is 497ad7307f4200ef5a71c2e7dcb6d9896ea82e17f3e1a497b3e2dbf43e4be4a1. This archive stays outside the public build directory. Only RailStudio is served on Pages. Browser storage created by the retired editor is left untouched.

## Orders

Sign in before designing. Projects → Repeat orders → Save train creates an immutable snapshot in the assigned depot. Search by train number, route or name. Print PDF reuses the board selection, splits, layout and quantities. Repeat & edit loads a copy. Both use today's demand date and clear the previous letter reference. A combined PDF download also records a snapshot. The app does not submit print jobs to a supplier. Saved orders refer to the current firm and depot directory. Review contract changes before reordering. Guest records and unsaved drafts stay local. The archive is not automatic cross-device draft sync.

## Operations

- Use Node 22, npm ci, npm run build and node server/test.mjs. The tests use a local in-memory libSQL database.
- Pages runs npm run build and serves dist. For changes to server code deploy the Worker separately with npm run cloud:deploy after Wrangler login. GitHub Pages CI does not update the Worker. Keep TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Worker secrets. Use a dedicated database. Never supply these values to Vite.
- First-run owner setup requires a private random SETUP_KEY and a new password. After the owner exists setup cannot create a second owner. Worker sessions last 12 hours. Changes to access policy apply on reload and export requests check the current policy.
- Set GOOGLE_CLIENT_ID in Worker secrets for a Web OAuth client with the production origin before enabling Google in Access. A new Google identity needs separate approval. Existing password accounts are not automatically linked by email.
- Registration is off by default. Both non-owner roles have depot-scoped archive access. Only the owner may manage accounts, assignments, firms and depots. Review claimed email addresses independently before approval.
- Access policies apply to the cloud app. They cannot prevent copying work already available to a guest in a local editor. The public static site has no access to the Worker database.
- The database stores project snapshots in parts. The application limits each serialized snapshot to 24 million characters. Files with many photos may hit platform limits earlier. If a cloud save fails, keep a local JSON backup.
