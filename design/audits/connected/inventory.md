# CS-00 inventory: every place the CS series touches

Checked on disk at `a436238` (main, 1 December 2026). Every row names a file and the function or component. "Recipe" is where the piece takes its look from; "tileRecipes" says whether it imports `src/pages/site/compose/tileRecipes.tsx` (directly, or through `src/components/build/tileBodies.tsx`, which does).

## 1. Where a step is drawn

| Place | File | Function or component | Draws | Recipe it takes its look from | Uses `tileRecipes.tsx` |
| --- | --- | --- | --- | --- | --- |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `ListTile` (dispatcher) | one tile of any kind, by `step.kind` | `tileStyle`, `TILE_HEAD`, `TILE_TITLE`, `NumberBadge`, `TileOptions` | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `StepCard` | a prompt or a Summary prompt: badge, kind line, title, `BoxRows`, attachments, the words, `ReplyBlock`, Uses, foot | as above | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `ContainerCard`, `InnerCard`, `TeamAgents` | an agent or team, its instructions line, its prompts as inner tiles | as above | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `PlainCard` and its kinds `ManualCard`, `ToolCard`, `DecisionCard`, `RetrievalCard`, `SystemPromptCard`, `DatasetCard`, `RepoCard`, `FileCard` | every other kind: a body from `tileBodies.tsx` under the head | as above, bodies from `tileBodies.tsx` | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `CodeCard` | a code step: `SmallCodeWell`, foot, the builder's colour as its border | as above | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `CheckCard` | a check: Pass criteria, status line, foot | as above | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `ResultCard` (exported as `ListResultTile`), `PendingAddCard` | the build's Result; a Result being added | as above | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `SentWithTile`, `SentWithList` | tiles sent together with a prompt, drawn small under it | as above | yes |
| Composer List | `src/pages/site/compose/BuildList.tsx` | `SessionRun`, `BuildList` (part groups) | a session's run of tiles; a part's group (`WORKSTREAM_GROUP`) | `RUN`, `workstreamRecipes.ts` | yes |
| Map (composer and build page) | `src/pages/site/compose/StepTile.tsx` | `StepTile` | one tile, through `ListTile` / `ListResultTile` with `TileVariantContext` `variant="map"` | the List's own card | yes (no markup of its own) |
| Map | `src/pages/site/compose/MapCanvas.tsx` | `MapCanvas`, `MeasuringLayer`, `BoxItemView` | every tile on the map, measured and placed; boxes and frames round them | `StepTile`; boxes from `mapRecipes.ts` | yes, through `StepTile` |
| Map on a phone | `src/pages/site/compose/MapStack.tsx` | `MapStack` | the map as a stack | `MapCanvas` | yes, through `StepTile` |
| Build page, Map side | `src/pages/site/build/ReaderMap.tsx` | `ReaderMap` (default export) | `SessionMapColumn` over `MapCanvas` (wide) or `MapStack` (phone), `mode="reader"` | `StepTile` | yes, through `StepTile` |
| Build page, List side | `src/pages/site/build/BuildSteps.tsx` | `StepsList` | the reader's own list: session heads (`ReaderSessionHead`, `ChatHead`), parts, steps, the Result | its own `rowStyle`, `phoneCardStyle`, `tileStyle` (local consts, not the composer's) | no (bodies only, below) |
| Build page, List side | `src/pages/site/build/BuildSteps.tsx` | `StepCard` | a reader's step of each kind (check, decision, retrieval, code, prompt and the rest): `StepHead`, `StepText`, `TitledBoxes`, `ReplyBlock`, bodies | own markup; kind bodies from `tileBodies.tsx` | partly (bodies only) |
| Build page, List side | `src/pages/site/build/BuildSteps.tsx` | `InnerCard`, `ContainerCard`, `SentWithTile` | an agent's or team's inner steps; steps sent together | own markup | partly (bodies only) |
| Build page, List side | `src/pages/site/build/BuildSteps.tsx` | `ResultCard` | the Result | own markup, `ResultTileBody` | partly |
| Build page, phone | `src/pages/site/build/PhoneBuild.tsx` | `PhoneBuild` | `StepsList` with `phone` (cards by `phoneCardStyle`) | `BuildSteps.tsx` | no |
| Build page | `src/pages/site/build/BuildView.tsx` | `BuildView` | `StepsList` on the Steps tab | `BuildSteps.tsx` | no |
| Kind bodies (shared) | `src/components/build/tileBodies.tsx` | `ToolTileBody`, `DecisionTileBody`, `ManualTileBody`, `SystemPromptTileBody`, `ReplyBlock`, `ResultTileBody`, `FileTileBody`, `RepoTileBody`, `DatasetTileBody`, `RetrievalTileBody`, `CheckCasesBody`, `TileFooter`, `ReaderFacts` | the body of each kind, for both the List and `BuildSteps` | `tileRecipes.tsx` (`BODY_LINE`, `RESPONSE_LINE`, `STEPS`, `TILE_FOOT` …) | yes |
| OpenBuilds post card | `src/components/vision/StepStripTiles.tsx` | `StepStripTiles`, `TileButton`, `tileBox` | a build's top-level steps as a row of small tiles ("4 · Prompt" over the title); the open one a `DashedSlot` | its own `tileBox` (`t.module`, radius 12, 12 14) | no |
| OpenBuilds post card | `src/components/post/PostCard.tsx` | `BuildAttachment` | an attached build: `StepStripTiles` | `StepStripTiles` | no |
| OpenBuilds post card | `src/components/post/PostCard.tsx` | `StepAttachment` | an attached step: its head and four lines of text | `tileBox` from `StepStripTiles` | no |
| OpenBuilds post card | `src/components/post/PostCard.tsx` | `AttachmentView` | each attachment: build, step, text, file, picture | `tileBox` | no |
| OpenBuilds post page | `src/pages/site/openbuilds/PostView.tsx` | `PostView` | `PostCard` in page mode, `renderTile` passed through | `PostCard` | no |
| OpenBuilds post page | `src/pages/site/openbuilds/PostPage.tsx` | `renderTile` (inside `PostPage`) | each strip tile wrapped in `PostStepMenu` | `StepStripTiles` | no |
| OpenBuilds post page | `src/pages/site/openbuilds/PostStepMenu.tsx` | `PostStepMenu`, `TileTrigger` | the strip tile as the menu's trigger, with its reply count | `StepStripTiles`' inner | no |
| OpenBuilds replies | `src/pages/site/openbuilds/PostReplies.tsx` | `AttachmentView` (imported) | a reply's attached build or step | `PostCard` | no |
| OpenBuilds compare | `src/pages/site/openbuilds/LineUpSteps.tsx` | `LineUpTable`, `Cell` | builds replied to a post, step against step, a changed cell marked | `tileBox` from `StepStripTiles` | no |
| OpenBuilds new post | `src/pages/site/openbuilds/NewPostWindow.tsx` | `AttachmentView` (imported) | the attachment being posted; a build's tiles pressable to mark one still open | `PostCard` | no |
| OpenBuilds reply box | `src/pages/site/openbuilds/ReplyBox.tsx` | `ReplyBox` | the reply's attachment (`AttachmentView`) and, when adding a step, `StepTileEditor` | `PostCard`, `StepTileEditor` | no |
| OpenBuilds reply box | `src/pages/site/openbuilds/StepTileEditor.tsx` | `StepTileEditor` | a form for a reply's step (kind, harness, model, text): an editor, not a tile | its own section (`t.module`, `r.card`, padding 16) | no |
| Home feed | `src/pages/site/home/HomeView.tsx`, `PhoneHome.tsx` | `PostCard` (imported) | OpenBuilds posts in the feed, with their attachments | `PostCard` | no |
| Home feed | `src/pages/site/home/RebuildPost.tsx` | `RebuildPost` | a rebuild: the note and the "Rebuilt from" card. Draws no step | own | no step drawn |
| Builds | `src/pages/site/builds/BuildsMapsView.tsx` | the Maps view's boxes | one box per session (`t.inset`), lines between; no step tiles | own | no step drawn |
| Builds | `src/pages/site/builds/BuildsTableView.tsx`, `BuildsClassificationView.tsx` | rows and cards | builds only; "Steps" is a count column | own | no step drawn |
| Library | `src/pages/site/library/LibraryView.tsx` | `ItemRow` | a saved step, prompt or part as a row (name and facts) | own (`t.module`, `selectedEdge`) | no |
| Library | `src/pages/site/library/LibraryView.tsx` | `Content`, `VersionSwitch` (in the selected item) | a saved step's text, saved or current version, as `DiffLine`s | own | no |
| Library | `src/pages/site/library/LibraryView.tsx` | `PostCard` (imported) | saved OpenBuilds posts, compact | `PostCard` | no |
| Profile | `src/pages/site/profile/ProfileFeed.tsx` | `PostCard` (imported) | posts on a profile | `PostCard` | no |
| Activity | `src/pages/site/activity/ActivityView.tsx` | rows | events; names a step in words, draws no tile | own | no step drawn |
| Comments | `src/components/social/Comments.tsx` | `Composer`, `CommentList`, `Thread` | the attached piece as a chip, "on part 7 · Title" (`partText`); no tile | `chipStyle("outline")` | no step drawn |
| Import | `src/pages/site/compose/ImportingPieces.tsx` | `ImportingPieces` | pieces arriving from an import | `tileRecipes.tsx` | yes |

## 2. Where a step's key text is drawn

| Place | File | Kind | Element that holds the key text |
| --- | --- | --- | --- |
| List | `BuildList.tsx` `StepCard` | prompt, Summary prompt | `<p ref={textRef}>` around `ChangedText`; 15/22 `t.text`, `paddingLeft: INDENT`, `clamp2` (phone: 13/18 `t.text2`, one line) |
| List | `BuildList.tsx` `StepCard` | Response (not key text) | `ReplyBlock` from `tileBodies.tsx` (`RESPONSE_LINE`, `t.text2`) |
| List | `BuildList.tsx` `SystemPromptCard` → `tileBodies.tsx` `SystemPromptTileBody` | system prompt | the body's text element in `SystemPromptTileBody` |
| List | `BuildList.tsx` `ContainerCard` | agent | `<span data-testid="agent-instructions-line">` (`instructionsLine(step)`, one line) |
| List | `BuildList.tsx` `InnerCard` | an agent's instructions as an inner tile | `<p data-testid="agent-instructions">` (`clamp3`) |
| List | `BuildList.tsx` `ManualCard` → `tileBodies.tsx` `ManualTileBody` | manual step | the body's numbered lines (`STEPS`) |
| List | `BuildList.tsx` `CheckCard` | check | `<p data-testid="check-criteria">` ("Pass criteria: " then the criteria) |
| List | `BuildList.tsx` `CodeCard` | code | `SmallCodeWell` (`t.well`); stays a well |
| Map | `StepTile.tsx` | every kind | the List's elements above, shown when `show` holds `text` |
| Build page | `BuildSteps.tsx` `StepText` | prompt | `<p data-testid="step-text">` around `ChangedText`, 15/22 `t.text2`, cut at 4 lines (3 on a phone) |
| Build page | `BuildSteps.tsx` `TitledBoxes`, `TitledBoxRow` | titled boxes | rows that open the `Notepad` |
| Build page | `BuildSteps.tsx` `StepCard` → `tileBodies.tsx` | system prompt, manual, check, tool, decision and the rest | the same bodies as the List (`SystemPromptTileBody`, `ManualTileBody`, `CheckBlock`) |
| Build page | `BuildSteps.tsx` `InnerCard` | an agent's instructions and prompts | `StepText` with `indent={0}` |
| OpenBuilds | `StepStripTiles.tsx` `StepStripTiles` | any | the title only (`fontSize: 12.5`); no key text |
| OpenBuilds | `PostCard.tsx` `StepAttachment` | an attached step | the second `<div>` (13/18, `pre-wrap`, 4 lines) |
| OpenBuilds | `LineUpSteps.tsx` `Cell` | any | the cell's text |
| OpenBuilds | `StepTileEditor.tsx` `StepTileEditor` | a reply's step | its `<textarea>` (an editor) |
| Library | `LibraryView.tsx` `Content` | a saved step | its `DiffLine` rows |
| Windows | `FullPromptWindow.tsx` | prompt | the prompt box (reader: read-only text; maker: the field) |
| Windows | `Notepad.tsx` `WindowNotepad`, `PhoneNotepad` | a titled box | `[data-notepad-text]` on `t.notepad` |

## 3. Where a step opens

