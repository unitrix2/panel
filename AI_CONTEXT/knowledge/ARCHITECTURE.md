# Code tour

Paths below are relative to the repository root. [Generated map](../generated/PROJECT_MAP.md) lists tracked modules and dependencies.

| Responsibility | Entry points | Trace |
|---|---|---|
| Boot and session | src/main.tsx, src/App.tsx, src/cloud/Account.tsx | Resolve local or cloud context, start store, restore account-scoped state |
| Workspace | src/Workspace.tsx, src/store.ts, src/model.ts | Zustand state, local persistence, undo/redo, selected mode and element, Zod validation |
| Artwork | src/engine/layout.ts, src/engine/edit.ts, src/Board.tsx | Parts in logical coordinates, style patches, synchronized peers, SVG output |
| Editing | src/Inspector.tsx, src/controls.tsx, src/Photos.tsx | Floating controls, locks and photo editing |
| Inventory | src/features/catalog.tsx, src/features/Coach.tsx | Generate variant IDs and resolve selection and coach series |
| Print | src/features/ExportCenter.tsx, sheets.tsx, output.tsx | Temporary copy, selected designs, proofs, output and activity |
| Library | src/cloud/Projects.tsx, ProjectTools.tsx, sync.ts, archive.ts | Head list, previews, snapshots, save queue and copies |
| Server | functions/api/[[path]].ts, server/api.ts, server/schema.sql | Pages origin checks, bound Worker API, Turso via libSQL |

## Safe extension points

A board change usually crosses model, logical layout, inspector, artwork and print output. Check [business rules](BUSINESS_RULES.md) first. Keep mode numbers, side indices, style keys and selection IDs stable. Extend schemas with defaults or explicit migration. Round-trip an old project through checked(), cloud save and reopen. Avoid storing presentation-only state in Project.

A new feature should have a focused module. Keep the existing calculator isolated. Follow the path from UI action to server permission check before adjusting access. Read [database](DATABASE.md) before editing synchronization.

## Auto Hindi · 2026-12-27

src/hindi contains local conversion, paired inputs and moderation. public/rail-stations.json is a filtered community list with adjacent MIT attribution. No translation service calls.
