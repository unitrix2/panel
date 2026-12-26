# Current handover

**Previous application baseline** — 093a097 on main, verified against origin/main when this context was created. This is an application baseline, not a claim about the newest documentation commit.

**Previous application work** — Navigation simplified. Cloud Projects now supports HRMS labels, search, filter counts, current project indicator, thumbnails, board summaries, quick preview, bulk actions, export history, recycle and Undo. Owner retention is optional and defaults to off. Footer presets and dedicated controls shipped in the preceding change.

**Release evidence** — The previous session verified the production frontend markers and session API after 093a097. Its isolated tests covered recycle/Undo, a combined two-project PDF and two export records, mobile width and the Design shortcut. Those checks are historical. Verify current deployment separately when relevant.

**Current work** — Auto Hindi in src/hindi and the authenticated dictionary API. Deploy the Worker before Pages. Verify live assets separately. Manual spellings take priority and unknown names require review.

**Next session** — Check git status and log. Ask for or follow the user's next concrete task. Google setup, printing-area controls and Other Awareness remain deferred. Check [known limits](planning/KNOWN_ISSUES.md) first. Do not assume credentials or local ignored test helpers exist on a new PC.
