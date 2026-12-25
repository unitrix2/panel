# RailStudio Cloud

Production runs at https://panelboard.pages.dev/ from the main branch of unitrix2/panel. Pages Functions pass same-origin API requests to the railstudio-panel-new Worker using the RAIL_API service binding. The Worker URL remains a separate browser origin with the same Turso database. Sign in again on the Pages origin. Browser-local records do not transfer between origins.

The original 29 files at a359ba48 are preserved in backup/original-panel-a359ba48.zip. SHA-256 is 497ad7307f4200ef5a71c2e7dcb6d9896ea82e17f3e1a497b3e2dbf43e4be4a1. This archive stays outside the public build directory. Only RailStudio is served on Pages. Browser storage created by the retired editor is left untouched.

## Cloud projects

Signed-in users edit a versioned cloud project. Changes queue automatically after 1.6 seconds of inactivity. Ctrl+S flushes the queue. Device drafts recover pending edits. Reopening a project loads the latest revision. A stale revision is rejected, so either save a separate copy or explicitly discard unsynced changes and reopen. Guests retain local storage under the configured access policy.

Projects shows one current head per project. Prior project records are preserved individually because identical train numbers may refer to different artwork. Historical order records stay in rs_records and their previous export events stay in rs_events. New exports use temporary selection, quantity, warranty and letter fields and add activity without creating project rows. Repeated exports are not expenditure.

The owner grants Control Panel access under Permissions. Individual overrides take priority over role settings. Panel, depot activity and user management are separate grants. Only the owner can change grants, directory, contracts and global defaults. A master is local unless explicitly shared. Shared projects outside the depot are read-only. Copies become independent depot projects. The server checks permissions and revisions on writes. Settings refresh on reload.

The migration creates initial directory and record index snapshots within Turso. Existing project payloads remain intact. Images in new versions are content-addressed. Recycle bin and versions do not auto-purge. The UI lists the most recent 30 versions and 500 events.

## Operations

- Use Node 22, npm ci, npm run build and node server/test.mjs. The tests use a local in-memory libSQL database.
- Pages runs npm run build and serves dist. For changes to server code deploy the Worker separately with npm run cloud:deploy after Wrangler login. GitHub Pages CI does not update the Worker. Keep TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Worker secrets. Use a dedicated database. Never supply these values to Vite.
- First-run owner setup requires a private random SETUP_KEY and a new password. After the owner exists setup cannot create a second owner. Worker sessions last 12 hours. Changes to access policy apply on reload and export requests check the current policy.
- Set GOOGLE_CLIENT_ID in Worker secrets for a Web OAuth client with the production origin before enabling Google in Access. A new Google identity needs separate approval. Existing password accounts are not automatically linked by email.
- Registration is off by default. Both non-owner roles have depot-scoped archive access. Only the owner may manage accounts, assignments, firms and depots. Review claimed email addresses independently before approval.
- Access policies apply to the cloud app. They cannot prevent copying work already available to a guest in a local editor. The public static site has no access to the Worker database.
- The database stores project snapshots in parts. The application limits each serialized snapshot to 24 million characters. Files with many photos may hit platform limits earlier. If a cloud save fails, keep a local JSON backup.
