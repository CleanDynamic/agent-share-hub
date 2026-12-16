# WD-10 after: hide optional details

Pictures: `design/audits/wd/wd-10/` (prompt, dataset, tool review and session review windows; 1440 and 390; Dusk and Exhibition), to be read beside `design/reference/step-windows/hide-optional/stills/`.

## Checks
- Needed sections and filled sections never carry Hide (tool review: "Which app?" has none; session review: filled rows sit above the button with no Hide).
- Order: needed and settled-filled above the button, empty optional below. Pure rule in `src/lib/build/optionalSections.ts`.
- Count on the button ("Hide n optional") and on the row ("Hidden · n") follow what is drawn; Show all and per-name buttons bring sections back.
- Hidden set lasts for the visit, per tile (Decision 17).
- Motion: one `Collapse` wrapper using the Web Animations API; skipped under reduced motion.

## Differences
See the PR description.
