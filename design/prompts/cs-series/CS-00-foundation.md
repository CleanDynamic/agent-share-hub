# CS-00 · Foundation: every place a step is drawn, the fixture, the dev page

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** First of the series. Read the README and `CONNECTIVITY.md` (all of it). Look at every picture in `design/reference/connected/`. Pull main. Branch `cs-00-foundation`. Open one pull request titled `CS-00 connected site foundation`.

Nothing a reader sees changes. This prompt finds every place the series will touch and gives every later prompt one fixture and one dev page to show its work on.

## Part 0: plan

The README's audit file and plan.

## Part 1: inventory

Write `design/audits/connected/inventory.md` with one table per question. Every row names a file and the function or component, checked on disk.

1. **Where a step is drawn.** Every component that draws a step, a session or a part as a tile, a row or a card. Start from these and search for more: `BuildList.tsx` (`ListTile`, `StepCard` and the other cards), `StepTile.tsx` (the map's tile), `MapCanvas.tsx`, `src/components/vision/StepStripTiles.tsx` (used by `PostCard.tsx`, `PostView.tsx`, `PostPage.tsx`, `PostStepMenu.tsx`, `LineUpSteps.tsx`), `StepTileEditor.tsx` and `ReplyBox.tsx` in `src/pages/site/openbuilds/`, `BuildSteps.tsx` and `ReaderMap.tsx` on the build page, the Home feed (`src/pages/site/home/`, including `RebuildPost.tsx`), Builds (`src/pages/site/builds/`), Library (`src/pages/site/library/`), Profile, Activity, `src/components/social/Comments.tsx`. For each: what it draws, which recipe it takes its look from, and whether it already uses `tileRecipes.tsx`.
2. **Where a step's key text is drawn.** For each place in table 1, the element that holds a prompt's words, a system prompt's words, an agent's instructions or a manual step's lines.
3. **Where a step opens.** What a click, Enter or a link does on each page: `FullPromptWindow`, `PartWindow`, `Notepad`, a route.
4. **Menus on pieces.** Every menu on a step, session, part or attachment: `TileMenu` and the prompt card's menu in `BuildList.tsx`, `PostStepMenu.tsx`, `AddToDraft.tsx`, the map's session `···`, Library item menus. Their items, in order.
5. **Addresses.** How `#node-<id>` is read on the build page today (find where the hash is resolved), what `#comments` does, and whether anything reads `#session-`, `#part-` or `#comment-`.
6. **Games, money, proof.** Every file and migration CONNECTIVITY.md section 2 lists, and anything else that renders XP, streaks, badges, trophies, bounties, rewards, prices, reproductions, "still works" or a Completeness score. Mark each: UI, data, or both.
7. **Words.** Every on-screen string using a word from CONNECTIVITY.md "Words that are out", with its `*_COPY` constant.

## Part 2: the fixture

`src/dev/fixtures/connected.ts`: the bakery build from `design/reference/connected/source/ProposalShots.tsx.txt`, as `NodeTree[]` plus `Making`, written like `src/dev/fixtures/parts.ts` (its `partsBuild()` is the model). Keep its contents: two parts (Design folded, Build), four sessions with harnesses, models, dates and titles, Session 4's colour, a prompt with a response, settings, context, variables and box titles, a code step with its colour, a check with runs, a tool, a result, and the post document with references to a part, a session and two steps and one picture. Export `connectedBuild()` returning `{ tree, steps, groups, making, post }`.

Put the post's picture in `public/dev/connected/` (render `design/reference/connected/source/bakery-home.html` to a PNG, or draw an SVG of the same layout). Dev only.

Tests: `connectedBuild()` builds its steps and groups without throwing; every reference in the post resolves through `refLookup(refGroups(...))`.

## Part 3: the dev page

`/dev/kit/pages/connected`, registered in `src/pages/dev/KitPages.tsx` like the other entries and guarded the same way (dev only). It draws the fixture with the real components, chosen by `?shot=`:

- `list`: `BuildList` read-only, as `StepTile.tsx` passes no-op handlers, with parts, sessions and colours.
- `post`: `PostThread` in `PostRefsProvider`, page mode.
- `prompt`: `FullPromptWindow` in reader mode for `?open=<id>`.
- `editor`: `FullPromptWindow` in maker mode for `?open=<id>`.
- `part`: `PartWindow` for `?open=<to>`.
- `notepad`: `Notepad` read-only with the prompt's response.

Every later prompt adds its state here and screenshots it into its pull request.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Screenshot each `?shot=` in the dusk theme and attach them to the pull request.
