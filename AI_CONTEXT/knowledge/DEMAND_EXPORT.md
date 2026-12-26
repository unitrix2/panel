# Demand, estimates and output

## Demand letter

Read src/features/demand/orders.ts, OrderSwitch.tsx, Demand.tsx and letter.tsx together. The selected design quantities drive the letter. Default New. A design can be partly or wholly Warranty. A split can never exceed total quantity.

- Count panels separately. Aggregate destination, name plate and unreserved quantities under destination. Preserve coach classification. One linked service counts as one train with both train number pairs joined by &. Additional independent trains get their own entries.
- Use one consistent subject for new, warranty, mixed and linked demands. Show the distinction in the quantity columns. Use DD-MM-YYYY for document dates.
- Keep formal wording concise. Avoid unnecessary salutations, “please” and letter closings. Justify body prose where useful. Preserve configured office details, logo scale, sample enclosure line, 20 mm signature spacing and optional owner-controlled signature above the designation.
- Maintain one-page letter validation. Report overflow and missing firm/depot data. Never silently omit a train or crop text.

## Export

Use catalog(), choice(), trains(), selected() and split() for inventory. ExportCenter makes a temporary copy. A permitted user may change inclusion, quantity and warranty for export while leaving saved artwork intact. Switching the active train must keep its identity.

A4 sheets group destination/name/unreserved, panels, and coaches. Keep the coach grid centered as items increase, respect rows and columns and show quantities like “Qty - 10 Nos”. Preview and downloaded sheets should agree. Keep original-size mode separate.

src/engine/filename.ts builds route, train pairs and DDMMYYYY HHMMSS, plus optional board/copy suffixes. Custom names are sanitized. Only filenames use this compact timestamp convention.

Cloud PDF protection uses src/cloud/pdf.ts and server/pdf.ts. Allow printing and restrict editing and copying in supporting readers. The 20 MB cloud PDF check matters for large batches. Respect separate permissions for other formats. Record linked exports only after successful generation.

## Calculator

Keep the real-time area/price workflow compatible with the previous calculator. Start with src/features/calculator/Calculator.tsx, adapter.js, quantity.js and reports.js. Check units, quantity changes, contract rates and estimate output. Avoid incidental changes to calculation formulas.
