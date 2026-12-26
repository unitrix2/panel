# Recovery guide

| Symptom | First checks | Preserve |
|---|---|---|
| Old interface after push | Compare branch SHA, Pages deployment and HTML asset name. Check a fresh tab. | Local unsaved edits and current configuration |
| API unavailable | Production hostname, same-origin POST, RAIL_API, Worker status and Turso connectivity | Private environment values |
| SSO verification error | Launch afresh from CNB Tools, inspect safe failure category, configured origin, policy and CNB binding | Identity, session, expiry and replay checks |
| Save conflict | Stop edits, retain the local draft, compare cloud revision. Offer a separate editable copy before reloading. | Both versions |
| Missing project | Check active account, depot, filters, Device and Recycle bin. Use Restore if permitted. | Original head and history |
| Wrong print result | Compare board preview, print preview, format, actual-size toggle, font and language variant | Baseline project |

For a confirmed bad release identify the last good frontend and Worker versions independently. Restore compatible versions only with authority. Align source using a reviewed revert. A source rollback cannot reverse database writes. Restore data only from an approved backup after checking affected records and testing in isolation. Never replace the live editor with the historical ZIP as a routine rollback.
