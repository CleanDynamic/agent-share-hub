# WD-10: The other windows, words and cleanup

Read `design/prompts/wd-series/README.md` first, then `design/reference/step-windows/canvas/Log.dc.html` and `source/findings.json`.

Pull request title: **WD-10 step windows swept against the audit**. Branch `wd-10-sweep-and-cleanup`.

## Part 0

Plan file `design/audits/wd/wd-10-before.md`: re-run every check in `AUDIT.md`'s checklist on all 40 windows plus the three WD-00 added, at 1440 and 1180 in Dusk, as the audit did. List what is still open per window, with the finding ids from `findings.json` and the baseline ids B-01 to B-28 from `AUDIT.md`.

## Part 1: the windows WD-05 to WD-09 didn't redraw

For agent, check, code, decision, manual step, repository, result, retrieval, session, system prompt, team and tool, in both builder and reader modes and every progression's first question and review: fix every open finding Part 0 lists, inside the shell, type, fields, growing boxes and Inputs and Outputs WD-01 to WD-04 set. No new section, field or question. Where a fix needs one, list it under `Questions` instead.

## Part 2: words

- "Worked out from the file" becomes "Read from the file" everywhere (`WORKED_OUT_COPY`).
- Every label left from Part 0 of WD-04 (Output of, Uses, Used by, Makes, Attached, Goes into) is gone from every `*_COPY`.
- Add this series' words to CONNECTIVITY.md's tables (README "Vocabulary added by this series") in this pull request.
- No em dashes, sentence case, British spelling, in every string this series touched.

## Part 3: dead code

Remove what the series left unused: `MODAL_PAD`, `SUBTITLE` and the subtitle props if nothing reads them, `areaStyle`'s resize, `r-field` and `r-area` (repoint their remaining consumers at `r-control` first, as WD-02 listed), `usedByOf` and the other readers WD-04 replaced, `DATASET_DIALOG_COPY` entries no window shows. List each under `Dead code seen` with what it was.

## Part 4: end-to-end tests and the audit table

- Playwright, in `e2e/step-windows/`: open every window in the WD fixture at 1440 and 390; check the header's three lines, one footer action, no Cancel, no element but the body scrolling with the long prompt, Inputs and Outputs equal to the tile's tabs, the dataset adding flow with each source kind, a private sample never in the page.
- Write `design/audits/wd/wd-10-after.md`: the audit's checklist for every window, holds, partly or open, beside its 11 December state (`canvas/Main.dc.html` counts: 10 critical, 150 major, 164 minor). Film every window into `design/audits/wd/wd-10/` beside `today/`.

`npm test`, lint, tsc, and the new Playwright walk.
