# CN-02 before: the build page links out, and hears back

The session's branch is `claude/sharp-goldberg-he60sd` (the prompt's name would be `cn-02-build-page`), from `main` at `96fde12`, which has CN-00 and CN-01.

## What is there today

### The byline in `TitleFold.tsx`

`TitleFold` (`src/pages/site/build/TitleFold.tsx`) draws the h1 and its fold button, and takes everything under the title as its body. The body is assembled by its two callers:

- **Desktop**, `TitleBlock` in `BuildView.tsx`: `SummaryLine` (13 `--text2`), the outcome, then for a rebuild **a line of its own** drawn by the local `Credit` component ("Rebuilt from <title> by @<handle> · made by …", 13 `--label`), then `RebuildNote` (the rebuild's own note and first Δ), then `BuildByline`.
- **`BuildByline`** (`BuildView.tsx`, also used by `PostGroup` and the picture viewer's panel) is the byline: `data-testid="build-author-row"`, one `nowrap` flex row, 28 high, max 680: the avatar (20), the name (15/600 `--text`, a link to the profile with no underline), then one span in 15/400 `--label` holding `@handle`, ` · posted <date>` and ` · with @kit and @dax`, then Follow at the far right.
- **Phone**, `PhoneHead` in `PhoneBuild.tsx`: the same byline as its own row (`build-author-row`, 44 high, one line, the meta cut with an ellipsis), then the summary, the outcome, the credit line (`build-credit`, 13 `--label`), and `RebuildNote`.

### `RebuildCredit`, `DiscussedSection` and the rebuilds list

- **`RebuildCredit`** (`src/components/brand/RebuildCredit.tsx`) is **not drawn on the build page**. It is the publish sheet's and the composer's (`RebuildSection`, the dev kit). The build page's credit is the local `Credit` component above (desktop) and the `build-credit` line (phone): the "separate RebuildCredit line" of the prompt is that line. Both read the frozen `source_title_at_fork` and `source_handle_at_fork`.
- **`DiscussedSection`** (`src/components/build/DiscussedSection.tsx`) draws after the classification at the foot of the wide column (`props.discussed` in `DesktopBuild`): `Discussions about this build`, its meta line, five rows and Show all. It stays where it is.
- **The rebuilds**: `RebuildsPanel` in `LowerSections` under the comments (`build-rebuilds-panel`), from `listRebuildCards`; the head's Lineage pill (`build-lineage`) appears when the build is a rebuild or has one. `DiscussedPosts` (`build-discussed-panel`) is a second, lower list of the posts that attach the build.

### CS-08's three-way choice (`connected?shot=use-this`)

`UseThisPanel` (`src/pages/site/compose/UseThisPanel.tsx`), opened in the composer's strips by `useUseThis` from `/compose/<id>?use=<comment id>`. `versionsOf` (`src/lib/build/useThis.ts`) decides two versions (the step now, the suggestion) or three (as it was when suggested, the suggestion, the step now), with the merged words when the two edits touch different words. `choicesOf` gives the buttons: `both` (primary when offered), `only`, `mine`. Every word comes from `USE_THIS_COPY`, written for a suggestion ("Use the suggestion and keep my later edit", "when @kofi suggested", "@kofi's suggestion", "Step 4 now", the After posting line). The write is `prompts.takeSuggestion`, which puts the words in and sets `payload.credit`.

### The lineage page

`/b2/:slug/lineage`: `LineagePage` and `LineageView` (`src/pages/site/rebuild/`), the family from `rebuild_tree` through `buildFamilyView` (`rebuildModel.ts`), drawn by `FamilyPanel` as a tree (`TreeNode`: the name 13/500, then the maker 13 `--label` as the node's meta line, nodes 150 wide, `NODE_HEIGHT` 56, generations `ROW_STEP` 96 apart) or a list (`FamilyList`, the same two lines). "Back to <build>" above the heading, What changed on the right. `RebuildTreeNode.rebuild_note` is already read; nothing draws it.

## Decision 6 (H24, the edit log)

Miles is not in this session to ask. Without an answer the README says: build it behind a flag that is off. `EDIT_LOG_ENABLED` is `false`: with it off nothing is drawn and nothing is read. The question is in the report.

## F0 for each addition

| Addition | F0 choice | Host |
| --- | --- | --- |
| H2 Rebuilt from · n rebuilds · n posts | 2, the byline | `BuildByline`'s meta span (desktop); on a phone the byline's second line, the author row being one line with Follow in it |
| H22 Source changed Step n | 2, the byline; then 4 for what it opens | the same; `UseThisPanel` in the composer's strips |
| H25 the branch's note | 2, the node's meta line | `TreeNode` and the `FamilyList` row: the maker line cloned |
| H29 Watch | 3, the build's menu | `PieceMenu`'s build size: a Watch item with the four levels |
| H24 Edits | 3, the build's menu, behind the flag | `PieceMenu`'s build size |

## Assumptions

- **`useRelations` answers nothing until CN-00's view is applied.** The byline must not lose the credit in the meantime, so each link falls back to what the page already reads: Rebuilt from to the frozen credit and the source's slug (`source.data`), the rebuilds count to the page's rebuild list, the posts to `discussed.data`. With the view applied the relations decide.
- **"<n> posts"** counts the distinct posts (`/openbuilds/topics/<root>`) at the far end of the build's `discussed_in` and `answers` links, its steps' included (`inside`). The first is the newest, as `DiscussedSection` lists them.
- **"The source's current version" and "after the rebuild"**: `build_nodes.updated_at` (SV-19) is a step's version; the rebuild's moment is its `created_at` (the fork). A matched step whose source version is newer than the fork, and whose words now differ from the rebuild's, is a change the rebuild has not heard about. The pairing is `matchNodes` with the rebuild's own decisions (`rebuildPairsOf`), and the difference is `changeSet`'s, with the bookkeeping keys below ignored.
- **"When you rebuilt"** needs the source step as it was at the fork, which nothing keeps. From now on the fork keeps it on each copied step that has words (`payload.source_was`: title, text, model, tool). A rebuild made before has none: its own step stands for it, which is exact while the builder has not edited the step, and `versionsOf` then shows two versions (the source now, yours) with Take it and Keep mine.
- **Take it and Keep mine are remembered on the rebuild's step**: `payload.source_seen` holds the source version answered. The link stays hidden while that is the source's version, so it comes back when the source changes again. Take it also writes `payload.updated_from` (the source's title and the day), which the step's credit line reads as "Updated from <source>". `source_was`, `source_seen` and `updated_from` are dropped by `methodOf` (a further rebuild does not inherit them) and so are not changes in `changeSet`.
- **Only the rebuild's builder sees "Source changed"**: the link opens the composer on their own build, which only they can edit.
- **There is no build-size menu on the build page today.** The build-size `PieceMenu` is drawn in Library and on a rebuild in a comment. Watch goes into that menu (the build's address, `setWatch` from CN-00), so it appears wherever the build's menu does; the page draws nothing new (as the prompt says).

## Plan

- Part 0: this file -> verified by: reading it against the code named above.
- Part 1 (H2): `BylineLinks` in `BuildByline` and the phone head; the credit line goes; `bylineLinksOf` reads `useRelations` -> verified by: `bylineLinks.test.ts`, `BuildView.test.tsx`.
- Part 2 (H22): `sourceChangesOf` (pure) and `useSourceChanges`; the byline link; `/compose/<id>?source=<node>` opens `UseThisPanel` with `SOURCE_CHANGE_COPY`; Take it, Take it keep my edit, Keep mine; the fork keeps `source_was` -> verified by: `sourceChanges.test.ts`, `UseThisPanel` words test, `credit.test.ts`.
- Part 3 (H25): the note under each lineage node -> verified by: `rebuildModel.test.ts`, `FamilyPanel` test.
- Part 4 (H29, H24): Watch with its levels in the build's menu; Edits behind `EDIT_LOG_ENABLED` -> verified by: `pieceMenuModel.test.ts`, `editLog.test.ts`.
- Part 5: the dev page states (`connected?shot=page&links=top|rebuild`), fit filming, the F table -> verified by: `fit.cjs --after`.
