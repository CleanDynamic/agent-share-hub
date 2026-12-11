# BP-06 · Picking: What you need and the steps light each other

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-03 and BP-05 have merged. Read the README (Decisions 11 and 12). Look at `design/reference/build-page/features/desk-04` to `desk-06`, `phone-03` and `phone-04`. Pull main. Branch `bp-06-picking`. Open one pull request titled `BP-06 picking`.

## Part 0: plan

The README's plan file, and one assumption to check: how `whatYouNeed` finds a harness row's sessions and a file's steps after SW-02 to SW-05 (`shownGroups`, `promptNumbersOf`, `usedBy`, `usersOf`, `madeIn`).

## Part 1: what each row uses

`NeedRow` gains `ids` (every step that uses the row: for a harness every step of its sessions, for a model its steps, for a tool the steps that use it, for a file the step that makes it and the steps that use it, for a grouped step the group's tiles too) and, for a harness, `sessions` (its sessions' keys). Both come from what `whatYouNeed` already reads. Tests for each kind with the fixture: Claude Code's ids are the steps of Sessions 3 and 8 and nothing in Session 2.

## Part 2: one selection, both ways

- `ReaderSelectionProvider` holds the picked step (`selectedId`, as today) and the picked row (`pick`, the row's kind and title, `needKey(row)`). Picking one clears the other.
- Mount the provider in the phone view too, so the phone picks. On a phone a tap on a step still opens its window (CS Decision 7); the step stays picked behind it.
- **A row**: in What you need each harness, model, tool and file row with `ids` is a button with `aria-pressed`. Pressing it picks it; pressing it again lets go.
- **A step**: selecting a step (a click at 1024 and up) lights every row whose `ids` hold it.

## Part 3: the light

- A picked or lit row: `t.brandAccent` at 14% as its ground and an inset hairline of it at 60%, radius 12, the row padded so the light does not touch its icon. Measures in `detailsRecipes.ts`.
- Lit steps: a 2px `t.brandAccent` ring on each step's tile in the List and on the Map, and an inset 2px ring on the head of each session that holds one (a harness's `sessions`, otherwise the sessions holding a lit step), so a folded session shows it. One place draws the light from the picked row; no tile is changed to know about picking.
- Lighting opens nothing. A folded session shows the light on its head; it stays folded, so the page never jumps when something is picked.
- Announce what lit through the page's live region: "Claude Code: 9 steps in 2 sessions".
- Escape lets go of the pick.

## Part 4: opening a hidden step

A session opens only when a step is picked while it is hidden: the step's address is opened (`#node-<id>`, SW Decision 12), or the step is picked on the Map (BP-07). Add one function in `StepsList` for it, `revealStep(id)`, and use it for the address; BP-07 reuses it.

- It opens the step's part if that is folded, then the step's session, through the same state a click on the session row changes (`foldedKeys`, `foldedParts`), so it behaves the same and lasts for this visit only.
- It then scrolls the step into view and lights it (BP-03's look for the card until it is drawn, then `go`).
- Picking a row in What you need never calls it.

## Part 5: check

Tests: a row's `ids` for each kind; `#node-<id>` of a step in a folded part and a folded session opens both and rings the step; picking a row opens nothing; pressing a row lights its steps and sessions; pressing again lets go; selecting a step lights its rows; picking one clears the other; Escape; the announcement; the phone picks. Film desk-04 to desk-06 and phone-03 and phone-04's states at the four widths in both themes into `design/audits/bp/bp-06/`, each beside its picture. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
