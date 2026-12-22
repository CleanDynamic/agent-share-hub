# TR-03 plan

Checked on `claude/practical-dirac-a53uuw`, on top of TR-02.

## Assumptions

- After TR-02 a made piece is in its step's `made`, so whatever walks `withSentWith` reaches it. What did not was each place that joined outputs from files.
- An address is a node id (`#node-<id>`), so a piece that moved inside a step keeps the address it had.

## Plan

- Part 1: the made tile draws the reader's seven-item menu, its own comment count and its Open link -> verified by: `tr03.test.tsx`, `BuildList.nest.test.tsx`.
- Part 2: an address opens the session and step around a piece and selects it; Find reads what a command printed -> verified by: `tr03.test.tsx`, the walk.
- Part 3: one function, `placeNameOf`, says where a piece is: "4.2 · Code · Step 4" -> verified by: `tr03.test.tsx`, `stepNumbers.test.ts`, `sw03aAttach.test.ts`.
- Part 4: the walk's TR-03 step -> verified by: `npx playwright test e2e/tile-rule`.

## Done

- 5.4 opened cold by its address is selected, with its own comment count, and Step 5 does not say that count again.
- A word only a command printed is found by Find in build in the composer.
- Comments, posts, Library and Activity name a piece "4.2 · Code · Step 4" and open its window. A comment's copy of a session keeps what its steps made inside them.
- A Library item saved when the code was a numbered card opens the same piece.
- Three faults from TR-02 that the full test suite found, fixed here: a made picture was read as something sent (an extra classification), a Map message had an empty name, and a code window said its step twice.

## Differences

| Difference | Where it goes |
| --- | --- |
| Find in build exists only in the composer, so that is where command output is searched. The build page has no search to extend. | For Miles |
| In the composer a made piece's menu is Edit, Open step and Remove, as the composer's menus are. The seven items are the reader's. | TR-10 |
| Under 1024 wide an address opens the piece's own window, as it does for a step. | here |

## For Miles

- Should the build page have Find in build too?
