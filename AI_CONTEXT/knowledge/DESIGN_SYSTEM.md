# Editor and visual conventions

Use the existing theme variables, Lucide icons, in-app dialogs, Select, Colour and range controls. Inspect src/studio.css, workspace.css, finish.css and feature CSS together. The desktop inspector floats near the lower right. Keep drag, minimize, restore, outside-click dismissal, keyboard access and small-screen reachability. Maintain the thin developer credit strip. Do not compensate for browser-specific window frames with negative margins.

## Panel designs

The gallery is defined in src/features/PanelFooter.tsx. See [generated list](../generated/PROJECT_MAP.md). Diamond V is symmetric, with an ink base, narrow accent and lighter central diamond. Aerodynamic Sweep uses mirrored tricolour elements. Preserve the existing upper artwork. Classic Curve remains the fallback.

1. Add a stable design ID and SVG pattern. Check both normal and shorter linked bases. Avoid stretching the upper text.
2. Define ranges and defaults in footerOptions.ts. Keep old depth, thickness, footerGap and footerScale behavior. Use the per-design options and colour maps.
3. Wire special toggles in FooterTools.tsx, gallery preview in FooterGallery.tsx and preset handling in footerPresets.ts. Keep Shape, Details and Colours compact. Maintain per-control, tab and design reset.
4. Exercise the symmetry lock, separate UP/DN application, live preview, overlap warning and explicit Auto Fit. Verify actual exported artwork alongside editor SVG.
5. Personal presets belong to the signed-in account or the guest device. A Super Admin can select a copy as the new-train default. Existing saved projects retain their own styles.

See [UI checks](../references/ui/README.md).

## Auto Hindi · 2026-12-27

HindiPair shows English first in TrainForm and Inspector. Keep suggestions inline and both fields directly editable.
