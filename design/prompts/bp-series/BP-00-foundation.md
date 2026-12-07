# BP-00 · Foundation: the fixture, the audit and the baseline

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-11 has merged. Read the README, then `design/reference/build-page/` in full: every picture, `outputs/`, `code/build-page.patch` and `fixture/`. Pull main. Branch `bp-00-foundation`. Open one pull request titled `BP-00 foundation`.

Nothing a reader sees changes in this prompt. It puts the example build where every later prompt can draw it, writes down how the page works today, and films the page before the series touches it.

## Part 0: plan

The README's plan file. Under `Assumptions`, check each of these against the code and write what you found:

- The build page's head is `TitleBlock` and `ThreadHero` in `src/pages/site/build/BuildView.tsx` (desktop) and `PhoneHead`, `PhoneActions` and `PhonePost` in `PhoneBuild.tsx` (phone); the actions are `ActionDock` and `DockItem`.
- The engagement row on the build page is `EngagementRow` (`src/components/social/EngagementRow.tsx`) with `variant="page"`.
- The post group is `PostGroup.tsx`, folded by default on a phone through `readPostFold`.
- The breadcrumb is `PageBreadcrumb` (`src/components/shell/Breadcrumb.tsx`), drawn absolutely at `PANEL_PAD`, and the build page's columns (`build-wide-column`, `build-side-column`) start at the panel's own padding.
- The List on the build page is `StepsList` in `BuildSteps.tsx` rendering `BuildList` read-only; sessions are folded through `foldedKeys` from `sessionsOf`; the session head is `SessionHead.tsx`, and its reader form is the branch that has `onOpenWindow`.
- What you need is `NeedPanel` in `BuildSteps.tsx` (desktop) and `PhoneNeed` in `PhoneBuild.tsx`, fed by `whatYouNeed` in `src/lib/build/readerSteps.ts`.
- The shared selection is `ReaderSelectionProvider` in `readerSelection.tsx`, mounted by `DesktopBuild` only.
- The Map is `ReaderMap.tsx` drawing `MapCanvas` in reader mode; a click on a tile calls `onOpenTile`.
- Copy for AI calls `stepsMarkdown` or `toMarkdown(toPortable(record))`; Download calls `downloadPortable` and writes `<slug>.openbuilds.json`.

Each one that is not true after SW-11 is a difference the later prompts must know: write where the thing now lives.

## Part 1: the fixture

1. Move `design/reference/build-page/fixture/build.ts` and `storage.ts` to `e2e/build-page/`. Keep `storage.ts` reading pictures from `design/reference/build-page/pictures/`. Update the fixture to the node shapes SW-02 to SW-05 store (a prompt's tiles sent with it nested in it, built parts under their session), so it draws as SW-11 draws a grouped build. Keep every id, title, text and session fact as they are: the pictures in `design/reference/build-page/` were made from them.
2. Add the fixture to the dev kit as `?shot=build-page&build=iht` beside the CS and SW shots, with the three comments and the four post pictures, drawn with the fake database the dev kit already uses.
3. A vitest test that the fixture loads: 8 sessions in 4 parts, 6 harnesses, 26 tiles, a post of 4 posts, 3 comments.

## Part 2: the audit

`design/audits/bp/inventory.md`, five tables:

1. **The head**, at each of the four widths: every element in order, the file and component, what it does.
2. **The engagement row**: every place `EngagementRow` is drawn on the site, with its variant and which actions show. BP-01 removes it from the build page only; BP-08 hands this table to the interactions series.
3. **Sessions**: every place a session head is drawn (build page, composer, a quote, a post attachment) and which props it gets.
4. **What you need**: each group `whatYouNeed` returns, each row kind, and where each row's steps can be read from.
5. **The Map**: what a click, a double click, Enter and a tap do today, at each width.

## Part 3: the baseline

With the fixture, film the build page before any change: the five states in `design/reference/build-page/desktop/` and `phone/` (top, sessions as they open today, Session 3 open, Step 9 as it shows today, everything open as far as today's page allows), at 1440, 1180, 900 and 390, in both themes, into `design/audits/bp/bp-00/`. Put the Playwright walk in `e2e/build-page/baseline.spec.ts`, run by the `desktop` project.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the new spec.
