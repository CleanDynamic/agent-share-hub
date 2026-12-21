# CN-03 before: what a step knows

The session's branch is `claude/optimistic-carson-mpjsd1` (the prompt's name would be `cn-03-steps`), from `main` at `7d7ce5e`, which has CN-00, CN-01 and CN-02.

## What is there today

### The step tile's rows

A prompt step is drawn by `StepCard` in `src/pages/site/compose/BuildList.tsx` (the one tile, CS-01), on the composer, the build page's List (read only, CS-02) and the map (`variant: "map"`). Under the key text, in this order: the Response line (`ReplyBlock`, "Response <words>", with the output's colour and "Used in …" when a later step takes it in, LC-03), the output shape chip, the cost lines, `MadeLine`, `MentionedLine`, the attached items, then `TileFoot`, then `ShowAll` (Show all / Show less, BP-04).

- **The count row** is `TileFoot`'s `TileFooter` (`src/components/build/tileBodies.tsx`): one mono line (`FOOT_FACTS`, 11.5 `--label`), at most three facts joined with " · ", and at most one link on its right. The step's own facts take the first two places and its conversation the last (`withCounts`). The conversation is `usePieceCountsLine("node", groupCountIds(step))`: "3 comments · 1 suggestion" from `PieceCountsProvider` (the page's `listPartCommentCounts`, CS-07), nothing at zero and nothing where no page gives counts. A step that took a suggestion adds "Used" to that, or alone says "1 suggestion used" (`usedFooter`, CS-08). On the map `useMapGroupCounts` puts "2 attached · 1 output" before it. Every fact is a plain string: nothing on the row is a link today.
- **The Response line** is `ReplyBlock` (`BuildList.tsx`): "Response" in `--label`, the words in `--text2`, two lines.
- **The tags** are `EdgeTabs` (`src/pages/site/build/MomentMap.tsx`'s recipe, `edge="bottom"` on the List): the step's output named on the tile's foot edge ("Build the homepage"), in the output's colour (LC-03), and the inputs on the next step's top edge.

### `FullPromptWindow`'s sections

`src/components/build/FullPromptWindow.tsx`, `RefinedBody`, reader mode, in order: the header (eyebrow `Step 4 · Prompt`, the title, the place line `Session 4 · Claude Code · 6 Oct 2026 · 1 of 6`), Inputs ("Paste before you send it"), Prompt (words, Copy, the text box), Response (`ReplyField`, a `Block` with a `BlockHead` heading, "Used in" chips beside it, Expand, the words 15/22 `--text`), Part of (a nested tile), Outputs, Facts (`PromptFacts`: Model, Harness and Date rows, the ones the place line says left out, LC-05), the reader sections (Model settings, What Claude Code added, Variables), Output shape and changes, the conversation (`StepConversation`: credit, comments, Comment), then the footer (comment count, Suggest an edit or Edit). `PROMPT_SECTIONS` lists them for the maker's Hide optional.

### The step menu (CS-05)

`PieceMenu` (`src/components/build/PieceMenu.tsx`) with the order from `pieceMenuModel.ts`: Copy, Copy link, Comment on this step, Suggest an edit (Edit for the builder), Ask for help with this piece (the builder, CM-04), Add to a draft, Save, Watch (build only, CN-02), Edits (build only, off), Rebuild from here; then after a separator Show replies on this step (in a post), Open Step n (a tile inside a step), Hide and Report (in a post). Each item shows only when the page gives its action (`PieceActionsProvider`); the build page gives them in `BuildPage.tsx` (`pieceActions`). Watch is a sub-menu of `Everything · Suggestions only · Only when mentioned · Mute`, a radio group, read and written through CN-00's `watchStore` by `useBuildWatch`, at the build's address only.

### `matchNodes`

`src/lib/build/rebuild.ts`. Pairs a source tree with a rebuild's: tier zero the builder's own decisions (`rebuildPairsOf(making)`, CS-09b), tier one carried identity (`source_ref`, unique on both sides), tier two structure (same parent, same type, by title, then by place). `changeSet(source, rebuild)` runs it and gives `changed` (pairs whose fields differ, each with `node_id`, `source_node_id` and the fields) in the rebuild's reading order, and each node's number (`places`). CN-02's `sourceChangesOf` reads it from the rebuild's side. Nothing gathers one step across all the rebuilds of its build.

## F0 for each addition

| Addition | F0 choice | Host |
| --- | --- | --- |
| H8, H15, H26 the count row | 2, the count row | `TileFooter`'s facts span, in `TileFoot`: the parts are the same mono line; the three new parts are links (rebuilds opens in place, so it is a button drawn as the row's link) |
| H26 opened | 4, CS-08's three-way component | `PieceView` columns as `UseThisPanel` lays them out (the versions row), read only: no line, no buttons, under the tile's footer |
| H26 in the window | 5, asked for by the prompt | a `Block` with a `BlockHead` heading, cloned from `ReplyField`'s read-only Response |
| H11, H29 menu items | 3, the step menu | `PieceMenu`: Discuss in a space after Suggest an edit; Watch (CN-02's sub-menu) on a step, before Rebuild from here |
| H16 harness and model | 1, words already there | `SessionHead`'s reader row (the harness after "Session n ·", the model in the facts line) and `PromptFacts` (Model and Harness rows) |

## Assumptions

- **"New comments" needs CN-00's `thread_reads`.** Until that migration is applied there is no read point, and every comment would read as new. So "new comments" is said only once `thread_reads` answers (`threadReadsLive()`); before that the row keeps today's "3 comments". With it applied, a reader who never opened a step's thread has every comment there not theirs as new (CN-00's `unseenCount`). Signed out: never.
- **"Merged with today's counts".** One row: today's "3 comments · 1 suggestion" (and "Used"), with "3 comments" becoming "2 new comments" when some are unseen, so the comments are counted once (F6), then "2 posts · 3 rebuilds". New comments opens `#comment-<first unseen>` and moves the step's read point (opening the thread, Decision 8).
- **"Posts"** are the distinct posts (`/openbuilds/topics/<root>`) at the far end of the step's own `discussed_in` and `answers` links (`useRelations`). Until CN-00's view is applied they come from what the page already reads (`listTopicsAbout`): the posts and replies about the step (`about_node_id`) and the posts that attach it, each topic once. The first is the newest; it opens that post.
- **"Rebuilds that changed this step"** are the build's published rebuilds (`listRebuilds`, at most 20, the page's own list) whose `changeSet` against this build has a change paired with the step (`source_node_id`). Their trees are one read of `build_nodes` for all of them, and their `making` one more (for `rebuildPairsOf`), not a whole record each. The columns are in date order, oldest first.
- **The column** is the rebuild's step as it is now (`snapshotOfNode`), its words marked against this step's (`markChanges`), headed `@<builder> · <date>`, with a piece menu of the rebuild's step that has only Add to a draft and Rebuild from here (`PieceMenu`'s new `only`). The rebuild's own address is the column's credit.
- **"Its change in a few words"** in the window: a change of the model alone names the new model ("Opus 5.5"); otherwise the rebuild's note, cut to four words (CN-02's `noteWords`); otherwise the changed fields' names ("Text").
- **Discuss in a space** starts a post of the kind Discuss with the step attached, in the space last posted in, as Ask for help with this piece does (`helpDraftFor`). Discuss's first question ("What would you like to discuss?") is not optional, so the window does not post without it.
- **Watch on a step** is CN-02's sub-menu at the step's address (`/b2/<slug>#node-<id>`). CN-09 makes the levels decide notifications.
- **The Builds filter** for a harness is `galleryHref({ tool })` (a registry tool, `toolFor`), and for a model `galleryHref({ model })` (a `ModelVersion`, `normaliseModel`). A name the registries do not know stays plain words.

## Plan

- Part 0: this file -> verified by: reading it against the code named above.
- Part 1 (H8, H15, H26): `stepReach.ts` (the parts, pure), `stepRebuilds.ts` (the rebuilds per step, pure) and their reads; `StepReachProvider` from the build page; the count row in `TileFoot` -> verified by: `stepReach.test.ts`, `stepRebuilds.test.ts`, `StepCountRow` test.
- Part 2 (H26 opened, H26 in the window): `StepRebuilds` under the tile; the window's rebuilds section -> verified by: `StepRebuilds` test, the window test.
- Part 3 (H11, H29): Discuss in a space and Watch on the step menu; CONNECTIVITY's menu list -> verified by: `pieceMenuModel.test.ts`, `PieceMenu` tests, `sendPost` test.
- Part 4 (H16): the harness and the model as links on the session row and in the window's facts -> verified by: `buildsLinks.test.ts`, `SessionHead` test.
- Part 5: the dev page states (`connected?shot=page&reach=1[&rebuilds=open]`, `shot=prompt&open=b4&reach=1`), fit filming, the F table -> verified by: `fit.cjs --after`.