| Page | File | Click | Enter | Double click | Link / other |
| --- | --- | --- | --- | --- | --- |
| Composer List | `BuildList.tsx` `StepCard` | `onSelect` (ring, filled badge) | `onOpenPrompt` → `FullPromptWindow` (maker) in `SandboxPage.tsx` | `onOpenPrompt` | Space selects; a titled box row opens `Notepad` |
| Composer List | `BuildList.tsx` `PlainCard`, `CodeCard`, `CheckCard` | `onSelect` | Enter or Space on the card: `openLink` / the kind's window (`PartWindow` or the edit dialog via `onEditTile`) | — | footer link ("Open …", "Show all 8 lines") |
| Composer Map | `MapCanvas.tsx` | selects | — | `onOpenTile` | — |
| Build page, List | `BuildSteps.tsx` `StepsList` | nothing on the card | nothing | nothing | "Read all" (`ReadAll`) and the Response's read → `ctx.read(id)` → `FullPromptWindow` (reader); a titled box row → `Notepad`; a session or part link → `PartWindow`; a post link (`useReaderPostLinks.ts`) → the window or the card |
| Build page, Map | `ReaderMap.tsx` | — | — | — | `onOpenTile` = `onRead` → `FullPromptWindow` (reader) |
| Build page, phone | `PhoneBuild.tsx` | a What you need row → `PhoneBottomSheet` (`build-part-sheet`) | — | — | `StepsList` as above |
| OpenBuilds post page | `PostPage.tsx` `renderTile` → `PostStepMenu.tsx` | opens the step menu | opens the step menu | — | — |
| OpenBuilds new post | `NewPostWindow.tsx` | a build's tile toggles "still open" (`toggleStep`) | same | — | — |
| OpenBuilds cards elsewhere | `PostCard.tsx` | nothing on a tile | — | — | the card's heading links to the post |
| Library | `LibraryView.tsx` `ItemRow` | selects the item (side panel) | same (button) | — | "Open source" (`openHref`), "Use in a build" (`onUse`) |
| Comments | `Comments.tsx` | the "on part …" chip → `onOpenPart` (shows the piece in the build) | — | — | — |
| Notifications | `src/lib/notifications/resolveTarget.ts` | — | — | — | `/b2/<slug>#comments`, `/b2/<slug>#node-<id>` |

## 4. Menus on pieces

| Menu | File | Function | Items, in order |
| --- | --- | --- | --- |
| A tile's `···` (every kind but a prompt) | `BuildList.tsx` | `TileMenu` | Edit… (with `onEditTile`), Rename, Convert to … (`ConvertRows`), Copy together (`CopyTogetherRow`, when nested), Copy setup prompt / Show setup prompt (agents and teams, `SetupPromptRows`), Move up, Move down, Duplicate (`DuplicateRow`), Colour… (`ColourMenuRow`), the still-open items (`useStillOpenTile`), Ungroup (`UngroupRow`), Move to session… / Split here (`SessionTileRows`), Remove step |
| A prompt's `···` | `BuildList.tsx` | inline `Menu.Root` in `StepCard` | Edit… (with `onEditTile`), Rename, Convert to …, Read all, Copy together, Download with files (with attachments), Attach a file (with `onAttach`), Add file name (with `onNameMade`), Move up, Move down, Duplicate, Colour…, the still-open items, Ungroup, Move to session… / Split here, Remove step |
| A session head's `···` (composer) | `src/pages/site/compose/SessionHead.tsx` | `SessionHead` | Move up, Move down, Move to part… (submenu), Edit session…, Not still open / Open session n (still-open request), Select all in this session, Colour…, Merge with the session above, Remove session |
| A part head (composer) | `src/pages/site/compose/WorkstreamHead.tsx` | `WorkstreamHead` | its own controls (rename, colour, fold, move); no menu named in the series |
| The map's `···` on a selected box | `src/pages/site/compose/MapEditor.tsx` | `MoreMenu`, fed by `MapInside` (`useInside().more`), `MapShaping`, `MapRegions`, `MapStyle` | Stack, Across, Grid of 2, Grid of 3, Notes left, Notes right, No notes, Edit title (`MapInside`); Span, Match width, Add space, Remove space (`MapShaping`); Open <name>, Add or Edit explanation (`MapRegions`); Fill, Border, Corners, Copy style, Paste style, Open / Collapse (`MapStyle`) |
| A step on an OpenBuilds post | `src/pages/site/openbuilds/PostStepMenu.tsx` | `PostStepMenu` | Reply on this step, Show replies on this step, then `addToDraft` (below) |
| Add to a draft | `src/pages/site/openbuilds/AddToDraft.tsx` | the submenu's items | signed out: Add to a draft (asks to sign in); signed in: each of your drafts by title, then New draft; on a failed load, "Couldn't load your drafts" (disabled) |
| A step on the build page | `BuildSteps.tsx` | `CopyButton` on the card (no menu) | Copy (the prompt), and "Copy setup prompt" on a decision |
| A Library item | `src/pages/site/library/LibraryView.tsx` | the selected item's actions (no menu) | step: Use in a build, Open source, Remove from Library; build: Open, Add to a collection, Remove from <collection> |
| An OpenBuilds post card | `src/components/post/PostCard.tsx` | `ModerationMenu` | moderation only (Report, Message, Block, Hide); not a piece menu |

## 5. Addresses

