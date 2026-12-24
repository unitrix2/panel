# Mobile workspace

Serve the complete directory over HTTPS or localhost. The entry point is `index.html`. Keep `studio.css`, `studio.js`, `editor.js`, `projects.js`, the manifest, worker, icons and existing assets next to it. The numbered HTML snapshots remain independent.

## Using the editor

- The menu opens all four work areas. The status button opens Projects & settings. Save creates a browser-local version. Backup JSON produces a portable file.
- In Destination Board, open a specific preview with Open board editor. The Edit shortcut opens a visible board. Select a field from the list or tap its text. Drag a field to move it. Pinch to zoom, pan with two fingers and double tap to fit. Zoom percentages are relative to the fitted preview.
- Undo and Redo apply to the current board during the current editing session. Done keeps edits. Grid snapping applies to dragging. The arrow buttons move by 0.1 percentage points.
- Print quality preserves the original default rendering scale. Standard and High use less memory. Zoom and device size do not control PDF dimensions.
- The dictionary accepts station names or codes and a Hindi spelling. Tap an existing entry to forget it.

## Storage and offline use

Browser storage belongs to the origin and browser profile. People using the same profile can see its saved versions. Named versions and up to eight recent automatic drafts survive New Session. Delete them from Projects & settings when needed. Browser storage can be cleared or evicted. Keep JSON backups. PDF passwords and personal dictionary entries are excluded from project JSON.

The service worker caches the editor shell. Login, policy responses and translation requests are outside the shell cache. Continue editing an open session offline. Signing in, new fonts and online translation may require connectivity. PDF generation requires its libraries to have loaded. Install support depends on the browser.

For each new static release, change the cache version in `panel-worker.js` together with the updated assets. Existing tabs can finish their work before the new worker activates. Close all tabs for this site and reopen to switch versions.

## Release checks

- At 320, 360, 390, 430, 600, 768, 844, 900, 1024 and 1366 CSS pixels, check navigation, station inputs, coach controls, sticker controls and the estimate with editable rows.
- Check portrait and landscape. Edit bilingual, normal and panel boards. Verify touch drag, zoom, undo, reset, grid and locked groups. Check desktop mouse drag and sidebar collapse.
- Add two trains, an estimate and a sticker. Save, reload, export JSON, restore and check train count and order types. Confirm invalid data is rejected.
- Compare the four calculator shapes across measurement units and both billing bases against the previous release. Check merged PDF page placement, demand letter, coach and sticker output, Excel, CSV and cancellation.
- Before production rollout, check real Android Chrome and iOS Safari with the deployed SSO and print a sample at the required size.
