# Persistence and migration

Cloud data uses Turso/libSQL through server/api.ts. Read server/schema.sql and init() before touching storage. The client store and Dexie provide device state and recovery. Cloud autosave is debounced, including a 1600 ms change timer in src/cloud/sync.ts. Flush or call safe() before switching projects. Preserve unsaved local changes on errors.

| Tables | Purpose |
|---|---|
| rs_users, rs_sessions, rs_central, rs_launch_used | Local users, expiring sessions, central subject links and one-time launch tracking |
| rs_settings, rs_pdf, rs_limits | Revisioned owner configuration, protected PDF settings and rate counters |
| rs_heads, rs_records, rs_versions | One current head per project, immutable snapshots, version linkage |
| rs_parts | Ordered payload chunks and deduplicated photo assets with asset-prefixed keys |
| rs_search, rs_presence, rs_stars | Keywords, linked classification, editing presence and per-user favourites |
| rs_footers | Personal style presets, up to 50 per user |
| rs_events, rs_project_exports | Audit events and per-project exports |
| rs_initial_directory, rs_initial_records, rs_migrations | Historical snapshots and migration bookkeeping |

## Persistence invariants

- A save updates the existing head using its revision. Conflicts must remain visible. A copy gets a different head. Avoid duplicate heads on retries. Preserve leading zeroes, all language slots, project batches and shared photo references.
- A project snapshot includes p, mode, print settings and flags. Validate with src/model.ts. The server currently checks serialized length below 24,000,000 before packing and chunks the packed data in 160,000-character segments.
- Recycle sets a timestamp. Restore requires the corresponding permission and revision. With nonzero retention, listing projects can permanently purge expired heads and versions for all depots. Never enable it to test in production. Shared assets and saved orders are retained.
- Search indexes older projects lazily when listed. Avoid loading all full image data just to search. Preserve project visibility checks. Export history starts with linked events, not reconstructed guesses.
- Use additive, repeatable migrations. Test a fresh in-memory DB, repeated init, older records, stale revisions and two depots. Preserve independent backups before any authorized destructive migration. The code ZIP does not contain a Turso backup.

## Auto Hindi · 2026-12-27

rs_hindi keys by scope, kind and normalized English. User scope keeps personal overrides. Global scope holds shared entries. Pending personal corrections are visible to owners for review. Optional project hindiFields records manual edits.