| Address | Where it is read | What it does |
| --- | --- | --- |
| `#node-<id>` | `src/pages/site/build/BuildPage.tsx`, the `useEffect` on `hash` (around line 660) | a step in `reader.steps` or a row in What you need: Steps tab, `setFocus({ id, n })`; else any node: `setSelectedId` |
| `#node-<id>` (focus) | `src/pages/site/build/BuildSteps.tsx` `useStepsList` | on `view.focus` change, `go(id)`: scrolls the card (`stepDomId`) into view and rings it for `RING_MS` |
| `#node-<id>` (written) | `BuildSteps.tsx` `GoToStep`, `src/components/post/PostBody.tsx` (a post's ref link on the build page), `PhoneBuild.tsx`, `src/lib/notifications/resolveTarget.ts` | links that land on the step |
| `#session-<key>` | `BuildPage.tsx`, same effect (CA-06 P3) | the session's first step, via `postLinks.firstStep(key)`; `ReaderMap.tsx` starts with the session selected |
| `#workstream-<key>` | `BuildPage.tsx`, same effect (CA-17 P5) | the part's head, centred and rung. The series' `#part-<key>` is not read anywhere yet |
| `#comments` | `src/components/social/Comments.tsx` (`wantsComments`) | loads the comments at once, scrolls the section in and focuses the box (or Sign in); written by `EngagementRow.tsx`, `src/lib/moderation/reports.ts`, `resolveTarget.ts` |
| `#part-<key>` | nowhere | — |
| `#comment-<id>` | nowhere | — |

## 6. Games, money, proof

UI: draws it. Data: reads, writes or stores it. Both: both.

### Games

| File | Function or component | What | UI / data |
| --- | --- | --- | --- |
| `src/components/streaks/streak-milestone-modal.tsx` | `StreakMilestoneModal` | streak milestone dialog | UI |
| `src/components/streaks/tokens.ts` | tokens | streak colours | UI |
| `src/components/brand/StreakDay.tsx` | `StreakDay` | a day of the streak | UI |
| `src/components/brand/ActivityGrid.tsx` | `ActivityGrid` | the activity grid | UI |
| `src/components/brand/RankRung.tsx` | `RankRung` | rank rung | UI |
| `src/components/brand/LampDot.tsx` | `LampDot` (sized for the streak day) | lamp used by streaks and the plaque | UI |
| `src/components/ambient/GamificationToasts.tsx` | `GamificationToasts` (lazy, mounted in `src/components/Layout.tsx`) | toasts for badges and streaks | both |
| `src/components/ambient/BadgeEarnedToast.tsx` | `BadgeEarnedToast` | badge earned toast | UI |
| `src/components/trophies/BadgeMark.tsx`, `badge-data.ts` | `BadgeMark`, `BADGES` | badge marks and the catalogue | UI |
| `src/components/skilltree/respec-dialog.tsx`, `tokens.ts` | `RespecDialog` | skill tree respec | UI |
| `src/components/progress/BadgesSection.tsx`, `ThisWeek.tsx`, `LitBar.tsx` | `BadgesSection`, `ThisWeek`, `LitBar` | badges, the week's goals | UI |
| `src/components/remix/tokens.ts` | `streakColor` | a streak colour token | UI |
| `src/lib/progress/weekly.ts` | `weeklyProgress`, `getMyWeekEvents`, `weekStartUtc` | the weekly goal and challenges | data |
| `src/lib/progress/badges.ts`, `index.ts` | `getMyBadgeKeys`, `getStreakDays` | badges and streak days | data |
| `src/lib/profile/profileProgress.ts` | the track and streak | Profile's Your progress | data |
| `src/hooks/useProgressPage.ts` | `useProgressPage` | the progress page | data |
| `src/pages/Analytics.tsx` | `Analytics` | `BadgesSection`, `ThisWeek` | UI |
| `src/pages/site/home/HomePage.tsx`, `HomeView.tsx`, `homeModel.ts` | `getStreakDays`, `weeklyProgress`; `weekHasProgress`, `HomeWeek` (`streak`, `challenges`) | Home's week: streak, days, challenges | both |
| `src/pages/site/profile/ProfilePage.tsx` | `RespecDialog`, `BADGES`, `getMyBadgeKeys` | the profile's badges and respec | both |
| `src/pages/site/profile/ProfileSide.tsx`, `profileModel.ts` | `streak` ("12-day streak"), `streakDays` | Your progress | both |
| `src/lib/notifications/hidden.ts`, `getNotifications.ts` | `HIDDEN` | XP and level notifications, stored and hidden | data |
| `src/lib/build/signals.ts`, `runs.ts`, `runsPerWeek.ts`, `whereNext.ts`, `gallery.ts` | `countRunsThisWeek`, `countPeopleWhoRanMyBuildsThisWeek`, `reproducedThisWeek` | weekly counts on the progress clock | data |
| `src/App.tsx` | the progress routes and chunks | XP panels | UI |
| `supabase/migrations/20261001230000_rc_xp_close.sql`, `20261001240000_rc_xp_build_events.sql`, `20261001250000_rc_xp_reset.sql` | `award_xp`, XP events | XP | data |
| `supabase/migrations/20261001260000_rc_badge_catalogue.sql` | the badge catalogue | badges | data |

### Money

| File | Function or component | What | UI / data |
| --- | --- | --- | --- |
| `supabase/migrations/20260323000001_bounty_system.sql`, `20260828140000_bounties_header_table.sql`, `20260829120000_repoint_bounty_satellites.sql`, `20260829160000_accept_bounty_solution.sql`, `20260829180000_drop_bounty_shims.sql`, `20260829200000_bounty_me_too_marks.sql`, `20260829220000_build_feed_bounty_items.sql`, `20261028120000_sv15_bounties_author_index.sql` | bounty tables, functions and feed items | bounties | data |
| `src/lib/routing/retiredRoutes.ts`, `src/components/routing/KeepSearchRedirect.tsx`, `src/App.tsx` | the `/bounties` redirects to `/openbuilds` | retired routes | UI |
| `src/lib/openbuilds/posts.ts`, `src/lib/openbuilds/types.ts` | `reward_gbp`, `closes_at` read and written on `openbuild_posts` | a post's reward and closing date | data |
| `src/lib/feed/getBuildFeed.ts` | bounty feed items | feed | data |
| `src/pages/site/openbuilds/NewPostWindow.tsx`, `sendPost.ts`, `sendReply.ts` | reward fields on a post | posting | both |
| `src/components/post/PostCard.tsx` (head row), `postCardModel.ts` (`rewardWords`, `reward`) | the card's reward ("£20") at the head's right end | post cards | both |
| `src/pages/site/home/HomeView.tsx` (a topic row's `row.reward`), `homeModel.ts`, `homeTopics.ts`, `src/lib/openbuilds/feedTopics.ts` | the reward on Home's topics | Home | both |
| `src/lib/library/savedItems.ts` | saved bounties | Library | data |
| `src/components/compose/PublishControl.tsx`, `src/pages/Upload.tsx`, `ProjectUploadForm.tsx`, `ContentDetail.tsx`, `ContentEdit.tsx`, `PostPreview.tsx`, `ProjectDetail.tsx` | price, tips, donation and checkout on the legacy content path | legacy pages (the content path stays live: RULES §3) | both |
| `supabase/functions/create-checkout-session`, `create-donation-session`, `create-subscription-session`, `create-pwyw-checkout-session`, `create-split-checkout-session`, `create-project-package-session`, `verify-project-package` | Stripe edge functions | payments | data |
| `src/pages/About.tsx`, `src/pages/Admin.tsx` | mentions of bounties and donations | legacy pages | UI |

### Proof

| File | Function or component | What | UI / data |
| --- | --- | --- | --- |
| `index.html` | `<title>`, `description`, `og:*`, `twitter:*` | "whether they still work", "the proof attached" | UI |
| `src/components/brand/Plaque.tsx` | `Plaque`, `plaqueState` | the reproduction count and the lamp | both |
| `src/components/brand/PictureLamp.tsx` | `PictureLamp` | the picture lamp | UI |
| `src/components/brand/BuildCard.tsx`, `src/components/gallery/GalleryCard.tsx` | `PictureLamp`, `Plaque` on cards | lamp and plaque | UI |
| `src/components/brand/FramedWork.tsx` | the framed work's lamp | lamp | UI |
| `src/pages/site/build/BuildPage.tsx` | `recordReproduction`, `recordSelfConfirmation` (reproducing, re-confirming) | proof writes | data |
| `src/pages/site/build/BuildView.tsx`, `PhoneBuild.tsx`, `buildModel.ts` | `CompletenessView`, the reproduction column, `ProofDetailView` | the Completeness score and proof on the build page | both |
| `src/pages/site/build/RunDialog.tsx` | `RunDialog` | record a run | UI |
| `src/components/compose/CompletenessPanel.tsx`, `src/lib/build/composeDetails.ts` | `computeCompleteness` | the Completeness score | both |
| `src/pages/site/builds/BuildsTableView.tsx`, `buildsModel.ts`, `src/lib/build/buildsColumns.ts` | `reproductions`, `confirmed`, `runs` columns | Builds table | both |
| `src/pages/site/builds/BuildsClassificationView.tsx` | the card's reproductions and lamp | Builds | UI |
| `src/pages/site/activity/ActivityView.tsx`, `activityModel.ts`, `ActivityPage.tsx` | the `reproduced` kind, `peopleThisWeek`, `getRunsOfMyBuilds` | Activity | both |
| `src/pages/site/profile/ProfileFeed.tsx`, `profileEntries.ts`, `profileFeedModel.ts`, `src/components/profile/MakerFigures.tsx`, `src/lib/profile/makerStats.ts` | `repro_note`, `reproductionsReceived` | the profile's figures and notes | both |
| `src/pages/site/home/runTopic.ts`, `homeModel.ts`, `HomeView.tsx` (`item.worked` draws a `LampBar`) | a run topic and the worked lamp | Home | both |
| `src/pages/site/library/LibraryPage.tsx` | "Your saved copy is unchanged and still works." | Library | UI |
| `src/components/social/EngagementRow.tsx` | reproduction kept out (comment) | — | — |
| `src/components/build/renderers/evidence.tsx`, `src/components/build/Replay.tsx`, `ForkControl.tsx`, `src/components/analytics/BuildAnalytics.tsx`, `src/components/messages/BuildShareCard.tsx`, `src/components/post/postCardModel.ts` (`plaque`) | evidence, replay, counts | legacy and shared | both |
| `src/lib/build/builds.ts`, `gallery.ts`, `signals.ts`, `runs.ts`, `rebuild.ts`, `fork.ts`, `lineage.ts`, `provenance.ts`, `publish.ts`, `search.ts`, `shareMeta.ts`, `src/lib/feed/activity.ts`, `src/lib/feed/getBuildFeed.ts` | `reproduction_count`, `last_confirmed_at`, `build_reproductions` reads | data |
| `src/lib/notifications/keys.ts`, `types.ts`, `resolveTarget.ts`, `src/lib/settings/notificationPrefs.ts` | reproduction notification kinds and preferences | both |
| `src/pages/site/compose/AddCheckDialog.tsx`, `RunsFields.tsx` | a check (kept: a builder's own check, not proof) and an agent's runs (when it runs) | not proof; listed for CS-14 to decide |
| `supabase/migrations/20260824120000_build_reproductions.sql`, `20260825140100_build_reproductions_canonical_shape.sql` | `build_reproductions`, `builds.reproduction_count` | data |
| `src/content/legal/terms.ts`, `privacy.ts`, `rules.ts` | reproductions in the legal text | UI (legal copy) |

## 7. Words

Every on-screen string in `src/` (legal copy, tests, fixtures and `/dev` left out) that uses a word from CONNECTIVITY.md "Words that are out", with the `*_COPY` constant it sits in when it sits in one. Found by `design/audits/connected/scan-words.py` (string literals with a space or a capital, and JSX text), so a few rows are not on screen (an error thrown to a log, a label read by a screen reader only); CS-15 reads each before changing it. "run" and "runs" include an agent's schedule ("Runs when"), which CS-15 decides.

| File | Line | Word | `*_COPY` constant | String |
| --- | --- | --- | --- | --- |
| `src/App.tsx` | 95 | topics | none | /openbuilds/topics/ |
| `src/components/ContentBlockBuilder.tsx` | 1454 | run | none | Run instructions |
| `src/components/ContentBlockBuilder.tsx` | 1457 | run | none | How to run this code... |
| `src/components/ContentBlockViewer.tsx` | 984 | run | none | Run |
| `src/components/DiscussionCompose.tsx` | 73 | challenge | none | What's on your mind? Share a question, challenge, or thought... |
| `src/components/ExistingBlueprintSearch.tsx` | 68 | published | none | Your published blueprints |
| `src/components/ExistingBlueprintSearch.tsx` | 123 | published | none | No published blueprints found. Upload a blueprint first, then return to create your project. |
| `src/components/ProjectUploadForm.tsx` | 875 | price | none | Offer a full project package price? |
| `src/components/ProjectUploadForm.tsx` | 876 | price | none | Set a single price that unlocks all paid blueprints. |
| `src/components/ProjectUploadForm.tsx` | 879 | price | none | Enable package price |
| `src/components/TopicsPicker.tsx` | 122 | topics | none | Search topics... |
| `src/components/ambient/GamificationToasts.tsx` | 73 | badge | none | New badge |
| `src/components/ambient/GamificationToasts.tsx` | 102 | streak | none | Streak saved with a freeze |
| `src/components/analytics/BuildAnalytics.tsx` | 193 | publish | none | Publish a build and its numbers show up here. |
| `src/components/article/blocks/AgentBlock.tsx` | 146 | run | none | Agent run triggered |
| `src/components/article/blocks/CodeBlock.tsx` | 178 | run | none | Cannot run   — JavaScript or Python only. |
| `src/components/article/blocks/CodeBlock.tsx` | 212 | run | none | Couldn't run that code. Try again. |
| `src/components/article/blocks/CodeBlock.tsx` | 563 | run | none | Run code |
| `src/components/article/blocks/CodeBlock.tsx` | 563 | run | none | Only JavaScript and Python can be run |
| `src/components/article/blocks/PromptBlock.tsx` | 254 | run | none | Run failed |
| `src/components/brand/PartViewer.tsx` | 46 | run | none | Run |
| `src/components/brand/Plaque.tsx` | 148 | ran | none | other than the creator ran this and said what happened. |
| `src/components/build/BranchRows.tsx` | 45 | runs | none | How it runs |
| `src/components/build/DiscussedSection.tsx` | 26 | topic | none | Start a topic about this build |
| `src/components/build/PartWindow.tsx` | 63 | runs | `PART_WINDOW_COPY` | Runs |
| `src/components/build/PartWindow.tsx` | 237 | ran | none | Ran in |
| `src/components/build/PartWindow.tsx` | 403 | run | none | Stops the run at |
| `src/components/build/evalBlocks.tsx` | 98 | evidence | none | Evidence: |
| `src/components/build/evalBlocks.tsx` | 127 | runs | `HARNESS_COPY` | Across runs |
| `src/components/build/evalBlocks.tsx` | 128 | run | `HARNESS_COPY` | Run history |
| `src/components/build/evalBlocks.tsx` | 132 | run | `HARNESS_COPY` | Each case run |
| `src/components/build/evalBlocks.tsx` | 133 | score | `HARNESS_COPY` | Treat mixed results as flaky and read them before trusting a score. |
| `src/components/build/evalBlocks.tsx` | 200 | run | none | per run · |
| `src/components/build/evalBlocks.tsx` | 208 | run | none | per run |
| `src/components/build/renderers/configuration.tsx` | 57 | run | `CONFIGURATION_COPY` | Sample run |
| `src/components/build/renderers/evidence.tsx` | 167 | evidence | none | Evidence |
| `src/components/build/renderers/narrative.tsx` | 165 | reward | none | Reward |
| `src/components/build/teamLines.tsx` | 62 | run | none | (run.id ? |
| `src/components/build/tileBodies.tsx` | 60 | maker | none | on the maker's computer |
| `src/components/build/tileBodies.tsx` | 262 | runs | none | Scheduled${runs.detail ? |
| `src/components/build/tileBodies.tsx` | 263 | runs | none | Event${runs.detail ? |
| `src/components/canvas/CanvasToolbar.tsx` | 602 | publish | none | Publish |
| `src/components/classify/ClassificationBits.tsx` | 63 | maker | none | Stated by the maker |
| `src/components/compose/BuildFileIntake.tsx` | 285 | publish | none | . Check it over, then publish when you are ready. |
| `src/components/compose/CentrePanel.tsx` | 46 | anatomy | none | Anatomy |
| `src/components/compose/CompletenessPanel.tsx` | 75 | run | none | the thing someone would run |
| `src/components/compose/CompletenessPanel.tsx` | 76 | evidence | none | evidence that it worked |
| `src/components/compose/CompletenessPanel.tsx` | 79 | run | none | what it costs to run |
| `src/components/compose/ComposeFrame.tsx` | 520 | anatomy | none | Anatomy and sequence |
| `src/components/compose/ComposeTopBar.tsx` | 232 | published | none | A rebuild has to change something before it can be published. |
| `src/components/compose/ImportDestination.tsx` | 92 | published | none | sent this to a draft that has since been published, so it will start a new build instead. |
| `src/components/compose/IntakeProposal.tsx` | 834 | reproduced | none | this was reproduced |
| `src/components/compose/LayerReview.tsx` | 470 | publish | none | Approve and publish |
| `src/components/compose/LayerReview.tsx` | 471 | publish | none | Publish without these |
| `src/components/compose/NodeTree.tsx` | 269 | level | none | the top level |
| `src/components/compose/NodeTree.tsx` | 271 | level | none | the top level |
| `src/components/compose/NodeTree.tsx` | 284 | anatomy | none | Anatomy |
| `src/components/compose/PublishControl.tsx` | 292 | publishing | none | Publishing… |
| `src/components/compose/PublishControl.tsx` | 292 | published | none | Published |
| `src/components/compose/PublishControl.tsx` | 292 | publish | none | Publish |
| `src/components/compose/PublishControl.tsx` | 593 | published | none | Published |
| `src/components/compose/PublishSheet.tsx` | 91 | publishing | none | You can keep editing after publishing. |
| `src/components/compose/PublishSheet.tsx` | 577 | publishing | none | Publishing… |
| `src/components/compose/PublishSheet.tsx` | 577 | publish | none | Publish |
| `src/components/compose/PublishSheet.tsx` | 720 | publish | none | needed to publish |
| `src/components/compose/fields/ListField.tsx` | 108 | level | none | The schema dialect allows one level of nesting only, so this |
| `src/components/compose/useNodeDrag.ts` | 288 | levels | none | The tree stops at   levels. “ ” would land at level  . |
| `src/components/compose/useNodeDrag.ts` | 288 | level | none | The tree stops at   levels. “ ” would land at level  . |
| `src/components/compose/useNodeDrag.ts` | 289 | levels | none | The tree stops at   levels. “ ” would land at level  , putting its own children at level  . |
| `src/components/compose/useNodeDrag.ts` | 289 | level | none | The tree stops at   levels. “ ” would land at level  , putting its own children at level  . |
| `src/components/compose/useNodeDrag.ts` | 289 | level | none | The tree stops at   levels. “ ” would land at level  , putting its own children at level  . |
| `src/components/connect/ConnectorGuide.tsx` | 109 | run | `TOOL_COPY` | Run this in your terminal: |
| `src/components/content-detail/ContentDetailShell.tsx` | 80 | published | none | Published today |
| `src/components/content-detail/ContentDetailShell.tsx` | 81 | published | none | Published 1d ago |
| `src/components/content-detail/ContentDetailShell.tsx` | 82 | published | none | Published  d ago |
| `src/components/content-detail/ContentDetailShell.tsx` | 84 | published | none | Published 1mo ago |
| `src/components/content-detail/ContentDetailShell.tsx` | 84 | published | none | Published  mo ago |
| `src/components/gallery/FeedPost.tsx` | 118 | maker | none | Maker |
| `src/components/messages/ThreadReferencePicker.tsx` | 192 | publish | none | Publish or save a build and it can go in a message. |
| `src/components/messages/TopicShareCard.tsx` | 40 | topic | none | Topic |
| `src/components/post/PostCard.tsx` | 175 | topic | none | More for this topic |
| `src/components/post/media/EditMediaDialog.tsx` | 54 | badge | `EDIT_COPY` | Readers see an ALT badge on the picture. |
| `src/components/post/media/PostMediaGrid.tsx` | 171 | maker | `READER_COPY` | The maker flagged this picture. |
| `src/components/post/postCardModel.ts` | 237 | topics | none | /openbuilds/topics/ ${query ? |
| `src/components/progress/BadgesSection.tsx` | 43 | badges | none | of   badges |
| `src/components/progress/BadgesSection.tsx` | 49 | badges | none | Badges |
| `src/components/progress/BadgesSection.tsx` | 52 | badges | none | Loading your badges |
| `src/components/progress/BadgesSection.tsx` | 64 | badges | none | Your badges, earned first |
| `src/components/progress/BadgesSection.tsx` | 64 | earned | none | Your badges, earned first |
| `src/components/progress/ThisWeek.tsx` | 25 | challenges | none | Loading this week's challenges |
| `src/components/publish/PublishMetadataForm.tsx` | 119 | publish | none | Publish blueprint |
| `src/components/publish/PublishMetadataForm.tsx` | 120 | published | none | Blueprint published |
| `src/components/publish/PublishMetadataForm.tsx` | 130 | publish | none | Publish blog |
| `src/components/publish/PublishMetadataForm.tsx` | 131 | published | none | Blog published |
| `src/components/publish/PublishMetadataForm.tsx` | 229 | publish | none | Publish |
| `src/components/publish/PublishMetadataForm.tsx` | 270 | publish | none | Fill all required fields to publish |
| `src/components/publish/PublishMetadataForm.tsx` | 453 | topic | none | Topic category |
| `src/components/publish/PublishMetadataForm.tsx` | 710 | publishing | none | Publishing… |
| `src/components/publish/PublishMetadataForm.tsx` | 725 | publish | none | Fill all required fields to publish |
| `src/components/reblog/EmbeddedOriginalCard.tsx` | 81 | published | none | published |
| `src/components/reblog/EmbeddedOriginalCard.tsx` | 84 | published | none | published |
| `src/components/reblog/EmbeddedOriginalCard.tsx` | 86 | published | none | published |
| `src/components/shell/HeaderSearch.tsx` | 122 | makers | none | Search builds, makers, tools |
| `src/components/shell/HeaderSearch.tsx` | 167 | makers | none | Search builds, makers, tools |
| `src/components/shell/PhoneSearchPage.tsx` | 114 | makers | none | Search builds, makers, tools |
| `src/components/shell/PhoneSearchPage.tsx` | 173 | topics | none | /openbuilds/topics/ |
| `src/components/shell/phoneTopBar.ts` | 62 | topic | none | Topic |
| `src/components/skilltree/tokens.ts` | 108 | runs | none | Go where the map runs out. |
| `src/components/streaks/streak-milestone-modal.tsx` | 40 | streak | none | day streak milestone |
| `src/components/trophies/BadgeMark.tsx` | 78 | badge | none | ,   badge |
| `src/components/trophies/BadgeMark.tsx` | 79 | earned | none | , not yet earned |
| `src/components/trophies/badge-data.ts` | 41 | publish | none | publish a build |
| `src/components/trophies/badge-data.ts` | 42 | run | none | run 10 other people's builds and report back |
| `src/components/trophies/badge-data.ts` | 44 | run | none | a build of yours is run successfully by 3 other people |
| `src/components/trophies/badge-data.ts` | 46 | re-confirm | none | re-confirm a stale build of yours |
| `src/components/trophies/badge-data.ts` | 48 | run | none | a build of yours is run successfully by 10 other people |
| `src/components/trophies/badge-data.ts` | 49 | published | none | a build of yours has 5 published rebuilds |
| `src/hooks/useComposeBuild.ts` | 438 | publish | none | There is no build to publish. |
| `src/hooks/useComposeBuild.ts` | 440 | publish | none | Only a build's creator can publish it. |
| `src/hooks/useComposeMedia.tsx` | 255 | anatomy | none | Added to the tray. Drag it into the anatomy when you know where it goes. |
| `src/lib/analytics/needsYou.ts` | 86 | run | none | a recent run did not work |
| `src/lib/auth/authMessages.ts` | 69 | publish | none | Give the build a title before you publish it. |
| `src/lib/auth/authMessages.ts` | 69 | publish | none | Couldn't publish this build. Give it a title first. |
| `src/lib/auth/authMessages.ts` | 70 | topic | none | That topic or reply is gone. |
| `src/lib/auth/authMessages.ts` | 70 | topic | none | Couldn't find that topic or reply. It may have been removed. |
| `src/lib/auth/authMessages.ts` | 71 | topic | none | The author and place of a topic or reply cannot change. |
| `src/lib/auth/authMessages.ts` | 71 | topic | none | Couldn't change that. A topic's author and space stay as they are. |
| `src/lib/auth/authMessages.ts` | 72 | topic | none | Only the author can edit a topic or reply. |
| `src/lib/auth/authMessages.ts` | 73 | topic | none | Only the topic's author or a moderator can pin or hide it. |
| `src/lib/auth/authMessages.ts` | 73 | topic | none | Couldn't do that. Only the topic's author or a moderator can pin or hide it. |
| `src/lib/auth/authMessages.ts` | 74 | topic | none | A topic or reply needs words or something attached. |
| `src/lib/auth/authMessages.ts` | 75 | topic | none | Sign in to start a topic or reply. |
| `src/lib/auth/authMessages.ts` | 78 | published | none | That work is not published, so it can't be attached. |
| `src/lib/auth/authMessages.ts` | 78 | published | none | Couldn't attach that. It isn't published. |
| `src/lib/auth/authMessages.ts` | 79 | maker | none | This build's maker doesn't allow it to start topics. |
| `src/lib/auth/authMessages.ts` | 79 | topics | none | This build's maker doesn't allow it to start topics. |
| `src/lib/auth/authMessages.ts` | 79 | topic | none | Couldn't start a topic. This build's maker doesn't allow it. |
| `src/lib/auth/authMessages.ts` | 79 | maker | none | Couldn't start a topic. This build's maker doesn't allow it. |
| `src/lib/auth/authMessages.ts` | 82 | topic | none | A topic or reply is hidden by its space's moderators. Dismiss the report here. |
| `src/lib/build/__audit__/fakeSupabase.ts` | 209 | maker | none | Maker |
| `src/lib/build/__audit__/fakeSupabase.ts` | 279 | runs | none | CA-08 audit: call startAuditBackend() before the data layer runs. |
| `src/lib/build/addSession.ts` | 155 | published | none | That build is already published. |
| `src/lib/build/agentCode.ts` | 14 | maker | none | Written from the settings on this page, not the maker's own code |
| `src/lib/build/agentCode.ts` | 38 | runs | none | Runs in: |
| `src/lib/build/agentCode.ts` | 67 | run | none | # Stop the run when a non-progress label scores   or more. |
| `src/lib/build/agentCode.ts` | 67 | run | none | # Fill in when to stop the run. |
| `src/lib/build/agentFields.ts` | 17 | runs | `FRAMEWORK_COPY` | A harness runs an agent for you. A framework is a library you build one with. |
| `src/lib/build/agentFields.ts` | 26 | maker | `COMPATIBLE_COPY` | The maker says it also works with: |
| `src/lib/build/agentFields.ts` | 33 | maker | none | The maker switches it |
| `src/lib/build/agentFields.ts` | 59 | runs | none | None, runs on the host |
| `src/lib/build/agentFields.ts` | 69 | run | none | Steps, budget, run time, prohibited actions |
| `src/lib/build/architectureMap.ts` | 275 | maker | none | the maker |
| `src/lib/build/buildSummary.ts` | 21 | runs | none | runs on a schedule |
| `src/lib/build/buildSummary.ts` | 22 | runs | none | runs when something happens |
| `src/lib/build/buildfile.ts` | 858 | levels | none | } sits deeper than   levels. It was moved up to  . |
| `src/lib/build/builds.ts` | 37 | completeness | none | id, creator_id, slug, title, outcome, shape, status, made_for, made_with, live_url, repo_url, hero_node_id, co |
| `src/lib/build/builds.ts` | 46 | completeness | none | id, creator_id, slug, title, outcome, shape, status, made_for, made_with, live_url, repo_url, hero_node_id, co |
| `src/lib/build/builds.ts` | 459 | reproduced | none | listPublishedBuildsByCreator (reproduced) |
| `src/lib/build/certainty.ts` | 15 | run | none | From the run |
| `src/lib/build/certainty.ts` | 15 | maker | none | Maker's figure |
| `src/lib/build/codePart.ts` | 35 | run | none | Run this as a setup script, not as part of the app |
| `src/lib/build/compare.ts` | 93 | run | none | To run |
| `src/lib/build/comparison.ts` | 21 | maker | none | The maker |
| `src/lib/build/comparison.ts` | 26 | maker | none | Written by the maker |
| `src/lib/build/comparison.ts` | 240 | evidence | none | A row's evidence is a kind, and a link, a measurement or pasted output. |
| `src/lib/build/comparison.ts` | 393 | maker | none | Test set: who labelled it, the maker, annotators, existing labels or users |
| `src/lib/build/comparison.ts` | 418 | runs | none | Design: the control, what was varied, and   to   runs per arm |
| `src/lib/build/convert.ts` | 821 | published | none | The post stays exactly as it is: published, unchanged, at the same URL. This makes a second record beside it. |
| `src/lib/build/convert.ts` | 823 | published | none | The build starts as a draft. Nothing is published until you publish it. |
| `src/lib/build/convert.ts` | 823 | publish | none | The build starts as a draft. Nothing is published until you publish it. |
| `src/lib/build/cost.ts` | 151 | run | none | Each run |
| `src/lib/build/cost.ts` | 194 | run | none | Each run |
| `src/lib/build/cost.ts` | 299 | run | none | To run: |
| `src/lib/build/decision.ts` | 230 | levels | none | has no levels |
| `src/lib/build/decision.ts` | 231 | levels | none | Levels:   max |
| `src/lib/build/decision.ts` | 240 | score | none | Score |
| `src/lib/build/decision.ts` | 327 | run | none | From the run |
| `src/lib/build/decision.ts` | 328 | maker | none | Maker's figure |
| `src/lib/build/decision.ts` | 335 | maker | none | Written from the settings on this page, not the maker's own code |
| `src/lib/build/decision.ts` | 411 | levels | none | ${(question?.levels ?? [])[rw.is.atLeast] ?? |
| `src/lib/build/decision.ts` | 419 | runs | none | Runs when |
| `src/lib/build/decision.ts` | 464 | runs | none | Only an agent, a team, code, a tool or a decision runs when something was decided. |
| `src/lib/build/decision.ts` | 467 | run | none | A step can only run when a decision above it went a certain way. |
| `src/lib/build/decisionDraft.ts` | 227 | levels | none | Levels |
| `src/lib/build/decisionDraft.ts` | 227 | level | none | level.trim()).length |
| `src/lib/build/decisionDraft.ts` | 267 | levels | none | ' ' was answered with something that is not one of its levels. |
| `src/lib/build/decisionImport.ts` | 249 | score | none | The questions in that request could not be read. Each needs a type (choice, score or noul), with its options o |
| `src/lib/build/decisionImport.ts` | 249 | levels | none | The questions in that request could not be read. Each needs a type (choice, score or noul), with its options o |
| `src/lib/build/decisionImport.ts` | 301 | score | none | Score |
| `src/lib/build/deployment.ts` | 24 | runs | none | Machine the agent runs on |
| `src/lib/build/deployment.ts` | 57 | runs | none | runs on |
| `src/lib/build/deployment.ts` | 124 | maker | none | the maker |
| `src/lib/build/deployment.ts` | 190 | maker | none | the maker's clients |
| `src/lib/build/deployment.ts` | 307 | maker | none | the maker |
| `src/lib/build/deployment.ts` | 572 | runs | none | Runs on |
| `src/lib/build/deploymentCost.ts` | 19 | maker | `COST_COPY` | maker's figure |
| `src/lib/build/deploymentCost.ts` | 20 | run | `COST_COPY` | From the run |
| `src/lib/build/deploymentCost.ts` | 21 | maker | `COST_COPY` | Maker's figure |
| `src/lib/build/deploymentCost.ts` | 58 | maker | none | Through a hosted API instead: about   a   (maker's estimate) |
| `src/lib/build/drafts.ts` | 123 | topic | none | id, topic:openbuild_posts!builds_made_for_topic_id_fkey(id, author:profiles!openbuild_posts_author_id_fkey(use |
| `src/lib/build/evalHarness.ts` | 235 | runs | none | of   runs (  cases ×  ) |
| `src/lib/build/evalHarness.ts` | 241 | run | none | Change one thing per run, so you know which change did it. |
| `src/lib/build/evalHarness.ts` | 277 | runs | none | Two runs are called ' '. |
| `src/lib/build/evalHarness.ts` | 280 | run | none | Run ID:   characters max |
| `src/lib/build/evalHarness.ts` | 282 | run | none | A comparison needs the run it is compared with. |
| `src/lib/build/evalHarness.ts` | 283 | run | none | ' ' is compared with ' ', which is not an earlier run. |
| `src/lib/build/evalHarness.ts` | 284 | run | none | A run's total must be   cases ×   runs per case =  . |
| `src/lib/build/evalHarness.ts` | 284 | runs | none | A run's total must be   cases ×   runs per case =  . |
| `src/lib/build/evalHarness.ts` | 308 | run | none | when run by hand |
| `src/lib/build/evalHarness.ts` | 378 | runs | none | CI gate: where it runs, when, and its rule. |
| `src/lib/build/evalHarness.ts` | 379 | runs | none | CI gate: where it runs. |
| `src/lib/build/evalHarness.ts` | 380 | runs | none | Runs in:   characters max |
| `src/lib/build/evalHarness.ts` | 381 | runs | none | CI gate: when it runs. |
| `src/lib/build/evalHarness.ts` | 388 | runs | none | Runs: 1 to |
| `src/lib/build/evalHarness.ts` | 528 | runs | none | Runs per case: 1 to |
| `src/lib/build/evidenceKinds.ts` | 13 | run | none | Test run output |
| `src/lib/build/evidenceKinds.ts` | 51 | runs | none | Runs is a whole number from 1. |
| `src/lib/build/gallery.ts` | 304 | completeness | none | id, creator_id, slug, title, outcome, shape, status, made_for, made_with, live_url, repo_url, hero_node_id, co |
| `src/lib/build/gallery.ts` | 691 | completeness | none | and(shape.eq. ,completeness.gte. ) |
| `src/lib/build/gallery.ts` | 846 | completeness | none | id, status, shape, completeness, last_confirmed_at |
| `src/lib/build/gallery.ts` | 879 | reproductions | none | getFeaturedBuild (reproductions) |
| `src/lib/build/gallery.ts` | 1298 | maker | none | maker:profiles!builds_creator_id_fkey(username, display_name) |
| `src/lib/build/galleryRanges.ts` | 9 | reproductions | none | Reproductions |
| `src/lib/build/graph.ts` | 1684 | runs | none | Only a step that repeats until a condition is met can be used before it runs. |
| `src/lib/build/graph.ts` | 1757 | runs | none | Only an agent or a team has a way it runs. |
| `src/lib/build/graph.ts` | 1768 | run | none | That is not a way to run. |
| `src/lib/build/graph.ts` | 2079 | run | none | Only a runtime step has a cost to run. |
| `src/lib/build/graph.ts` | 2126 | ran | none | Only an agent names what ran it. |
| `src/lib/build/graph.ts` | 2165 | run | none | Only a prompt, an agent or code has a model that was run. |
| `src/lib/build/graph.ts` | 2454 | runs | none | Runs: whole numbers, 0 to 10,000 |
| `src/lib/build/graph.ts` | 2464 | runs | none | Runs:   max |
| `src/lib/build/graph.ts` | 2468 | runs | none | Runs: whole numbers, 0 to 10,000 |
| `src/lib/build/graph.ts` | 2542 | runs | none | Only a check has runs. |
| `src/lib/build/graph.ts` | 3410 | runs | none | That is not where a server runs. |
| `src/lib/build/harnessMap.ts` | 68 | run | none | run Claude Code in a container |
| `src/lib/build/harnessMap.ts` | 68 | run | none | run Claude Code in a virtual machine |
| `src/lib/build/helpers.ts` | 172 | run | none | Helpers cut about   tokens a run |
| `src/lib/build/imports.ts` | 81 | published | none | That build is published, and the connector only adds to drafts. Choose a draft, or omit |
| `src/lib/build/layers.ts` | 88 | run | none | Run it |
| `src/lib/build/making.ts` | 181 | run | none | The figure is from the run or the maker. |
| `src/lib/build/making.ts` | 181 | maker | none | The figure is from the run or the maker. |
| `src/lib/build/making.ts` | 373 | runs | none | The map runs horizontally or vertically. |
| `src/lib/build/mapFile.ts` | 138 | level | `MAP_FILE_COPY` | Two-way  : its ends slid level. |
| `src/lib/build/mapFile.ts` | 732 | run | none | ### What can run at the same time |
| `src/lib/build/mapFile.ts` | 733 | ran | none | This build is large, so only tiles from sessions that ran side by side are listed, with every pair of sessions |
| `src/lib/build/mapFile.ts` | 734 | run | none | No two tiles here can run at the same time, so the map has no two-way arrows. |
| `src/lib/build/mapFile.ts` | 750 | levels | none | 8. Optional box settings: 'Stack', 'Across', 'Grid 2' or 'Grid 3'; 'notes left' or 'notes right'; 'indent N' ( |
| `src/lib/build/mapFile.ts` | 753 | run | none | 11. '## Two-way' lists pairs as '1 <-> 4', or 'S1 <-> S2' for two sessions. Use only pairs from \"What can run |
| `src/lib/build/mapInside.ts` | 39 | level | `MAP_INSIDE_COPY` | indented to level  . |
| `src/lib/build/mapInside.ts` | 40 | level | `MAP_INSIDE_COPY` | indented to level  . |
| `src/lib/build/mapInside.ts` | 42 | levels | `MAP_INSIDE_COPY` | Tiles indent   levels at most. |
| `src/lib/build/mapInside.ts` | 43 | level | `MAP_INSIDE_COPY` | A tile goes at most one level under the tile above it. |
| `src/lib/build/mapInside.ts` | 206 | runs | none | Runs |
| `src/lib/build/mapInside.ts` | 214 | runs | none | Runs |
| `src/lib/build/mapLines.ts` | 26 | runs | `MAP_LINES_COPY` | The line already runs there. |
| `src/lib/build/mapLines.ts` | 27 | run | `MAP_LINES_COPY` | The line can't run through that gutter. |
| `src/lib/build/mapLines.ts` | 28 | runs | `MAP_LINES_COPY` | The line runs where the map routes it. |
| `src/lib/build/mapLines.ts` | 542 | run | none | 0 && crossingsIfBefore(run, placed[at - 1]) |
| `src/lib/build/mapOrder.ts` | 47 | level | `MAP_ORDER_COPY` | They can't be level without breaking the order. |
| `src/lib/build/mapOrder.ts` | 48 | level | `MAP_ORDER_COPY` | These two aren't level any more. |
| `src/lib/build/modelRun.ts` | 54 | run | `RUN_COPY` | How it was run |
| `src/lib/build/modelRun.ts` | 111 | runs | none | That is not a place a model runs. |
| `src/lib/build/pipelineFields.ts` | 138 | run | none | From the run |
| `src/lib/build/pipelineFields.ts` | 138 | maker | none | Maker's figure |
| `src/lib/build/pipelineSetup.ts` | 49 | run | none | Also run a keyword search over the same items. |
| `src/lib/build/pipelineSetup.ts` | 78 | maker | none | Read the failures first. The maker found: ${types.map((type) => |
| `src/lib/build/pipelineSetup.ts` | 81 | run | none | Run each case   times. Treat mixed results as flaky and read them before trusting a score. |
| `src/lib/build/pipelineSetup.ts` | 81 | score | none | Run each case   times. Treat mixed results as flaky and read them before trusting a score. |
| `src/lib/build/pipelineSetup.ts` | 104 | run | none | Newest run:  , ${c?.casesPerRun && c.runsPerCase ? runsOfCasesLine(newest.passed, c.casesPerRun, c.runsPerCase |
| `src/lib/build/promptOrigin.ts` | 20 | maker | none | Scheduled by the maker |
| `src/lib/build/promptOrigin.ts` | 28 | maker | none | Typed by the maker |
| `src/lib/build/promptOrigin.ts` | 29 | maker | none | Scheduled by the maker |
| `src/lib/build/promptOrigin.ts` | 73 | maker | none | (sent on the maker's schedule) |
| `src/lib/build/publish.ts` | 44 | publish | none | Give the build a title before you publish it. |
| `src/lib/build/publish.ts` | 53 | published | none | A published build needs a title. |
| `src/lib/build/publish.ts` | 132 | publish | none | To publish,  . |
| `src/lib/build/publishChecklist.ts` | 92 | publish | none | of   ready to publish |
| `src/lib/build/publishChecklist.ts` | 96 | publish | `CHECKLIST_COPY` | Publish checklist |
| `src/lib/build/publishChecklist.ts` | 100 | publish | `CHECKLIST_COPY` | Publish |
| `src/lib/build/publishChecklist.ts` | 109 | published | `CHECKLIST_COPY` | Empty sessions are not published |
| `src/lib/build/publishChecklist.ts` | 210 | publish | none | Complete   to publish |
| `src/lib/build/publishChecklist.ts` | 239 | publish | `CONFIRM_COPY` | Publish  ? |
| `src/lib/build/publishChecklist.ts` | 245 | publish | `CONFIRM_COPY` | Publish |
| `src/lib/build/publishChecklist.ts` | 297 | published | none | Published |
| `src/lib/build/publishChecklist.ts` | 299 | published | none | Published today |
| `src/lib/build/publishChecklist.ts` | 300 | published | none | Published yesterday |
| `src/lib/build/publishChecklist.ts` | 301 | published | none | Published   days ago |
| `src/lib/build/publishChecklist.ts` | 303 | published | none | Published |
| `src/lib/build/publishChecklist.ts` | 303 | published | none | Published |
| `src/lib/build/readerFacts.ts` | 66 | run | none | Sample run |
| `src/lib/build/readerFacts.ts` | 76 | evidence | none | Evidence |
| `src/lib/build/readerFacts.ts` | 112 | run | none | Run instructions |
| `src/lib/build/readerSteps.ts` | 541 | maker | none | · typed in by the maker |
| `src/lib/build/readerSteps.ts` | 697 | runs | none | runs by itself · last run |
| `src/lib/build/readerSteps.ts` | 697 | run | none | runs by itself · last run |
| `src/lib/build/readerSteps.ts` | 923 | run | none | a run |
| `src/lib/build/readerSteps.ts` | 926 | runs | none | How it runs |
| `src/lib/build/rebuild.ts` | 181 | publish | none | A rebuild has to change something. Adjust a part, add one, or remove one — then publish. |
| `src/lib/build/runs.ts` | 78 | runs | none | getRunsOfMyBuilds (runs) |
| `src/lib/build/runsFrom.ts` | 150 | runs | none | Runs when |
| `src/lib/build/runtimeFolder.ts` | 86 | run | none | # Run it |
| `src/lib/build/sessionAccess.ts` | 10 | maker | none | The maker's machine |
| `src/lib/build/sessionAccess.ts` | 21 | run | none | run the app |
| `src/lib/build/sessionFacts.ts` | 202 | ran | none | Where it ran is the maker's machine, a remote environment or a cloud sandbox. |
| `src/lib/build/sessionFacts.ts` | 202 | maker | none | Where it ran is the maker's machine, a remote environment or a cloud sandbox. |
| `src/lib/build/sessionFacts.ts` | 215 | ran | none | At most   sessions ran at the same time. |
| `src/lib/build/sessionFacts.ts` | 225 | runs | `FACTS_COPY` | Later runs cost less, because the start is reused. |
| `src/lib/build/sessionFacts.ts` | 226 | ran | `FACTS_COPY` | Ran in the background |
| `src/lib/build/sessionMap.ts` | 62 | runs | none | runs after |
| `src/lib/build/sessionMap.ts` | 124 | runs | none | runs after |
| `src/lib/build/setup.ts` | 42 | runs | none | Before a tool runs |
| `src/lib/build/setup.ts` | 43 | runs | none | After a tool runs |
| `src/lib/build/setup.ts` | 132 | maker | none | Written by the maker |
| `src/lib/build/setupPrompt.ts` | 89 | run | none | Run commands directly on the host, with no sandbox |
| `src/lib/build/setupPrompt.ts` | 89 | run | none | Run commands in a container |
| `src/lib/build/setupPrompt.ts` | 89 | run | none | Run commands in a virtual machine |
| `src/lib/build/setupPrompt.ts` | 89 | run | none | Run it in the vendor's cloud |
| `src/lib/build/setupPrompt.ts` | 170 | run | none | run with |
| `src/lib/build/setupPrompt.ts` | 173 | maker | none | The maker reports it also works with  . |
| `src/lib/build/setupPrompt.ts` | 187 | run | none | Run it . |
| `src/lib/build/setupPrompt.ts` | 242 | runs | none | Add a hook that runs \' \'  ${entry?.hooks ? |
| `src/lib/build/setupPrompt.ts` | 338 | run | none | Run it all the time as a background service${channels.length > 0 ? |
| `src/lib/build/setupPrompt.ts` | 340 | run | none | Run it on a schedule${detail ? |
| `src/lib/build/setupPrompt.ts` | 342 | run | none | Run it when  ${channels.filter((name) => !detail.includes(name)).length > 0 ? |
| `src/lib/build/setupPrompt.ts` | 346 | run | none | Run it again until  . |
| `src/lib/build/setupPrompt.ts` | 348 | run | none | Run   at the same time. |
| `src/lib/build/setupPrompt.ts` | 350 | maker | none | Work towards the goal the maker set${detail ? |
| `src/lib/build/setupPrompt.ts` | 352 | run | none | Run it from a script. |
| `src/lib/build/setupPrompt.ts` | 485 | maker | none | the maker |
| `src/lib/build/setupPrompt.ts` | 517 | runs | none | It runs in:  . |
| `src/lib/build/shareMeta.ts` | 42 | maker | none | a maker |
| `src/lib/build/shareMeta.ts` | 43 | reproduced | none | A build by  , reproduced    . |
| `src/lib/build/signals.ts` | 766 | run | none | add the prompt, configuration or artefact someone would run |
| `src/lib/build/signals.ts` | 771 | evidence | none | add one piece of evidence, such as a result, a screenshot or an eval run |
| `src/lib/build/signals.ts` | 771 | run | none | add one piece of evidence, such as a result, a screenshot or an eval run |
| `src/lib/build/signals.ts` | 783 | run | none | add what it costs to run |
| `src/lib/build/signals.ts` | 799 | run | none | add the comparison table or eval run the finding rests on |
| `src/lib/build/sourceTiles.ts` | 116 | maker | none | Maker's existing repository |
| `src/lib/build/sourceTiles.ts` | 124 | ran | none | Ran as a tool or MCP server |
| `src/lib/build/sourceTiles.ts` | 404 | run | none | Run instructions |
| `src/lib/build/teamFields.ts` | 220 | published | `RULES_COPY` | Published guidance its instructions follow |
| `src/lib/build/teamFields.ts` | 260 | maker | none | The maker |
| `src/lib/build/teamFields.ts` | 350 | maker | `WORKSPACE_COPY` | The maker |
| `src/lib/build/teamFields.ts` | 392 | run | `EXAMPLE_COPY` | Example run |
| `src/lib/build/teamFields.ts` | 393 | run | `EXAMPLE_COPY` | Example run · |
| `src/lib/build/teamFields.ts` | 394 | maker | `EXAMPLE_COPY` | Entered by the maker, not recorded from a run. |
| `src/lib/build/teamFields.ts` | 394 | run | `EXAMPLE_COPY` | Entered by the maker, not recorded from a run. |
| `src/lib/build/teamFields.ts` | 404 | run | `EXAMPLE_COPY` | An example run has   to   steps. |
| `src/lib/build/teamFields.ts` | 507 | maker | none | Whoever merges is the maker or an agent in this team. |
| `src/lib/build/teamFields.ts` | 508 | run | none | Each step of the example run is one of this team's agents. |
| `src/lib/build/tileExtras.ts` | 231 | maker | none | Acts as the maker |
| `src/lib/build/tileExtras.ts` | 260 | maker | none | Maker |
| `src/lib/build/tileExtras.ts` | 410 | evidence | none | Evidence is a recording, a video, a measurement, test output or a link. |
| `src/lib/build/tileExtras.ts` | 457 | runs | none | Where it runs |
| `src/lib/build/tileLines.ts` | 44 | run | none | Last run   -/.test(day) ? |
| `src/lib/build/tileSections.ts` | 159 | run | none | How it was run |
| `src/lib/build/tileSections.ts` | 160 | run | none | How it was run |
| `src/lib/build/tileSections.ts` | 166 | runs | none | Runs when |
| `src/lib/build/tileSections.ts` | 206 | runs | none | Runs when |
| `src/lib/build/tileSections.ts` | 213 | run | none | Time, tokens and cost of each run |
| `src/lib/build/tileSections.ts` | 219 | run | none | How it was run |
| `src/lib/build/tileSections.ts` | 219 | ran | none | Where the model ran, and its size |
| `src/lib/build/tileSections.ts` | 279 | runs | none | Runs |
| `src/lib/build/tileSections.ts` | 291 | run | none | Last run date |
| `src/lib/build/tileSections.ts` | 296 | maker | none | Maker, user or client |
| `src/lib/build/tileSections.ts` | 308 | evidence | none | Evidence |
| `src/lib/build/tileSections.ts` | 310 | evidence | none | Evidence |
| `src/lib/build/tileSections.ts` | 361 | published | none | On the published page |
| `src/lib/build/tileSections.ts` | 369 | ran | none | Where it ran |
| `src/lib/build/tileSections.ts` | 372 | maker | none | Read only, read and write, or acts as the maker |
| `src/lib/build/tileSections.ts` | 397 | runs | none | How it runs |
| `src/lib/build/tileSections.ts` | 399 | runs | none | Stored between runs, and where |
| `src/lib/build/tileSections.ts` | 402 | run | none | Steps, budget, run time, prohibited actions |
| `src/lib/build/tileSections.ts` | 404 | run | none | Sample run |
| `src/lib/build/tileSections.ts` | 404 | run | none | Transcript or trace of one run |
| `src/lib/build/tileSections.ts` | 548 | run | none | Run instructions |
| `src/lib/build/tileSections.ts` | 554 | ran | none | The harness the session ran in, and the model |
| `src/lib/build/tileSections.ts` | 555 | ran | none | The day the session ran |
| `src/lib/build/tileSections.ts` | 557 | ran | none | What it cost, how many tokens, whether it ran in the background |
| `src/lib/build/tileSections.ts` | 560 | ran | none | Ran in the background |
| `src/lib/build/tileSections.ts` | 564 | ran | none | The sessions it ran beside |
| `src/lib/build/tileSections.ts` | 652 | runs | none | runs in the app |
| `src/lib/build/trustBoundary.ts` | 70 | maker | none | acts as the maker |
| `src/lib/build/trustBoundary.ts` | 116 | maker | none | acts as the maker |
| `src/lib/build/whereNext.ts` | 80 | completeness | none | and(shape.eq. ,completeness.gte. ) |
| `src/lib/build/whereNext.ts` | 175 | maker | none | getWhereNext (maker) |
| `src/lib/build/whereNext.ts` | 277 | runs | none | getWhereNextForViewer (runs) |
| `src/lib/build/whereNext.ts` | 340 | run | none | getWhereNextForViewer (already run) |
| `src/lib/canvas-templates.ts` | 269 | run | none | Run 1 |
| `src/lib/canvas-templates.ts` | 270 | run | none | Output from first run... |
| `src/lib/canvas-templates.ts` | 278 | run | none | Run 2 |
| `src/lib/canvas-templates.ts` | 279 | run | none | Output from second run... |
| `src/lib/canvas-templates.ts` | 287 | run | none | Run 3 |
| `src/lib/canvas-templates.ts` | 288 | run | none | Output from third run... |
| `src/lib/canvas-templates.ts` | 879 | run | none | Run  . |
| `src/lib/canvas-templates.ts` | 880 | run | none | Output from run  ... |
| `src/lib/classify/derive.ts` | 515 | runs | none | An agent runs on a schedule or an event, but nothing shows it ran. Add a result or a check. |
| `src/lib/classify/derive.ts` | 515 | ran | none | An agent runs on a schedule or an event, but nothing shows it ran. Add a result or a check. |
| `src/lib/classify/derive.ts` | 518 | run | none | A tool names a paid plan, but no cost is given. What does it cost to run? |
| `src/lib/classify/taxonomy.ts` | 66 | run | none | Cost to run |
| `src/lib/content-types.ts` | 42 | challenge | none | A question, debate, challenge, or open thought |
| `src/lib/content-types.ts` | 171 | challenge | none | Challenge |
| `src/lib/content-types.ts` | 307 | challenge | none | Challenge |
| `src/lib/content-types.ts` | 343 | challenge | none | Challenge |
| `src/lib/content-types.ts` | 359 | challenge | none | Challenge |
| `src/lib/content-types.ts` | 359 | challenge | none | Challenge |
| `src/lib/copy/copy.ts` | 43 | runs | none | your runs |
| `src/lib/feed/activity.ts` | 233 | run | none | run: |
| `src/lib/feed/activity.ts` | 233 | run | none | run: |
| `src/lib/messaging/topics.ts` | 58 | topic | none | A topic |
| `src/lib/messaging/topics.ts` | 98 | topic | none | Shared a topic |
| `src/lib/moderation/reports.ts` | 205 | topic | none | Topic: “ ” |
| `src/lib/moderation/reports.ts` | 205 | topics | none | /openbuilds/topics/ |
| `src/lib/moderation/reports.ts` | 206 | topics | none | /openbuilds/topics/ #reply- |
| `src/lib/moderation/reports.ts` | 207 | topic | none | A topic or reply that is no longer there |
| `src/lib/moderation/siteHidden.ts` | 70 | topic | none | A topic |
| `src/lib/moderation/siteHidden.ts` | 72 | topics | none | /openbuilds/topics/ |
| `src/lib/moderation/siteHidden.ts` | 72 | topics | none | /openbuilds/topics/ #reply- |
| `src/lib/notifications/keys.ts` | 23 | published | none | Someone you follow published a build |
| `src/lib/notifications/keys.ts` | 24 | run | none | A build of yours, or one you kept, was run |
| `src/lib/notifications/keys.ts` | 30 | topic | none | Someone replied to your topic or your reply |
| `src/lib/notifications/keys.ts` | 31 | topic | none | Someone replied in a topic you started |
| `src/lib/notifications/keys.ts` | 33 | topic | none | Someone liked your topic or your reply |
| `src/lib/notifications/keys.ts` | 34 | topic | none | Someone started a topic from your build, part, session or step |
| `src/lib/notifications/keys.ts` | 35 | topic | none | Your topic or reply was pinned |
| `src/lib/notifications/resolveTarget.ts` | 87 | published | none | published a new build |
| `src/lib/notifications/resolveTarget.ts` | 88 | ran | none | ran your build |
| `src/lib/notifications/resolveTarget.ts` | 101 | topic | none | replied to your topic |
| `src/lib/notifications/resolveTarget.ts` | 102 | topic | none | replied in your topic |
| `src/lib/notifications/resolveTarget.ts` | 104 | topic | none | liked your topic |
| `src/lib/notifications/resolveTarget.ts` | 106 | topic | none | started a topic from your build |
| `src/lib/openbuilds/attachLabels.ts` | 100 | published | none | Your published builds |
| `src/lib/openbuilds/posts.ts` | 184 | topic | none | You can't start a topic there. |
| `src/lib/openbuilds/posts.ts` | 244 | reward | none | That reward isn't allowed in this space. |
| `src/lib/openbuilds/posts.ts` | 245 | topic | none | Only the author can edit a topic or reply. |
| `src/lib/openbuilds/posts.ts` | 253 | topic | none | Only the topic's author or a moderator can do that. |
| `src/lib/profile/getProfileFeed.ts` | 118 | maker | none | id, build_id, model_used, worked, note, confirmed_at, build:builds!build_reproductions_build_id_fkey(id, slug, |
| `src/lib/profile/getProfileSummary.ts` | 9 | level | none | id, username, display_name, avatar_url, banner_url, bio, website_url, location, follower_count, following_coun |
| `src/lib/profile/settings.ts` | 107 | level | none | Unknown setting for your level. |
| `src/lib/progress/weekly.ts` | 44 | run | none | Run three builds you haven't run before |
| `src/lib/progress/weekly.ts` | 44 | run | none | Run three builds you haven't run before |
| `src/lib/progress/weekly.ts` | 46 | re-confirm | none | Re-confirm one of your stale builds |
| `src/lib/settings/account.ts` | 42 | still works | none | Couldn't load your devices. Sign out everywhere still works. |
| `src/lib/settings/blocks.ts` | 24 | topics | `BLOCK_COPY` | When you block someone, you stop following each other. They can't follow you, message you, reply to you, menti |
| `src/lib/settings/data.ts` | 11 | topics | none | Deleting your account removes your profile, your builds, drafts, topics, replies, comments, likes, follows, sa |
| `src/lib/settings/data.ts` | 11 | topics | none | Deleting your account removes your profile, your builds, drafts, topics, replies, comments, likes, follows, sa |
| `src/lib/settings/notificationPrefs.ts` | 46 | topics | none | Topics and replies |
| `src/lib/settings/notificationPrefs.ts` | 48 | topic | none | Someone replies to your topic or reply |
| `src/lib/settings/notificationPrefs.ts` | 50 | topic | none | Someone likes your topic or reply |
| `src/lib/settings/notificationPrefs.ts` | 52 | topic | none | Someone starts a topic from your build |
| `src/lib/tools/registry.ts` | 471 | runs | none | Muse runs on Muse Spark |
| `src/pages/Admin.tsx` | 441 | price | none | Price |
| `src/pages/Admin.tsx` | 450 | price | none | Price |
| `src/pages/Analytics.tsx` | 34 | challenges | none | Your builds' numbers, this week's challenges and your badges. |
| `src/pages/Analytics.tsx` | 34 | badges | none | Your builds' numbers, this week's challenges and your badges. |
| `src/pages/ApiDocs.tsx` | 28 | topic | none | Filter by topic (e.g. 'Prompt Engineering', 'CI/CD & DevOps') |
| `src/pages/Compose.tsx` | 299 | published | none | Only its creator can edit a build. You can still read it as it was published. |
| `src/pages/ContentEdit.tsx` | 427 | published | none | Rating & engagement actions (live on published post) |
| `src/pages/ContentEdit.tsx` | 529 | donation | none | Donation |
| `src/pages/ContentEdit.tsx` | 534 | price | none | Price (£) |
| `src/pages/PostPreview.tsx` | 98 | price | none | Price must be set for paid content |
| `src/pages/PostPreview.tsx` | 136 | published | none | If you were looking for a draft, it may have been published or deleted. |
| `src/pages/PostPreview.tsx` | 183 | publish | none | Publish Post → |
| `src/pages/PostPreview.tsx` | 192 | publish | none | Before you publish, please complete: |
| `src/pages/PostPreview.tsx` | 270 | published | none | Action buttons are live once published. |
| `src/pages/PostPreview.tsx` | 352 | publish | none | Publish |
| `src/pages/PublishMetadata.tsx` | 263 | publish | none | publish reference notification failed |
| `src/pages/PublishMetadata.tsx` | 274 | publish | none | PublishMetadata publish failed |
| `src/pages/PublishMetadata.tsx` | 276 | publish | none | Could not publish |
| `src/pages/PublishMetadata.tsx` | 301 | publish | none | Publish:   · |
| `src/pages/PublishMetadata.tsx` | 310 | publish | none | Publish blueprint |
| `src/pages/PublishMetadata.tsx` | 311 | publishing | none | Finalise metadata before publishing. |
| `src/pages/PublishMetadata.tsx` | 312 | publish | none | /publish/ |
| `src/pages/PublishMetadata.tsx` | 349 | publish | none | Publish blueprint |
| `src/pages/PublishMetadata.tsx` | 350 | publishing | none | Finalise metadata before publishing. |
| `src/pages/PublishMetadata.tsx` | 351 | publish | none | /publish/ |
| `src/pages/PublishMetadata.tsx` | 373 | publish | none | Publish blueprint |
| `src/pages/PublishMetadata.tsx` | 374 | publishing | none | Finalise metadata before publishing. |
| `src/pages/PublishMetadata.tsx` | 375 | publish | none | /publish/ |
| `src/pages/PublishMetadata.tsx` | 379 | publish | none | Not yours to publish |
| `src/pages/PublishMetadata.tsx` | 432 | publishing | none | Finalise metadata before publishing. |
| `src/pages/PublishMetadata.tsx` | 433 | publish | none | /publish/ |
| `src/pages/PublishMetadata.tsx` | 446 | publish | none | Publish |
| `src/pages/Upload.tsx` | 79 | evidence | none | Evidence |
| `src/pages/Upload.tsx` | 109 | level | none | Select a difficulty level |
| `src/pages/Upload.tsx` | 115 | price | none | Minimum price is £1 |
| `src/pages/Upload.tsx` | 1511 | publishing | none | Add a title before publishing. |
| `src/pages/Upload.tsx` | 1517 | publishing | none | Could not save draft before publishing |
| `src/pages/Upload.tsx` | 1525 | publish | none | /publish/ |
| `src/pages/Upload.tsx` | 1527 | publish | none | Could not prepare publish |
| `src/pages/Upload.tsx` | 1893 | donation | none | Blogs are always free. You can add a donation button. |
| `src/pages/Upload.tsx` | 1897 | donation | none | Donation button |
| `src/pages/Upload.tsx` | 1898 | tip | none | Add a tip button so readers can support your work |
| `src/pages/Upload.tsx` | 2471 | price | none | Paid (fixed price) |
| `src/pages/Upload.tsx` | 2472 | price | none | Set a price in GBP |
| `src/pages/Upload.tsx` | 2500 | donation | none | Donation button |
| `src/pages/Upload.tsx` | 2501 | tip | none | Add a tip button so readers can support your work |
| `src/pages/Upload.tsx` | 2719 | publishing | none | Publishing… |
| `src/pages/Upload.tsx` | 2719 | publish | none | Publish |
| `src/pages/site/activity/activityModel.ts` | 53 | published | none | Published |
| `src/pages/site/activity/activityModel.ts` | 58 | runs | none | Runs |
| `src/pages/site/activity/activityModel.ts` | 64 | published | none | Published |
| `src/pages/site/activity/activityModel.ts` | 156 | ran | none | ran your build |
| `src/pages/site/activity/activityModel.ts` | 162 | published | none | published a new build |
| `src/pages/site/activity/activityModel.ts` | 172 | ran | none | ran your build and it worked |
| `src/pages/site/activity/activityModel.ts` | 173 | ran | none | ran your build and it did not work |
| `src/pages/site/activity/activityModel.ts` | 176 | published | none | published a new build |
| `src/pages/site/build/BreakageBody.tsx` | 77 | topic | none | Start a topic: |
| `src/pages/site/build/BreakageBody.tsx` | 154 | topic | none | Start a topic: |
| `src/pages/site/build/BuildPage.tsx` | 1124 | maker | none | Maker |
| `src/pages/site/build/BuildSteps.tsx` | 180 | runs | none | set it up · the   then runs by itself |
| `src/pages/site/build/BuildSteps.tsx` | 180 | runs | none | the   runs by itself |
| `src/pages/site/build/BuildSteps.tsx` | 1492 | run | none | run: |
| `src/pages/site/build/BuildSteps.tsx` | 1709 | run | none | drawRun(run)) : |
| `src/pages/site/build/BuildView.tsx` | 258 | anatomy | none | Anatomy |
| `src/pages/site/build/BuildView.tsx` | 319 | anatomy | none | Anatomy |
| `src/pages/site/build/BuildView.tsx` | 323 | anatomy | none | Show the full anatomy |
| `src/pages/site/build/BuildView.tsx` | 713 | maker | none | Maker |
| `src/pages/site/build/BuildView.tsx` | 717 | published | none | · published |
| `src/pages/site/build/BuildView.tsx` | 717 | published | none | published |
| `src/pages/site/build/BuildView.tsx` | 800 | completeness | none | Completeness |
| `src/pages/site/build/BuildView.tsx` | 801 | completeness | none | Completeness |
| `src/pages/site/build/BuildView.tsx` | 807 | completeness | none | Completeness |
| `src/pages/site/build/PhoneBuild.tsx` | 93 | published | none | published |
| `src/pages/site/build/PhoneBuild.tsx` | 99 | maker | none | Maker |
| `src/pages/site/build/PhoneBuild.tsx` | 362 | completeness | none | Completeness |
| `src/pages/site/build/PhoneBuild.tsx` | 363 | completeness | none | Completeness |
| `src/pages/site/build/PhoneBuild.tsx` | 369 | completeness | none | Completeness |
| `src/pages/site/build/RunBody.tsx` | 297 | run | none | Run it yourself |
| `src/pages/site/build/RunBody.tsx` | 307 | run | none | Run it yourself |
| `src/pages/site/build/RunBody.tsx` | 309 | runs | none | Nothing in this build is runnable yet: none of its parts is one a reader copies and runs. |
| `src/pages/site/build/RunBody.tsx` | 315 | run | none | Run it yourself |
| `src/pages/site/build/RunBody.tsx` | 412 | anatomy | none | in the anatomy |
| `src/pages/site/build/RunBody.tsx` | 439 | anatomy | none | in the anatomy → |
| `src/pages/site/build/RunDialog.tsx` | 121 | ran | none | You ran your own build |
| `src/pages/site/build/RunDialog.tsx` | 121 | ran | none | You ran this build |
| `src/pages/site/build/RunDialog.tsx` | 183 | still works | none | It still works |
| `src/pages/site/build/buildModel.ts` | 55 | anatomy | none | Anatomy |
| `src/pages/site/build/buildModel.ts` | 57 | run | none | Run it yourself |
| `src/pages/site/build/buildModel.ts` | 332 | ran | none | ran it |
| `src/pages/site/builds/BuildsFiltersView.tsx` | 36 | proof | none | Proof |
| `src/pages/site/builds/BuildsMapsView.tsx` | 274 | maker | none | ${card.maker ? |
| `src/pages/site/builds/BuildsMapsView.tsx` | 307 | maker | none | ${card.maker ? |
| `src/pages/site/builds/BuildsTableView.tsx` | 76 | reproductions | none | Reproductions |
| `src/pages/site/builds/BuildsTableView.tsx` | 78 | runs | none | Runs, 12 weeks |
| `src/pages/site/builds/BuildsTableView.tsx` | 81 | run | none | Cost to run |
| `src/pages/site/builds/BuildsTableView.tsx` | 97 | published | none | Published |
| `src/pages/site/builds/BuildsTableView.tsx` | 593 | proof | none | Proof |
| `src/pages/site/builds/buildsModel.ts` | 192 | proof | none | Proof |
| `src/pages/site/builds/buildsModel.ts` | 194 | proof | none | Proof |
| `src/pages/site/builds/buildsModel.ts` | 202 | topic | none | Has a still-open topic |
| `src/pages/site/builds/buildsModel.ts` | 598 | proof | none | Proof |
| `src/pages/site/builds/buildsModel.ts` | 602 | proof | none | Proof |
| `src/pages/site/builds/buildsModel.ts` | 736 | reproduced | none | Reproduced |
| `src/pages/site/compose/AddAgentDialog.tsx` | 59 | run | `AGENT_DIALOG_COPY` | Steps, budget, run time, prohibited actions |
| `src/pages/site/compose/AddAgentDialog.tsx` | 64 | run | `AGENT_DIALOG_COPY` | Sample run |
| `src/pages/site/compose/AddAgentDialog.tsx` | 65 | run | `AGENT_DIALOG_COPY` | Transcript or trace of one run |
| `src/pages/site/compose/AddAgentDialog.tsx` | 72 | runs | `AGENT_DIALOG_COPY` | Stored between runs, and where |
| `src/pages/site/compose/AddCheckDialog.tsx` | 58 | runs | `CHECK_DIALOG_COPY` | Runs |
| `src/pages/site/compose/AddCheckDialog.tsx` | 68 | run | `CHECK_DIALOG_COPY` | Last run date |
| `src/pages/site/compose/AddCheckDialog.tsx` | 74 | maker | `CHECK_DIALOG_COPY` | Maker, user or client |
| `src/pages/site/compose/AddCheckDialog.tsx` | 82 | evidence | `CHECK_DIALOG_COPY` | Evidence |
| `src/pages/site/compose/AddCheckDialog.tsx` | 84 | evidence | `CHECK_DIALOG_COPY` | Evidence URL |
| `src/pages/site/compose/AddCheckDialog.tsx` | 177 | runs | none | Runs |
| `src/pages/site/compose/AddRepoDialog.tsx` | 97 | run | `REPO_DIALOG_COPY` | Run instructions |
| `src/pages/site/compose/AddRetrievalDialog.tsx` | 133 | run | none | From the run |
| `src/pages/site/compose/AddRetrievalDialog.tsx` | 133 | maker | none | Maker's figure |
| `src/pages/site/compose/AddToolDialog.tsx` | 45 | maker | `TOOL_DIALOG_COPY` | Read only, read and write, or acts as the maker |
| `src/pages/site/compose/AgentSetupFields.tsx` | 67 | runs | `AGENT_SETUP_COPY` | Stored between runs |
| `src/pages/site/compose/CheckCasesField.tsx` | 34 | runs | `CASES_COPY` | Across runs |
| `src/pages/site/compose/ComposePage.tsx` | 343 | publish | none | [Compose] publish failed |
| `src/pages/site/compose/ComposePage.tsx` | 344 | publish | none | Couldn't publish the build. Try again. |
| `src/pages/site/compose/ComposeView.tsx` | 472 | published | none | Published |
| `src/pages/site/compose/ComposeView.tsx` | 484 | published | none | Published |
| `src/pages/site/compose/ComposeView.tsx` | 484 | publishing | none | Publishing… |
| `src/pages/site/compose/ComposeView.tsx` | 484 | publish | none | Publish |
| `src/pages/site/compose/CostFields.tsx` | 20 | run | none | Each run |
| `src/pages/site/compose/CostFields.tsx` | 122 | run | none | From the run |
| `src/pages/site/compose/CostFields.tsx` | 122 | maker | none | Maker's figure |
| `src/pages/site/compose/DecisionFields.tsx` | 120 | levels | `DECISION_COPY` | Levels |
| `src/pages/site/compose/DecisionFields.tsx` | 122 | level | `DECISION_COPY` | Add a level |
| `src/pages/site/compose/DecisionFields.tsx` | 148 | maker | `DECISION_COPY` | Where the maker says it performs badly, one per line, up to 5 |
| `src/pages/site/compose/DecisionFields.tsx` | 263 | levels | none | Levels of question  , lowest to highest |
| `src/pages/site/compose/DecisionFields.tsx` | 267 | level | none | Level |
| `src/pages/site/compose/DecisionFields.tsx` | 268 | level | none | Remove level |
| `src/pages/site/compose/DecisionFields.tsx` | 473 | run | none | From the run |
| `src/pages/site/compose/DecisionFields.tsx` | 473 | maker | none | Maker's figure |
| `src/pages/site/compose/DeploymentDialog.tsx` | 171 | maker | none | the maker |
| `src/pages/site/compose/DeploymentDialog.tsx` | 187 | runs | none | Starts runs |
| `src/pages/site/compose/DeploymentDialog.tsx` | 205 | runs | none | Test runs are tagged apart from real users |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 109 | runs | `EVAL_COPY` | A control, one thing varied, runs per arm |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 113 | runs | `EVAL_COPY` | Runs per arm |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 114 | run | `EVAL_COPY` | Each run in a fresh context |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 185 | run | none | From the run |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 185 | maker | none | Maker's figure |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 214 | evidence | none | Evidence for row |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 280 | runs | none | runs per arm |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 287 | runs | none | to   runs per arm |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 429 | runs | none | Where the gate runs |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 430 | runs | none | When the gate runs |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 430 | runs | none | When it runs |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 436 | runs | none | Runs per check |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 437 | runs | none | runs |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 446 | run | none | Cost per gate run, dollars |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 451 | run | none | e.g. Fail on any regression, one run |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 490 | runs | none | Runs per case |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 490 | runs | none | 1 to  . Answers vary between runs |
| `src/pages/site/compose/EvalHarnessFields.tsx` | 491 | runs | none | Runs per case |
| `src/pages/site/compose/EvidenceControl.tsx` | 22 | evidence | `EVIDENCE_COPY` | Kind of evidence |
| `src/pages/site/compose/EvidenceControl.tsx` | 23 | evidence | `EVIDENCE_COPY` | Evidence URL |
| `src/pages/site/compose/EvidenceControl.tsx` | 28 | runs | `EVIDENCE_COPY` | Runs measured |
| `src/pages/site/compose/HelpersField.tsx` | 207 | run | none | Stop the run when |
| `src/pages/site/compose/HelpersField.tsx` | 207 | score | none | Label score, percent |
| `src/pages/site/compose/HelpersField.tsx` | 219 | run | none | On the run |
| `src/pages/site/compose/HelpersField.tsx` | 223 | ran | none | Times it ran |
| `src/pages/site/compose/HelpersField.tsx` | 232 | score | none | Score, 0 to 1 |
| `src/pages/site/compose/HelpersField.tsx` | 234 | run | none | From the run |
| `src/pages/site/compose/HelpersField.tsx` | 234 | maker | none | Maker's figure |
| `src/pages/site/compose/MapLineTools.tsx` | 61 | run | `MAP_LINE_TOOLS_COPY` | This line has no other gutter to run through. |
| `src/pages/site/compose/MapLineTools.tsx` | 75 | level | `MAP_LINE_TOOLS_COPY` | Slide   level with  ? |
| `src/pages/site/compose/MapLineTools.tsx` | 78 | level | `MAP_LINE_TOOLS_COPY` | slid level with  , and a two-way arrow added. |
| `src/pages/site/compose/MapLineTools.tsx` | 81 | ran | `MAP_LINE_TOOLS_COPY` | and   ran side by side. Add a two-way arrow? |
| `src/pages/site/compose/OutsideWarning.tsx` | 18 | run | `OUTSIDE_COPY` | It can use  . Before you run it, check what it's allowed to change. |
| `src/pages/site/compose/PairNote.tsx` | 16 | run | `PAIR_COPY` | doesn't run a model. |
| `src/pages/site/compose/PublishedMenu.tsx` | 25 | published | `PUBLISHED_COPY` | Published build options |
| `src/pages/site/compose/RunsWhenField.tsx` | 20 | runs | `RUNS_WHEN_COPY` | Runs when |
| `src/pages/site/compose/RuntimeFields.tsx` | 175 | run | none | :run: |
| `src/pages/site/compose/SandboxCard.tsx` | 152 | topics | none | Others can start topics from this build |
| `src/pages/site/compose/SandboxCard.tsx` | 153 | topics | none | Off removes the option for everyone else. Existing topics keep their link and credit. |
| `src/pages/site/compose/SandboxCard.tsx` | 177 | topics | none | Topics |
| `src/pages/site/compose/SandboxPage.tsx` | 221 | publish | none | You're offline. Publish when you reconnect. |
| `src/pages/site/compose/SandboxPage.tsx` | 1199 | ran | none | Couldn't save Ran alongside. Try again. |
| `src/pages/site/compose/SandboxView.tsx` | 287 | run | none | Source code written or run |
| `src/pages/site/compose/SandboxView.tsx` | 1344 | published | none | Published |
| `src/pages/site/compose/SandboxView.tsx` | 1344 | publishing | none | Publishing… |
| `src/pages/site/compose/SandboxView.tsx` | 1344 | publish | none | Publish |
| `src/pages/site/compose/SessionDialog.tsx` | 104 | maker | `SESSION_DIALOG_COPY` | Maker's figure |
| `src/pages/site/compose/SessionDialog.tsx` | 105 | run | `SESSION_DIALOG_COPY` | From the run |
| `src/pages/site/compose/SessionDialog.tsx` | 121 | maker | none | Stopped by the maker |
| `src/pages/site/compose/SessionDialog.tsx` | 410 | ran | none | Where it ran |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 48 | ran | `EXTRAS_COPY` | Ran in the background |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 49 | ran | `EXTRAS_COPY` | How long it ran |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 56 | ran | `EXTRAS_COPY` | Ran alongside |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 64 | maker | `EXTRAS_COPY` | Maker's figure |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 65 | run | `EXTRAS_COPY` | From the run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 326 | runs | `RUNS_FIELD_COPY` | Runs |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 328 | run | `RUNS_FIELD_COPY` | Add a run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 333 | run | `RUNS_FIELD_COPY` | Remove run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 335 | run | `RUNS_FIELD_COPY` | Each run: date as 2026-10-12, whole numbers, passed no more than total |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 416 | run | none | of run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 419 | run | none | in run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 423 | run | none | in run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 442 | run | none | Run ID of run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 442 | run | none | Run ID of run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 443 | run | none | What run   changed |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 444 | run | none | Baseline run of run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 444 | run | none | Baseline run of run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 449 | run | none | [key]} in run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 456 | run | none | Cost of run  , dollars |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 459 | run | none | Minutes of run |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 516 | ran | none | Where it ran |
| `src/pages/site/compose/SessionExtrasFields.tsx` | 518 | ran | none | Where it ran |
| `src/pages/site/compose/SetupPromptWindow.tsx` | 63 | maker | none | As the maker set it up |
| `src/pages/site/compose/detailsModel.ts` | 49 | ran | `RUNS_COPY` | How it ran |
| `src/pages/site/compose/detailsModel.ts` | 50 | ran | `RUNS_COPY` | More ways it ran |
| `src/pages/site/compose/detailsModel.ts` | 77 | runs | none | Runs when decides which branch runs. How did it run? says what starts the agent. |
| `src/pages/site/compose/detailsModel.ts` | 77 | runs | none | Runs when decides which branch runs. How did it run? says what starts the agent. |
| `src/pages/site/compose/detailsModel.ts` | 77 | run | none | Runs when decides which branch runs. How did it run? says what starts the agent. |
| `src/pages/site/compose/detailsOptional.tsx` | 430 | runs | none | Where it runs |
| `src/pages/site/compose/editHandlers.ts` | 45 | runs | none | runs: |
| `src/pages/site/compose/editKit.tsx` | 240 | runs | none | Runs when |
| `src/pages/site/compose/editKit.tsx` | 262 | ran | `EDIT_BLOCK_COPY` | Where it ran |
| `src/pages/site/compose/editKit.tsx` | 462 | run | none | How it was run |
| `src/pages/site/compose/libraryWindowModel.ts` | 114 | makers | none | Copied in order, each as a new step with its source. Their makers are credited on the steps. |
| `src/pages/site/compose/modalRecipes.tsx` | 201 | run | none | s foot on Surface, run out to its edges (the sheet |
| `src/pages/site/compose/openRequestCopy.ts` | 13 | topic | `OPEN_REQUEST_COPY` | Say what is missing. It becomes a topic on OpenBuilds when you publish, and you can take it back before then. |
| `src/pages/site/compose/openRequestCopy.ts` | 13 | publish | `OPEN_REQUEST_COPY` | Say what is missing. It becomes a topic on OpenBuilds when you publish, and you can take it back before then. |
| `src/pages/site/compose/openRequestCopy.ts` | 18 | topic | `OPEN_REQUEST_COPY` | A topic is started on OpenBuilds when the build is published. |
| `src/pages/site/compose/openRequestCopy.ts` | 18 | published | `OPEN_REQUEST_COPY` | A topic is started on OpenBuilds when the build is published. |
| `src/pages/site/compose/openRequestCopy.ts` | 22 | topics | none | Your still-open topics didn't send. Try again from the build page. |
| `src/pages/site/compose/phone/PhoneEditor.tsx` | 427 | publishing | none | Publishing… |
| `src/pages/site/compose/phone/PhoneEditor.tsx` | 427 | publish | none | Publish |
| `src/pages/site/compose/phone/PhoneEditor.tsx` | 474 | publish | none | Publish checklist |
| `src/pages/site/compose/phone/PhoneEditor.tsx` | 528 | publish | none | Publish |
| `src/pages/site/compose/phone/phoneEditorModel.ts` | 40 | publish | `PHONE_EDITOR_COPY` | Publish  ? |
| `src/pages/site/compose/sv07Backend.ts` | 61 | ran | none | This session is being continued from a previous conversation that ran out of context. The conversation is summ |
| `src/pages/site/compose/sv07Harness.tsx` | 62 | maker | none | a layout that came back with no maker action (after " ") |
| `src/pages/site/compose/sv07Harness.tsx` | 69 | maker | none | a session's part changed with no maker action (after " ") |
| `src/pages/site/compose/sv07Harness.tsx` | 70 | maker | none | a number changed with no maker action (after " ") |
| `src/pages/site/compose/tileEdits.ts` | 120 | evidence | none | Evidence |
| `src/pages/site/compose/tileEdits.ts` | 344 | run | none | Sample run |
| `src/pages/site/compose/tileEdits.ts` | 435 | run | none | Run instructions |
| `src/pages/site/compose/toolPickerModel.ts` | 36 | runs | `TOOL_PICKER_COPY` | runs prompts by itself. Add it as an agent. |
| `src/pages/site/compose/useComposePrompts.ts` | 680 | run | none | Couldn't save the model run. Try again. |
| `src/pages/site/compose/useComposePrompts.ts` | 682 | runs | none | Couldn't save the runs. Try again. |
| `src/pages/site/compose/useComposePrompts.ts` | 691 | run | none | Couldn't change the run method. Try again. |
| `src/pages/site/drafts/draftsModel.ts` | 58 | topic | none | For @ 's topic |
| `src/pages/site/home/HomeFrame.tsx` | 230 | topics | none | open topics |
| `src/pages/site/home/HomePage.tsx` | 518 | topic | none | Open topic |
| `src/pages/site/home/HomeView.tsx` | 409 | published | none | published |
| `src/pages/site/home/HomeView.tsx` | 411 | published | none | Your published builds |
| `src/pages/site/home/HomeView.tsx` | 580 | ran | none | ran |
| `src/pages/site/home/HomeView.tsx` | 779 | topics | none | open topics |
| `src/pages/site/home/homeModel.ts` | 35 | topics | none | Topics |
| `src/pages/site/home/homeModel.ts` | 199 | topic | none | A topic |
| `src/pages/site/home/homeModel.ts` | 423 | streak | none | day streak |
| `src/pages/site/home/runTopic.ts` | 43 | topic | none | Start a topic from this run |
| `src/pages/site/home/runTopic.ts` | 43 | run | none | Start a topic from this run |
| `src/pages/site/legal/ContactPage.tsx` | 14 | runs | none | Who runs  , how to reach us, and where to manage your data. |
| `src/pages/site/legal/ReportPage.tsx` | 13 | topic | none | How to report a build, a comment, a topic or a reply, how to block someone, and how to appeal a decision. |
| `src/pages/site/legal/RulesPage.tsx` | 14 | reproduced | none | What can be posted on  , what reproduced and rebuilt mean, and what happens when a rule is broken. |
| `src/pages/site/library/LibraryPage.tsx` | 107 | topic | none | Topic |
| `src/pages/site/library/LibraryPage.tsx` | 471 | still works | none | Edited  . Your saved copy is unchanged and still works. |
| `src/pages/site/library/LibraryView.tsx` | 432 | topics | none | Saved topics |
| `src/pages/site/library/LibraryView.tsx` | 435 | topic | none | A topic that is no longer shown |
| `src/pages/site/library/LibraryView.tsx` | 789 | topics | none | Topics to follow |
| `src/pages/site/library/libraryModel.ts` | 27 | topics | none | Topics |
| `src/pages/site/library/libraryModel.ts` | 142 | topic | none | Topic |
| `src/pages/site/library/libraryModel.ts` | 262 | still works | none | its source is gone; your saved copy still works |
| `src/pages/site/openbuilds/NewPostWindow.tsx` | 43 | reward | none | Reward |
| `src/pages/site/openbuilds/OpenBuildsFeedParts.tsx` | 20 | run | none | Post anything, reply with anything. Spaces are made and run by the people in them. |
| `src/pages/site/openbuilds/PhoneReplyBar.tsx` | 52 | published | none | published |
| `src/pages/site/openbuilds/PhoneReplyBar.tsx` | 75 | published | none | Your published builds |
| `src/pages/site/openbuilds/PostPage.tsx` | 160 | topic | none | A topic |
| `src/pages/site/openbuilds/PostPage.tsx` | 265 | topic | none | Topic |
| `src/pages/site/openbuilds/PostPage.tsx` | 391 | topics | none | /openbuilds/topics/ |
| `src/pages/site/openbuilds/SpaceWindow.tsx` | 215 | rewards | none | Allow rewards on posts |
| `src/pages/site/openbuilds/StepTileEditor.tsx` | 79 | ran | none | The lines you ran |
| `src/pages/site/openbuilds/openBuildsSeo.ts` | 19 | topic | none | Start a topic with anything, reply with anything. Spaces are made and run by the people in them. |
| `src/pages/site/openbuilds/openBuildsSeo.ts` | 19 | run | none | Start a topic with anything, reply with anything. Spaces are made and run by the people in them. |
| `src/pages/site/openbuilds/openBuildsSeo.ts` | 29 | topic | none | Topic · |
| `src/pages/site/openbuilds/openBuildsSeo.ts` | 29 | topic | none | A topic on OpenBuilds. |
| `src/pages/site/openbuilds/openBuildsSeo.ts` | 31 | topic | none | A topic on OpenBuilds. |
| `src/pages/site/profile/CustomiseProfile.tsx` | 85 | topics | none | Topics |
| `src/pages/site/profile/profileEntries.ts` | 83 | topic | none | Untitled topic |
| `src/pages/site/profile/profileFeedModel.ts` | 95 | topics | none | Topics |
| `src/pages/site/profile/profileFeedModel.ts` | 136 | topics | none | No topics yet. |
| `src/pages/site/profile/profileFeedModel.ts` | 136 | topic | none | New topic |
| `src/pages/site/profile/profileFeedModel.ts` | 149 | topic | none | Replied to  's topic |
| `src/pages/site/profile/profileFeedModel.ts` | 155 | reproduced | none | Reproduced   ${model ? |
| `src/pages/site/profile/profileModel.ts` | 39 | streak | none | No streak yet |
| `src/pages/site/profile/profileModel.ts` | 40 | streak | none | -day streak |
| `src/pages/site/rebuild/LineagePage.tsx` | 152 | published | none | Every published rebuild of  , and what each one changed. |
| `src/pages/site/rebuild/ReadinessPanel.tsx` | 120 | publishing | none | Publishing… |
| `src/pages/site/rebuild/ReadinessPanel.tsx` | 120 | publish | none | Publish rebuild |
| `src/pages/site/rebuild/ReadinessPanel.tsx` | 148 | publish | none | Publish rebuild |
| `src/pages/site/rebuild/rebuildModel.ts` | 66 | maker | none | a maker |
| `src/pages/site/rebuild/rebuildModel.ts` | 437 | publish | none | Ready to publish |
| `src/pages/site/rebuild/rebuildModel.ts` | 439 | published | none | One thing before it can be published |
| `src/pages/site/rebuild/rebuildModel.ts` | 440 | published | none | things before it can be published |
| `src/pages/site/rebuild/rebuildModel.ts` | 454 | publish | none | Publish once   has  . |
| `src/pages/site/rebuild/rebuildModel.ts` | 455 | publish | none | Publish once this is done:   . |
| `src/pages/site/rebuild/rebuildModel.ts` | 468 | maker | none | Rebuilding  ${source.maker ? |
| `src/pages/site/settings/DataView.tsx` | 39 | topics | none | One file with your profile, builds, drafts, topics, replies, likes, follows, saves, collections, comments, the |
| `src/pages/site/settings/PrivacyView.tsx` | 39 | level | none | Who sees your notes and level |
