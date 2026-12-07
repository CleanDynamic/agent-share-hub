# BP-03 · Every session one row, folded by default

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-00 has merged. Read the README (Decisions 2, 3 and 5) and `design/audits/bp/inventory.md` table 3. Look at `design/reference/build-page/desktop/1-sessions-folded.jpg`, `2-session-open.jpg`, `4-expand-all.jpg` and the same three in `phone/`. Pull main. Branch `bp-03-sessions-folded`. Open one pull request titled `BP-03 sessions folded`.

## Part 0: plan

The README's plan file.

## Part 1: folded by default

On the build page every session starts folded: `foldedKeys` in `StepsList` starts with every session's key, whatever the builder stored for the composer (CA-14's folded sessions keep their meaning in the composer). Every place that already opens a session still opens it: an address (`#session-`, `#node-` of a step inside it, CS-06 and SW Decision 12), a link from the post, the session jump, a window's Back and Next, BP-06's picking when it lands on a step.

## Part 2: one row

The reader form of `SessionHead` (the branch with `onOpenWindow`) draws one row for a folded and an open session alike, as the pictures show:

- The module ground, radius 12, at least 80 tall on desktop and 76 on a phone, padded like a phone tile.
- The harness mark at 44 on desktop and 40 on a phone (Decision 3), centred in the row's height.
- Three lines: the session's name (the button that opens the session's window, as today) with its harness after a separator; its title; one line with the model, the date, the step count and its conversation counts and anything else the head shows today, cut with an ellipsis on one line.
- Setup, the builder (`MemberLabel`), the piece menu and a chevron icon button (`aria-expanded`, rotated when open). On a phone the piece menu waits while the row is folded.
- A click on the row's empty space folds or opens it; Enter and Space on the chevron do the same.

The composer's session head is untouched. If a part of the head is drawn by the SW series that this list leaves out, keep it on the third line or after Setup and say where in the report.

## Part 3: parts on a phone

On a phone in the reader, a part's head is a plain label, not a second box: "Part 1 ·" in the label colour, the part's name, its count, the piece menu and the chevron. The part's body is padded 8 on each side so the session rows inside it line up with the post group above. Key text inside a tile starts at the tile's own padding. Match `phone/1-sessions-folded.jpg`.

## Part 4: Expand all

A button beside List and Map, in the same row: Expand all opens every part and session and every step in full (BP-04 provides the step part; until it merges, sessions only), then reads Collapse all, which folds every session and puts every step back. It is a toggle with `aria-pressed`. It leaves while the Map shows. On a phone it sits at the right edge of the pill row, lined up with the edge of the Rebuild pill; on desktop it sits before the List and Map control at its height.

## Part 5: check

Tests: every session folded on load, including a build with one session; an address to a step inside a folded session opens it; the row's three lines and its controls; the piece menu hidden only on a folded phone row; a click on the row's space toggles it and a click on its name opens the window; part heads on a phone; Expand all and Collapse all. Film states 1, 2 and 4 at the four widths in both themes into `design/audits/bp/bp-03/`, each beside its picture. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
