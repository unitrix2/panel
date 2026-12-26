# Test plan

## Context only

Run the sync and verify scripts described in [AGENTS](../AGENTS.md). Check the staged diff contains only intended paths. No database, npm install or production access is needed. A successful check does not prove documentation accuracy.

## Application changes

Use Node 22, npm ci, npm run build and node server/test.mjs. The repository's verification workflow uses those commands. The server test uses synthetic records in memory. It checks authorization, cloud storage, versions, presets, protected output, export linkage, retention and simulated SSO. Browser testing is additional.

| Changed area | Test with non-production data |
|---|---|
| Layout or styling | [Board cases](../references/boards/README.md) at desktop and phone widths. Compare SVG and PDF with baseline. |
| Projects | Edit, autosave, refresh, reopen, conflict, duplicate, favourite, search Hindi, preview, recycle, Undo and restore. Reuse the same project ID on save. |
| Bulk export | Select two synthetic trains, change temporary quantities, download, check project attribution and unchanged original designs. |
| Authentication | Valid and failed local login, sign out then central launch, role and depot restrictions, replay rejection, passive refresh. Keep live identities private. |
| Admin | Test user, admin and owner separately. Confirm API restrictions independently of visible buttons. |
| Database | Re-run init, open old data, verify chunked images and handle revision conflicts. Test expiry only in isolation. |
| New deployment | Check Pages asset, Worker binding and relevant production UI without mutating real orders. |

Record pass, fail and untested separately. [UI reference](../references/ui/README.md) lists expected navigation.

## Auto Hindi · 2026-12-27

Check NDLS completion, edit Hindi then change English, apply a suggestion, reopen a project, verify linked endpoints and inspect output language order. server/test.mjs exercises dictionary permissions.
