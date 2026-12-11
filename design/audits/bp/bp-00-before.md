# BP-00 before

Checked against `main` at `ac112e5`, after SW-11a.

## Assumptions

| Premise | Found |
| --- | --- |
| Head is `TitleBlock` and `ThreadHero` in `BuildView.tsx`, `PhoneHead`, `PhoneActions`, `PhonePost` in `PhoneBuild.tsx`; actions are `ActionDock` and `DockItem` | True. `DockItem` is at `BuildView.tsx:464`, `ActionDock` at 565, `TitleBlock` at 669, `ThreadHero` at 727. `Hero` (no thread) also draws `TitleBlock`. |
| Engagement row on the build page is `EngagementRow variant="page"` | True, in `ThreadHero` and `PhonePost`, both `compact`. |
| `PostGroup.tsx` folded by default on a phone through `readPostFold` | True (`PostGroup.tsx:47`, `:97`); `writePostFold` writes `bg-post-fold:<buildId>` to localStorage on every toggle. |
| Breadcrumb is `PageBreadcrumb`, absolute at `PANEL_PAD`; columns start at the panel's own padding | True: `Breadcrumb.tsx:80`, `PANEL_PAD` 16, `CRUMB_BAND` 24. Columns use `PANEL` with `padding: 20`. The baseline pictures show the crumb drawn over the title at 1440 and 1180. |
| The List is `StepsList` rendering `BuildList` read-only, folding through `foldedKeys` from `sessionsOf`; `SessionHead`'s reader form has `onOpenWindow` | True (`BuildSteps.tsx:580`, `:597`; `SessionHead.tsx:127`). |
| What you need is `NeedPanel` / `PhoneNeed` fed by `whatYouNeed` | True (`BuildSteps.tsx:1073`, `PhoneBuild.tsx:277`, `readerSteps.ts:872`). |
| `ReaderSelectionProvider` mounted by `DesktopBuild` only | True (`BuildView.tsx:852`); `StepsList` falls back to its own state on a phone. |
| The Map is `ReaderMap.tsx` drawing `MapCanvas` in reader mode; a click calls `onOpenTile` | True; it goes to `openStep`, which selects and opens the window at every width. |
| Copy for AI calls `stepsMarkdown` or `toMarkdown(toPortable(record))`; Download writes `<slug>.openbuilds.json` | True (`BuildPage.tsx:1243`, `:190`). |

No premise is false. The build page's route in the fake-database walks is `/b2/<slug>`.

## Plan

- Part 1: the fixture moves to `e2e/build-page/` with its tiles nested as SW-02 stores them, a dev shot `?shot=page&build=iht` on the connected dev page, and a vitest test -> verified by: `src/dev/fixtures/iht.test.ts`.
- Part 2: `design/audits/bp/inventory.md`, five tables -> verified by: read against the code.
- Part 3: `e2e/build-page/baseline.spec.ts` films the five states at four widths in both themes into `design/audits/bp/bp-00/` -> verified by: the spec passes, 40 pictures.
- Part 4: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the new spec.
