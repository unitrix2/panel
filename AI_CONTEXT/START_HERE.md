# RailStudio | Start here

This is the handover for **unitrix2/panel**. The live editor is [panelboard.pages.dev](https://panelboard.pages.dev/). The npm package and Worker retain older names. Check the remote before editing.

## First two minutes

1. Read [agent instructions](AGENTS.md), [current handover](HANDOVER.md) and [product context](PROJECT_CONTEXT.md). Respect the user's latest request and any higher-priority instructions.
2. Run `git status -sb`, `git remote -v` and `git log -5 --oneline` locally. Do not post credentials or remote URLs containing tokens. Compare the handover baseline to the actual checkout. Inspect any newer changes before relying on this snapshot.
3. Pick a row below. Read those notes and the actual implementation. For discussion or review only, stop before editing.
4. For a change, complete the [write-back checklist](AGENTS.md#before-finishing-a-change). If interrupted, leave an exact checkpoint in HANDOVER.

| Task | Read first | Start in the repo |
|---|---|---|
| Fresh machine | [Setup](guides/NEW_PC_SETUP.md), [testing](guides/TESTING.md) | package.json |
| Board types, text, mirroring, photos | [Rules](knowledge/BUSINESS_RULES.md), [design](knowledge/DESIGN_SYSTEM.md) | src/model.ts, src/engine/layout.ts, src/Board.tsx |
| New footer or style control | [Design](knowledge/DESIGN_SYSTEM.md), [visual checks](references/boards/README.md) | src/features/PanelFooter.tsx, src/features/footerOptions.ts |
| Demand, calculator, exports | [Documents](knowledge/DEMAND_EXPORT.md), [rules](knowledge/BUSINESS_RULES.md) | src/features/ExportCenter.tsx |
| Cloud projects, recoveries | [Storage](knowledge/DATABASE.md), [architecture](knowledge/ARCHITECTURE.md) | src/cloud/sync.ts, server/api.ts |
| Accounts, SSO, permissions | [Auth](knowledge/AUTHENTICATION.md), [routes](generated/API_MAP.md) | src/cloud/client.ts, server/central.ts |
| Navigation, responsive UI | [Preferences](knowledge/USER_PREFERENCES.md), [UI checks](references/ui/README.md) | src/Workspace.tsx |
| Release or rollback | [Deployment](knowledge/DEPLOYMENT.md), [recovery](guides/RECOVERY.md) | wrangler.jsonc, wrangler.worker.jsonc |
| What's finished or next | [Features](knowledge/FEATURES.md), [pending](planning/PENDING_TASKS.md), [roadmap](planning/ROADMAP.md), [limits](planning/KNOWN_ISSUES.md) | [Change history](CHANGELOG.md) |

[Project map](generated/PROJECT_MAP.md) · [Decisions](history/DECISIONS.md) · [Sessions](history/SESSION_LOG.md) · [Copyable prompt](QUICK_START.md)

All agent material lives under AI_CONTEXT by request. This folder does not install hooks, start a service or change the site. Agents launched elsewhere may need the explicit prompt.
