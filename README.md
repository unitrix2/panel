# Rail Studio

[Open the designer](https://panelboard.pages.dev/)

Choose Normal for one route or Link for connected routes. Destination, panel and name plate use the selected train details. Coach and unreserved boards are shared. Unreserved is opt-in. Coach dimensions default to 300 × 260 mm for the complete flat artwork. Confirm the measurements before printing.

## Development

Use Node 22, then run `npm ci`, `npm run dev` and `npm run build`. Cloudflare Pages builds dist from main. GitHub Actions runs validation. See [CLOUD.md](CLOUD.md) for the API deployment and [the original source archive](backup/original-panel-a359ba48.zip) for the previous generator.

- src/Workspace.tsx connects navigation, the editor and mobile controls.
- src/features contains train forms, coach plates, the board catalogue and batch export.
- src/model.ts defines project data, defaults, dimensions and import validation.
- src/engine/layout.ts assigns logical roles and positions in millimetres.
- src/engine/edit.ts propagates changes within logical groups.
- src/engine/blend.ts crossfades user-supplied images locally.
- src/Board.tsx renders the SVG preview and handles dragging.
- src/Inspector.tsx and src/Photos.tsx edit individual elements.
- src/store.ts persists the local draft and handles undo and redo.
- src/engine/export.ts produces PNG and SVG files.

## Data and output

Guest projects and drafts stay in the browser. Signed-in project saves and combined PDF exports create depot records, including photos, in Turso. On a shared device others using that profile may see them. Download a project JSON before clearing site data. The JSON includes images. Imported trial files transfer train details only.

Use Train → Language to select bilingual, single-language or separate editions. Custom allows mixed direction and language combinations. UP and DN stay in English. The preview uses the same SVG layout as downloads. Grouped output fits destination, names and unreserved onto one sheet, panels onto another and all coaches onto a third. Empty groups are skipped. Quantity captions are configurable and omitted on actual-size artwork.
The export centre supports A4, A3 and custom proofs and actual-size raster PDFs, plus SVG and PNG downloads. Multiple separate files are bundled as ZIP. The folded view is a preview only. Export centre SVG uses nominal physical dimensions and references installed fonts. Check a proof before printing.

Actual size uses 48 × 18 inches for panels, 120 × 15 cm for destination, name and unreserved strips, and 30 × 26 cm for the default flat coach plate. A4 sheets and the workspace scale proportionally. For printing use Actual size PDF at 100%. Quick SVG and PNG are pixel-based artwork.
