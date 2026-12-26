# Decisions and reasons

| Accepted decision | Why it matters |
|---|---|
| All handover material stays under AI_CONTEXT | Keep the repository root and existing workflows unchanged. A new AI may need the explicit prompt. |
| Keep panel as production repo | The existing Pages address is used by depot staff and the central tool launcher. |
| Use stable artwork coordinates and separate print units | Switching actual size or device width must preserve saved layouts. |
| Align stations separately from train numbers | Number pairs follow arrow geometry. Moving a station must not drag a number out of place. |
| Linked service counts as one demand entry | Both legs describe one train order. Only different trains need separate entries. |
| Classic Curve remains default | Existing projects must not change appearance when optional designs are added. |
| Cloud head plus revisions | A repeat save updates a project. Copy is explicit. |
| Export changes use a temporary snapshot | Staff can vary quantities and warranty without changing a master design. |
| Owner access depends on verified HRMS rules | Central labels alone do not grant RailStudio ownership. |
| Keep cleanup off by default | Recovery stays possible until an owner explicitly configures expiry. |

When a decision changes, record its replacement, user-approved reason, migration impact and associated commit or change label.

## Auto Hindi · 2026-12-27

Keep conversion local with railway vocabulary and phonetic fallback to avoid translation fees. Review suggested spellings before printing.
