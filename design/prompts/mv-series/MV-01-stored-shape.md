# MV-01 · The stored shape and the placement rules

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-00 has merged. Read the README (decisions 1 and 2), `design/audits/map-visualiser/inventory.md`, and the placement code in `source/MomentMap.tsx.txt` (the `placed` memo: floors, `floorOf`, dense ranking, `momentOver`, `moveTile`, and `MOMENT_MAP_COPY.notEarlier`). Pull main. Branch `mv-01-stored-shape`. Open one pull request titled `MV-01 map moments`.

What the Map stores, and the rules that keep it true, as pure functions with tests. Nothing is drawn yet.

## Part 0: plan

The README's audit file and plan.

## Part 1: the shape

In `src/lib/build/mapMoments.ts` (new), types and readers for the keys the Map keeps in `making`:

| Key | Shape | Means |
| --- | --- | --- |
| `map_moments` | `{ [nodeId]: number }` | The row each step sits on. Steps on one row happened at the same time |
| `map_with` | `{ [nodeId]: hostNodeId }` | A step drawn as "Sent with" on another's tile, not as its own tile |
| `map_canvas` | a `CANVAS_BACKGROUNDS` key or `#RRGGBB` | The Map's background |
| `map_boxes` | `{ [sessionKey]: { description?, picture?, layout?: "picture" \| "picture-left" \| "plain", align?: "left" \| "centre" \| "right" \| "full", fill?: MapFill, pictureSize?: "s" \| "m" \| "l" } }` | Each box's dress. `picture` draws the picture on the right, `picture-left` on the left (README decision 10) |

Readers never throw: a missing or malformed key reads as empty, a bad hex as the default background (use `normaliseHex` from `src/lib/theme/partColour.ts`), an unknown fill as `DEFAULT_FILL`. Writers return a new `making` and never touch other keys.

## Part 2: placement

`placeSteps(steps, making)`, from the source's `placed` memo, returning each step with its `moment` and, for each step, its floor: `{ at, why: "session" | "input" | "box", step, name, stepNumber }`.

- A step with no stored moment takes the row after the step before it in its session.
- Floors: a step is never above the step before it in its session (`session`), never above a step whose output it takes in (`input`), never above the first row of its session's box (`box`). A stored moment under its floor is raised to the floor.
- Moments are dense-ranked so rows are 1, 2, 3 with no gaps.
- `moveStep(placed, id, dir)` moves a step a row earlier or later. Where its session shares a row with another session's step, it moves half a row first (onto its own row), then a full row. It returns either the new moments or a refusal with its reason and the copy from `MOMENT_MAP_COPY.notEarlier`. A move that would change no tile's row is refused too (README decision 12): "Already the first step", "Already the last step".

## Part 3: tests

Vitest, with the four fixtures from MV-00:

1. Placement of each fixture matches the rows in the reference pictures `01` and `02` (write the expected moments out by hand from the fixtures' `map_moments`).
2. Each floor kind refuses Earlier with its exact sentence.
3. Later then Earlier returns the same moments.
4. A malformed `making` (missing keys, strings where numbers belong, a session with no steps) places every step without throwing.
5. Writers leave every other key of `making` as it was.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`.
