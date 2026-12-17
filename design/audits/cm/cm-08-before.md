# CM-08 before: Compare replaces Line up steps

Written against `claude/gifted-sagan-3u378d` at main `556aa1f` (CM-06 and CM-07 merged, `#641`).

## Assumptions

### Line up steps today

- `src/pages/site/openbuilds/LineUpSteps.tsx`: `LineUpToggle` (a "Line up steps" checkbox) and `LineUpTable`: a real table, a row per
  build (the post's first), a column per step number, then one per tile inside it (SW-03 P4), and SW-05a's setup and built columns. A
  changed cell is outlined in `--selected-edge`; a still-open step is a `DashedSlot`. Under it one sentence ("2 of 2 finished builds
  changed Step 4."). It matches builds **by step number**.
- Its model is in `postModel.ts`: `rebuildsInReplies`, `lineUpOffered` (two or more rebuilds), `lineUpOf`, `comparedOf`, `placeTiles`,
  `LINE_UP_COPY` and the `LineUp`, `LineRow`, `LineCell`, `LineColumn` types; `buildReplies` is used only by `rebuildsInReplies`
  (CM-07's report). The address keeps it as `?lineup=1` (`PostAddress.lineUp`).
- `readPostExtras` (`src/lib/openbuilds/postPage.ts`) reads the top-level steps of every build in the thread (`LineStepRow`,
  `extras.steps`) only for Line up steps.
- **Where it mounts:** `PostPage.tsx` draws the toggle in Shared work's row (`PostView`'s `sharedRow`) and the table at the top of
  `SharedWork` (`lineUp`), only 760 wide and up and only with two rebuilds of the post's build.
- **Tests:** `LineUpSteps.test.tsx`, `sw03bLineUpWidth.test.tsx`, the Line up cases in `postModel.test.ts`, the `?lineup=1` cases in
  `PostPage.test.tsx`. The dev page `ConnectedGrouped.tsx` draws a `LineUpTable` from `lineUpOfFixture` (`src/dev/fixtures/lineUpFixture.ts`).
  `lookRules.test.ts` lists the two files.

### How a suggestion stores its target (CS-07, CS-10)

- A reply's suggestion is a `post_attachments` row of kind `step` with `build_id` and `node_id` naming the step it edits, and a
  `snapshot` that says `"suggestion": true`, holds the edit (`title`, `payload.text`, `payload.model`, `payload.tool`), and keeps the
  step as it was in `was` (with the group's tiles in `was.children` when the edit adds or takes out tiles, SW-03a). `source_ref` is not
  used by replies: the target is the attachment's `build_id` and `node_id`. `used_at`, `used_by` say it was used.
- The page already has the live target: `readCardWork` reads every attached step by id (`named.steps`) with its payload into
  `work.nodes`; a removed step is simply not there. The build's facts (`work.builds`) give `published_at`, the builder and the status.
- CS-08's Use this: `/compose/<build>?use=reply:<post>:<position>` (`replyUseId`); `versionsOf` (`src/lib/build/useThis.ts`) says two
  versions when the step is unchanged and three when it changed since (`changedSince`). Only the builder can use it.
- CM-06 left `PieceState.compare` and `SharedWork`'s `onCompare` optional, so "Compare with the original" and "Compare" show once the
  page gives them a window. Both call `(postId, position)`.

### `rebuild.ts`

- `matchNodes(sourceTree, draftTree)` pairs two trees by title, then by place in a run of one kind; `changeSet(source, draft)` lists
  the fields changed per pair. Compare **does not** use either: matching by position is what this prompt removes. The original is
  the attachment's own target (its `node_id`), read from the stored reference and snapshot.

## Plan

- Part 1: `CompareWindow.tsx` in the WD recipe (`ModalShell`, `SegmentedField`, `Block`, `FactList`/`FactRow`, `WindowFooter`): the
  eyebrow "Step n · <kind>", the step's title, "Suggested edit in reply to <name>"; Changes, Original, Suggested (Changes first);
  Changes is a well of removed lines (`--label`, struck through) and added lines (`--text` on `--evidence-fill`) for each field that
  changed; "Compared against" with Original, Suggested and Changed; the footer "Original unchanged until <name> uses it" and, for the
  builder only, "Use this in a draft" (CS-08's address). Opened by `?compare=<post>:<position>` from both ways in ->
  verified by: `CompareWindow.test.tsx`.
- Part 2: `compareModel.ts`, pure: `compareOf(thread, work, postId, position)` finds the reply's attachment, reads the original from
  the stored snapshot (`was`) and the live target by its `node_id`, never by number; `changed` gives Original as it was, Suggested,
  Original now; `gone` shows the snapshot with "This step has since been removed" -> verified by: `compareModel.test.ts`.
- Part 3: delete `LineUpSteps.tsx`, its two tests, its mount, its model in `postModel.ts`, the `steps` read in `readPostExtras`, the
  dev page's Line up place and `lineUpOfFixture`; `?lineup=1` is ignored -> verified by: `postModel.test.ts`, `PostPage.test.tsx`, tsc.
- Checks: unit tests, lint, typecheck; a walk `e2e/community/compare.spec.ts` beside `07-proposed-compare.jpg` at 1440 and 390.
