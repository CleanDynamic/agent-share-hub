# CS-16 · Cleanup, audits and end-to-end tests

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** Last. After CS-15 has merged. Read every report in this series' pull requests (`Dead code seen`, `Questions`). Pull main. Branch `cs-16-cleanup`. Open one pull request titled `CS-16 cleanup`.

## Part 0: plan

The README's audit file and plan, with every `Dead code seen` entry from CS-00 to CS-15.

## Part 1: dead code

Remove what the series left unused: the build page's old step list and its pieces, the old `on part n` comment label, menus `PieceMenu` replaced, tile markup that `StepStripTiles` or others no longer need. Only what nothing imports; list the rest.

## Part 2: audits

- Every place in inventory table 1 now draws the composer's tile with the notepad layer: check each, with a screenshot.
- Every link to a piece uses `pieceAddress`.
- Contrast: `t.text` and `t.text2` on `t.notepad`, and the tile on the page, in both themes.
- Keyboard: every window, menu and fold reachable and closable; focus returns.
- Words: the CS-15 test passes; search the bundle.

## Part 3: end-to-end

Playwright, against the dev fixture and a seeded build:

1. Open a build: the post group, fold it; the List with parts and sessions; open Step 4 and read every detail; open a titled box in the notepad.
2. From a step's menu, Suggest an edit; post it; as the builder, Use this; see the credit in the step's window and the count on the tile.
3. Quote a step in a comment; edit the step; see "Changed since".
4. Rebuild from a session; post with a note; see it on Home and in the source's rebuilds.
5. Attach a step to an OpenBuilds post; reply with a session; mark Answered.
6. A draft with a token can't be posted.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, the Playwright suite.
