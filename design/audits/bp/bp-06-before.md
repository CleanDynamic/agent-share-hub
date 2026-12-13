# BP-06 before

Checked against `main` at `795e136`, after BP-05.

## Assumptions

| Premise | Found |
| --- | --- |
| `whatYouNeed` finds a harness row's sessions through `shownGroups` | True. A harness row is every shown group with that `tool`; `groupKey(group)` is the same key the List's session heads carry (`data-session-key`, `chat.key`). |
| A harness row's steps come from `promptNumbersOf` | True, for its words ("steps 6, 9 and 19–22"). `group.stepNumbers` holds every top-level step of the session (Session 3 is 6, 7, 8, 9), so `ids` read those, with each step's tiles. |
| A step's tiles (`sentWith`) and an agent's own pieces (`children`) are on the `Step` | True: Step 6 holds 6.2 (the repository) in `sentWith`; Step 19 holds 19.1 in `children`. `ids` add them. |
| A tool row's steps come from `usedBy` | True, but the example's tool (Microsoft 365, node 19) is used by no step: it is Step 16 itself. Its `ids` add its own step, the nearest correct reading. |
| A file's steps come from `madeIn` and `usersOf` | True. A file made by a step: that step and the steps that use it; a file sent with a step: the step it sits in (`steps`), and the steps that use it. |
| A model row's steps: the agents that ran on it | True (`byModel`). |
| `ReaderSelectionProvider` holds `selectedId` | True; it is mounted only in `DesktopBuild`. The phone view keeps its own selection in `StepsList`. |
| A step address opens its session (`#node-<id>`) | True since BP-03, through `unfold(sessionHolding(id))` in `StepsList` and the card ring in `useStepsList`. A folded part is not opened. |
| Every tile carries `data-tile-id`, in the List and on the Map | True (`BuildList.tsx`, `MapCanvas.tsx`). Session heads are `[data-session-key] [data-testid="session-head"]`. |
| The page has one live region | True: `useAnnouncer` in `BuildView.tsx`, passed to `StepsList` as `announce`. |

## Plan

- Part 1: `NeedRow.ids` and `NeedRow.sessions` from `whatYouNeed`; `needKey(row)` -> verified by: `bp06.pick.test.tsx`, ids for a harness, a model, a tool and a file of the example build.
- Part 2: `pick` and `setPick` in `ReaderSelectionProvider`, picking one clearing the other; the provider on the phone; rows as `aria-pressed` buttons -> verified by: pressing a row, pressing again, selecting a step lights its rows, picking one clears the other, the phone picks.
- Part 3: `PickLight` in `StepsList`: one style block rings lit tiles (List and Map) and the heads of their sessions; the row's light from `detailsRecipes.ts`; the announcement; Escape -> verified by: lit tiles and sessions, nothing opens, the announcement, Escape.
- Part 4: `revealStep(id)` in `StepsList` opens the part and the session, then rings the card; the address uses it -> verified by: `#node-<id>` in a folded part and a folded session.
- Part 5: film desk-04 to desk-06, phone-03 and phone-04 at 1440, 1180, 900 and 390 in both themes into `design/audits/bp/bp-06/` -> verified by: `e2e/build-page/bp-06.spec.ts`, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
