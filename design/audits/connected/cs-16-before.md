# CS-16 plan

## Assumptions (checked at `20cbafa` on main, 4 December 2026)

- **CS-15 has merged**: yes, #566. Open, and not needed here: #563 (CS-14 remove) and #565 (CS-14b drop what reads it). Their work reached main through #562 and #564 on the same branches, so the open pull requests are stale copies.
- **"The build page's old step list and its pieces"**: CS-02 already removed the old List's components (`StepCard`, `ContainerCard`, `InnerCard`, `ResultCard`, `ChatHead`, `ReaderSessionHead`, `Inputs`, `PasteRow`, `SaveLines`, `MadeFileRow`, `StepHead`). `StepsList` in `src/pages/site/build/BuildSteps.tsx` stays: it is now the wrapper that draws `BuildList` in reader mode, and `BuildView.tsx:809` and `PhoneBuild.tsx:371` use it. What CS-02 left behind: `src/components/build/evalBlocks.tsx` (only the old `BuildSteps.tsx` imported it), `useConfirmed` and `mono` in `BuildSteps.tsx`, and unused imports in `BuildPage.tsx`, `BuildView.tsx`, `PhoneBuild.tsx` and `BuildViewSkeleton.tsx`.
- **"The old `on part n` comment label"**: gone. `partText` is no longer in `Comments.tsx`; `src/lib/social/work.ts:151` gives "on Step 4", "on Session 2", "on Part 1 · Design". The only `partText` left is a local helper in `src/dev/fixtures/build.tsx` that formats a fixture's selected text, not a label.
- **"Menus `PieceMenu` replaced"**: the old menus were replaced in place by CS-05. `PostStepMenu.tsx` is still imported by `PostPage.tsx:46` for strip tiles of an attached build, so it stays and is listed.
- **"Tile markup `StepStripTiles` or others no longer need"**: `StepStripTiles` is still drawn for an attached build (`PostCard.tsx:122`), and `tileBox` is still read by `PostCard.tsx` and `LineUpSteps.tsx`. They stay and are listed.
- **What counts as "left unused by the series"**: an identifier that `tsc -p tsconfig.app.json --noUnusedLocals` reports at HEAD and did not report at `0840014` (the commit before CS-00), and an export that `knip` reports at HEAD and did not report at `0840014`. Barrel re-exports in `src/lib/build/index.ts` and `src/lib/social/index.ts` are public names and stay. Plus every `Dead code seen` entry below that nothing imports.
- `npx tsc --noEmit` checks nothing (`tsconfig.json` has `files: []`, CS-02's report); `npx tsc -p tsconfig.app.json --noEmit` is the check that means something. Both are run.

## Every `Dead code seen` entry from CS-00 to CS-15

| From | Entry | Imported now? | Here |
| --- | --- | --- | --- |
| CS-00 (#543) | none beyond the inventory | | |
| CS-01 (#544) | none | | |
| CS-02 (#545) | `BuildView.tsx`: `Eyebrow`, `Row`, `StripedBarTick` imports; `BuildViewSkeleton.tsx`: `PanelHead`, `rows` | no | removed |
| CS-02 (#545) | `BuildList.tsx`: `HelperChips`, `MenuButton`, `markFor`, `agentEyebrow`, `teamEyebrow`, `firstLines`, `RESPONSE_WORD`, `SESSION_META`, `FLOATING_Z`, `StepTitle`, `NestFoot`, `sessionLabel`, `made` | no | removed |
| CS-02 (#545), CS-06 (#550), CS-08 (#555) | `typeSize.test.ts` fails on `PhoneBuild.tsx` 26px heading; `ux10Migration.test.ts` fails | not dead code | checked in the baseline run, see the report |
| CS-03 (#546), CS-07 (#554), CS-08 (#555) | none | | |
| CS-05 (#549) | `PostReplies.tsx` exports `MENU_Z`, used by `StepTileEditor.tsx` and itself | yes | listed |
| CS-12 (#560) | the older composer's `PublishControl` and `PublishSheet` beside the Publish checklist | yes (`ComposeTopBar.tsx`, `RebuildPage.tsx`) | listed |
| CS-13 (#561) | `confirmedWithin`, `confirmedState`, the `reproductions` range, `within` and `state` params | already removed by CS-14 | none left |
| CS-13 (#561) | `worked_models` column, `works_on_model_counts()` | database | listed for a migration |
| CS-14 (#563) | lamp primitives (`LampDot`, `FramedWork` lit and dim, `PictureLight`, `Figure`'s lamp prop) | yes (`FramedWork.tsx`, `Figure.tsx`, the dev catalogue) | the unused named export `LampDot` removed; the rest listed |
| CS-14 (#563), CS-14b (#565) | `PinKind` `repro_note` | yes (`settings.ts`, `CustomiseProfile.tsx`, e2e stubs) | listed |
| CS-14 (#563) | `AddCheckDialog` and `RunsFields` | yes (`TileEditDialog.tsx`, `SandboxPage.tsx`, `tileEdits.ts`) | listed |
| CS-14 (#563) | the `fakeSupabase` audit allow-list | yes (audit harness) | listed |
| CS-14 (#563) | the hidden `reproduced` notification kind | yes (`notifications/hidden.ts`, `types.ts`, `keys.ts`) | listed |
| CS-14 (#563) | the `/bounties` redirects | yes (`App.tsx`, `retiredRoutes.ts`) | listed: old links still land |
| CS-14 (#563) | `computeCompleteness`'s `score`, `MINIMUM_PUBLISHABLE_SCORE`, the shape weights | `computeCompleteness` yes (`CompletenessPanel.tsx`, `useComposeBuild.ts`); `MINIMUM_PUBLISHABLE_SCORE` already gone | listed |
| CS-14b (#565) | `designFixtures.ts` `reproduction_count`, `last_confirmed_model` | yes (dev data, e2e stubs) | listed |
| CS-15 (#566) | none reported | | |

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: remove what the series left unused (the `tsc` and `knip` difference against `0840014`, `evalBlocks.tsx`, the CS-02 entries); list what is still imported -> verified by: `tsc -p tsconfig.app.json --noUnusedLocals` shows none of them, `npm test`, `npm run lint`.
- Part 2: audits in `design/audits/connected/cs-16-audit.md` with screenshots in `design/audits/connected/cs-16/`: every inventory table 1 place draws the composer's tile and the notepad layer; every link uses `pieceAddress`; contrast of `t.text` and `t.text2` on `t.notepad` and of the tile on the page in both themes; keyboard reach, close and focus return; the CS-15 words test and a search of the built bundle -> verified by: `e2e/audit/cs-16-audit.spec.ts` and `src/lib/theme/notepadContrast.test.ts`.
- Part 3: `e2e/tier2/cs-16-connected.spec.ts`, the six journeys against the dev fixture and a seeded build (the tier 2 PostgREST stub) -> verified by: the Playwright run.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run build`, the Playwright suite.
