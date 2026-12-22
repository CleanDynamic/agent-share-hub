# RT-08 before

Read against RT-07 on the session branch `claude/blissful-ramanujan-coubo9` (not `rt-08-drawing`: this session may push only there).

## Where each thing was drawn

| What | Where |
| --- | --- |
| A step tile's title, composer and build page (one component, `BuildList`) | a prompt: `src/pages/site/compose/BuildList.tsx:1850` (inside `StepCard`); every other kind: `TileTitle`, `BuildList.tsx:1584`; both are handed to `TileHeader`, `BuildList.tsx:1495` |
| A tile inside a step | `SentWithTile`, `BuildList.tsx:930`; a subagent read "Agent · <title>" there |
| The session head's harness name | `src/pages/site/compose/SessionHead.tsx:288` (`app`), `:311` (`named`, the build page) |
| Its detail line | `SessionLines`, `BuildList.tsx:1249`, words from `sessionFactsLine`, `src/lib/build/sessionFacts.ts:294` |
| The details panel's `model` section | `src/lib/build/tileSections.ts:263`, sixth of the prompt's sections, for typed prompts only |
| The details panel's head line | `headOf`, `tileSections.ts:665`, words from `promptView`, `src/pages/site/compose/detailsView.ts:147` |
| What you need | rows `src/lib/build/readerSteps.ts:966`; drawn `src/pages/site/build/BuildSteps.tsx:1197` and `PhoneBuild.tsx:306` |
| The logo-or-MCP choice | `src/pages/site/build/needIcon.tsx:84` |

## Assumptions

- `StepTile` in the List is `TileHeader`, so one place draws the line for the composer, the build page and the phone. The map's tile keeps its counts only (CONNECTIVITY.md 4b), as its session box and settings rows already name the model.
- An agent's tile already lists its tools and model, so it draws the line only when its own route was saved.
- "The model is the session's" is read through `effectiveSettings`, so a session that changed its model part way is still its session's.
- The build format's prompt fields are tested to stand in the sections' order. The Route section therefore keeps its place and its key (`model`) in that list and is moved first when Details reads it.
- "The detail line names every model used" covers a step's own model too, not only the session's changes and the subagents'.

## Plan

- Part 1: `routeView.ts`, `RouteLine.tsx` -> verified by: `routeView.test.ts`, `RouteLine.test.tsx`.
- Part 2: `ConnectionMark` takes a connection; `needIcon` -> verified by: `RouteLine.test.tsx`, `bp05.need.test.tsx`.
- Part 3: session head tools; `switches` and `stepModels` on a session -> verified by: `stepModels.test.ts`, `RouteLine.test.tsx`.
- Part 4: the `route` section value -> verified by: `routeView.test.ts`, `DetailsPanel.test.tsx`.
- Part 5: the subagent's card -> verified by: `RouteLine.test.tsx`.
- Part 6: need rows -> verified by: `connection.test.tsx`.
- Checks: `e2e/routes/drawing.spec.ts`, pictures 06, 09, 10.
