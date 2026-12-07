# SW-02 plan

## Assumptions (checked at `5ff7410` on main, 7 December 2026)

- SW-01 has merged: `5ff7410` is the merge of PR #569 (SW-01 parts 1 to 7).
- The nesting store (inventory table 2) is `parent_id` and `position` on `nodes`, written by `nestStep` / `nestMoves` through `reorderNodes` (`src/lib/build/graph.ts`). It is the store SW-02 uses. No migration.
- Kinds the README groups and whether they nest today: a dataset, a repository and pasted code are step nodes (`isSentWithNode`), so they nest inside a prompt; a picture and any other file are File nodes, which nest too, and a file attached to a message is an attachment (`attachmentOwners`, `attachments.ts`), read as a tile of the group without moving it. A link has no node kind of its own (inventory table 3), so it is a Result, a repository or a session output link: no kind is left that cannot nest, so no migration is written.
- What cannot nest today and why (`nestRefusal`, `NEST_COPY`): nothing inside itself or what it holds; inside a Result only the file a trained model was trained on; nothing inside a File; inside an agent only prompts; inside a team only agents; at most `NEST_DEPTH_MAX` levels; a setup item is not a tile. A manual step and a check are not refused as a parent today.
- A check's test files sent with it are counted as its cases (CA-05 P7, `readStep`), so a check still takes a File inside it; it refuses every other kind. A manual step refuses every kind.
- Numbers: `readStep` numbers only top-level steps; a tile sent with a step has number `""` (CA-04 P2). An agent's instructions are n.1 and its prompts n.2 on; a team's agents n.1 on; an agent in a team has prompts one level further (3.1.2). An agent's prompt is read with `stepFor`, so a tile sent with a prompt inside an agent is not read today.
- Outputs of a step: the File nodes whose `made_by` names it (`madeFilesOf`) and the Results whose `output` use names it. Neither is a step (`isStepNode`); the List draws made files nowhere and Results at the foot.
- `readerSteps.ts` `isTop` reads a dotted number as not top-level; `mapFile.ts` reads top-level steps only; `postRefs.ts` shows `step.number || number`; `BuildList.tsx` `gripName` reads `!step.number && step.inside`. These are the readers of an empty sent-with number.
- `NEST_LIST_COPY` is in `BuildList.tsx`: "Attach to the step above", "Make it its own step", "Attached to {label}". CS-15 renamed Send with to Attach to; this prompt names it back to "Send with Step 2" / "Send separately".
- Choosing: the computer's `SelectionBar` (`removePieces.tsx`, `SELECTION_COPY`) and the phone's `phone-choose-bar` (`PhoneEditor.tsx`) both exist (table 7), so Sent together goes into both bars; no "Choose" menu row is needed.
- Undo: `onNest` is wrapped by `asStep` in `SandboxPage.tsx` (`stepOf.nest`), which records it in the build history, so every nest move can be undone.
- The place line is `FullPromptWindow`'s `full-prompt-line` (CA-15 P2, SW-01's `effectiveSettings`); `PartWindow` draws its own head.
- The session runs on branch `claude/magical-hopper-yfdz95` (the environment's branch), not `sw-02-step-groups`.

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `readStep` numbers a tile sent with a step `n.k` from k = 2 (the instruction is n.1), recursively, and reads an agent's prompts with what is sent with them; `stepGroups(tree)` / `stepGroupsOf(steps, tree)` in `src/lib/build/stepGroups.ts`: per top-level step its instruction, the tiles sent with it (nested, then attachments), its outputs (made files, then Results), each numbered; `nestRefusal` refuses a manual step as a parent and a check for anything but a file; `pieceLabel` for "Step 1.2" -> verified by: `stepGroups.test.ts` (four, outputs, lone, manual after, renumbering, old build), `graph` nest tests.
- Part 2: the List's inner tile shows its `1.2` in the badge style and "Part of Step 1"; "Sent with it" and "Output" labels when a group holds both; made files drawn as inner tiles under Output -> verified by: `BuildList` tests.
- Part 3: "Send with Step 2", "Send separately"; Sent together in both choosing bars; "Send separately" in the step's menu splits the group; each move announced and undoable -> verified by: `BuildList` / selection tests, Playwright.
- Part 4: "Sent with it" section in `FullPromptWindow` and `PartWindow`; "Part of Step 2" row in a tile's window -> verified by: window tests.
- Part 5: CONNECTIVITY.md Step row and the series' words; comment and notification labels say "Step 1.2" -> verified by: label tests.
- Part 6: phone tiles hold the group; Sent together in the phone bar -> verified by: screenshots at 390 in both themes.
- Part 7: dev page `?shot=groups&build=grouped` before and after Sent together; screenshots at 1440, 1180, 900, 390 in both themes into `design/audits/sw/sw-02/`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
