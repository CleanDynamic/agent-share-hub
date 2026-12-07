# BP-01 · The head: the title folds, the actions are pills

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-00 has merged. Read the README (Decisions 2, 6 and 7) and `design/audits/bp/inventory.md` tables 1 and 2. Look at `design/reference/build-page/features/desk-01` to `desk-03` and `phone-01`, `phone-02`, and `desktop/0-top.jpg`, `phone/0-top.jpg`. Pull main. Branch `bp-01-the-head`. Open one pull request titled `BP-01 the head`.

## Part 0: plan

The README's plan file.

## Part 1: the breadcrumb clears the title

On desktop the frame draws the breadcrumb absolutely over the top of the build page's two columns, and the title sits under it. Give both columns (`build-wide-column` and `build-side-column`) a top padding of `PANEL_PAD + CRUMB_BAND` plus the gap the other pages leave under their breadcrumb, read from `chromeSize.ts`, so the title starts under the crumb and the side column's first line lines up with the title block's first line. A test: the breadcrumb's box and the title's box do not overlap at 1440 and 1180.

## Part 2: the title folds

- The title block (title, summary line, outcome, credit, rebuild note, byline with Follow) folds like the post group. A chevron button sits after the title: 32 on desktop, 44 on a phone, ghost, `chevd` when open and `chev` when folded, with `aria-expanded`, `aria-controls` and the names "Fold the title" and "Open the title" from a `TITLE_FOLD_COPY` object.
- Folded, the title stays on one line, cut with an ellipsis, and everything under it waits. The actions stay in view, folded or open.
- One component for both views, beside `PostGroup.tsx`.

## Part 3: the post opens by default

`PostGroup` starts open at every width. A fold lasts for this visit: remove `readPostFold` and `writePostFold` and their storage key, and the tests that read them. Update CS Decision 7's note in the CS README: "the post folded" on a phone becomes "the post open".

## Part 4: the actions

- **Desktop**, one group in this order: Rebuild (the main pill), Copy, Download, Save, Share, Lineage, Compare with the original. **Phone**: Rebuild full width, then one row of equal cells for the rest, in the same order, the row's columns counted from the cells shown.
- **Save and Share** do exactly what the engagement row's Save and Share do (the save with its "Saved." toast and Add to a collection, the share sheet or the copied link). Take that logic out of `EngagementRow` into one hook, `useSaveAndShare(build, saved)`, which the row and the pills both call. Save reads "Saved" once saved. Signed out, Save goes to sign-in as the row does.
- **Lineage** shows only when the build is a rebuild (`parent_build_id`) or has at least one rebuild. `BuildActionsView.lineageTo` becomes optional and is set only then.
- **Copy** is the button's word (BP-02 changes what it copies). Rename the label everywhere it is drawn; keep the test id.
- **No Like and no Comment on the build page.** Remove `EngagementRow` from `ThreadHero` and `PhonePost`. Leave the row everywhere else exactly as it is.

## Part 5: phone

At 390: the title with its chevron in the corner, the byline, the summary, Rebuild, then Copy, Download, Save, Share in one row, then the post open. Folded, the title is one line and the post is its one-line head, as `features/phone-02-title-and-post-folded.jpg`. Nothing wraps inside a cell.

## Part 6: check

Tests: the breadcrumb does not overlap the title; the title folds and opens by keyboard; the post opens by default on a phone and on desktop, and nothing is written to storage; the pills' order with and without Lineage and Compare; Save and Share through the hook, signed in and out; no like or comment control on the build page; the engagement row unchanged on a Home card. Film the top of the page, the post folded and the title folded at the four widths in both themes into `design/audits/bp/bp-01/`, each beside its picture in `design/reference/build-page/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
