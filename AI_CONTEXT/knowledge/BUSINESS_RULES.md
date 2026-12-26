# Railway board rules

| Board | Physical size | Mode IDs |
|---|---|---|
| Normal / linked panel | 48 × 18 inches, 1219.2 × 457.2 mm | 1 / 3 |
| Normal / linked destination | 120 × 15 cm | 0 / 4 |
| Plain / linked name | 120 × 15 cm | 5 / 2 |
| Unreserved | 120 × 15 cm | 6 |
| Coach indication | 30 × 26 cm default | 7 |

The normal sequence is 0, 1, 5, 6, 7. Linked uses 4, 3, 2, 6, 7. Language-specific side slots are distinct. Use modes(), sides(), title() and key() in src/model.ts. Do not infer the side from array position. The 1220-unit artwork grid has logical heights 457.5 and 152.5. These are drawing coordinates. Screen and A4 scale proportionally. Use actual dimensions only on request.

## Direction and layout

- Keep train numbers as strings. UP and DN labels remain English. Center single-language text. Allow separate Hindi and English boards and bilingual output. A single text row should stay on one line by default.
- Align locations as one category. Align upper and lower train numbers to the arrows independently of location rows. Keep lock toggles usable.
- Normal panels retain the route heading while reversing lower station positions and corresponding arrow numbers. Linked destinations have three stations and two arrow groups. Reverse the legs and correct number order in DN.
- Linked panels and name plates contain both services. Normal name plates can use Hindi, English or bilingual text. A chip can keep its width and squeeze text, or expand with controls.
- Unreserved and coach indication are available in both modes. Coach styles include a two-face triangular sign with letter above the number and a simple code such as S-5. Check series, mixed styles and two-digit numbers.
- Photos are manually supplied per board family. Blend two or three station images lightly. Default direction follows station order. The same-order option keeps UP and DN photos identical. Check src/engine/blend.ts, bgIndex(), reversePhotos() and photoRenderKey().

See [document rules](DEMAND_EXPORT.md) for quantities. [Board examples](../references/boards/README.md) use synthetic data.

## Auto Hindi · 2026-12-27

Keep stored Hindi then English indices. Manual Hindi survives English edits. Use the inline suggestion to resume automatic updates. Linked station endpoints share metadata.
