# BP-00 inventory: how the build page works today

Written from the code on `main` at `ac112e5` (after SW-11a), for BP-01 to BP-08. Widths follow `BETWEEN` in `useMinWidth.ts`: 1440 is the `full` tier (1280 up), 1180 is `split` (1024 to 1279), 900 is `stacked` (768 to 1023, still the desktop view), 390 is the phone view (under 768, `PhoneBuild.tsx`). The pictures that go with it are in `design/audits/bp/bp-00/`.

## 1. The head

Desktop (1440, 1180, 900) draws `DesktopBuild` in `src/pages/site/build/BuildView.tsx`; the build page's breadcrumb is the frame's `PageBreadcrumb` (`src/components/shell/Breadcrumb.tsx`), drawn absolutely at `PANEL_PAD` (16) over a `CRUMB_BAND` (24), above both columns.

| # | Element, in order | File, component | What it does | 1440 | 1180 | 900 | 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Breadcrumb | `Breadcrumb.tsx`, `PageBreadcrumb` | Links back up the site. Absolute, so the columns' own 20 padding is all that clears it. | yes | yes | yes | no (the phone's top bar) |
| 2 | Title (h1) | `BuildView.tsx` `TitleBlock` (phone: `PhoneBuild.tsx` `PhoneHead`) | The build's title, `WORK_TITLE` on desktop, 26 Sentient on a phone. No fold. | yes | yes | yes | yes |
| 3 | Summary line | `SummaryLine` (phone: inside `PhoneHead`) | Kind and patterns, one line, ellipsis, full text in `title`. | yes | yes | yes | yes, after the byline |
| 4 | Outcome | `TitleBlock` | The build's outcome, 15/20. On a phone only without a post. | yes | yes | yes | only without a post |
| 5 | Credit | `Credit` (phone: `build-credit`) | "Rebuilt from ... by @x", rebuilds only. | rebuild | rebuild | rebuild | rebuild |
| 6 | Rebuild note | `RebuildNote` | The rebuild's own note and change line. | rebuild | rebuild | rebuild | rebuild |
| 7 | Byline | `TitleBlock` `build-author-row` | Avatar, name (link to profile), handle, "posted date", contributors, Follow button (32, 44 on a phone via `size`). | yes | yes | yes | yes, above the summary, Follow 32 |
| 8 | Action group | `ActionDock` (desktop, `build-action-dock`); `PhoneActions` (phone) | Desktop: Rebuild (primary pill), Copy for AI, Download (a menu when a setup file exists, `DownloadMenu`), Lineage, Compare with the original (rebuilds only). To the right of the title, wrapping under it below 1101. Phone: Rebuild full width, a grid of three cells (Copy for AI, Download, Lineage), then a Compare link. | right of title | right of title | under title | full width plus three cells |
| 9 | Engagement row | `ThreadHero` `build-engagement` (phone: `PhonePost`) | `EngagementRow variant="page" compact`: Like, Comment, Save, Share. Only with a post. | yes | yes | yes | yes |
| 10 | Post group | `PostGroup.tsx` | Folds. Open by default on desktop, folded by default on a phone (`readPostFold`, key `bg-post-fold:<buildId>`, written to localStorage). | open | open | open | folded |

The columns: `build-wide-column` (the head, the post, the List) and `build-side-column` (Details at 1024 and up, What you need, Before you send it) are `PANEL` boxes with `padding: 20`. The breadcrumb is not in either column's flow, so the title and the side column's first line start at the panel's own padding, under the crumb's band.

Every Copy for AI press calls `stepsMarkdown(...)` when the page has steps (`BuildPage.tsx:1243`), else `toMarkdown(toPortable(record))`. Download calls `downloadPortable`, which writes `<slug>.openbuilds.json` (`BuildPage.tsx:190`). Lineage is always drawn (`lineageTo` is required).

## 2. The engagement row

`EngagementRow` (`src/components/social/EngagementRow.tsx`, props `variant: "card" | "page"`, `withRebuild`, `compact`, `phoneFeed`, `x`). `TopicEngagementRow` in the same file is the topic variant and is not touched by BP-01.

| Where drawn | File | Variant and props | Actions that show |
| --- | --- | --- | --- |
| Build page, desktop | `BuildView.tsx` `ThreadHero` | `page`, `compact` | Like, Comment, Save, Share. BP-01 removes it. |
| Build page, phone | `PhoneBuild.tsx` `PhonePost` | `page`, `compact` | Like, Comment, Save, Share. BP-01 removes it. |
| Home feed post | `components/gallery/FeedPost.tsx` | `card`, `withRebuild`, `phoneFeed`, `x` | Comment, Rebuild, Like, Save |
| Gallery card (Builds, Profile, Library) | `components/gallery/GalleryCard.tsx` | `card` | Like, Comment, Save |
| Home rebuild post | `pages/site/home/RebuildPost.tsx` | `card`, `withRebuild`, `x` | Comment, Rebuild, Like, Save |
| A post card | `components/post/PostCard.tsx` | `card`, `phoneFeed` | Like, Comment, Save (not on a topic, not when compact) |
| Reblog feed card | `components/reblog/ReblogFeedCard.tsx` | its own `EngagementRow` (a different component of the same name, in that file's folder) | Like, Comment, Reblog, Bookmark, Share |
| Topic | `TopicEngagementRow` | `data-variant="topic"` | Like, Reply, Save |

Like and Save change on the press and the database is asked after; a 401 sends the reader to sign in and back; Save's toast reads "Saved." with an Add to a collection action (`requestAddToCollection`); Share uses the share sheet or copies the link (`siteUrl`, `copyToClipboard`). That logic is inside `EngagementRow` today; BP-01 lifts it into `useSaveAndShare`.

## 3. Sessions

`SessionHead` is `src/pages/site/compose/SessionHead.tsx` (props `SessionHeadProps`, line 106). It is drawn in two places in `src`:

| Where | Caller | Props it gets |
| --- | --- | --- |
| The List: the composer and the build page (reader) | `BuildList.tsx` `SessionRun` (around line 3069) | `session`, `numberDigits`, `phone`, `tiles`, `collapsed`, `controls`, `onToggle`, `first`, `last`, `canMove`, `ops`, `readerExtra`, `onOpenWindow`, `readerMenu`, `editable`, `part`, `onOpenSetup`, `setupEntries`, `onPickApp`, `inBuild`, `onEdit`, `onColour`. In reader mode: `onOpenWindow` (the name opens the session's window, when `props.reader && props.onOpenSession`), `readerMenu` (a `PieceMenu size="session"`), `editable` false, no `ops`, no `canMove`. |
| An arriving import | `compose/arrival.tsx` (line 298) | `phone={false}`, `collapsed={false}`, `onToggle` a no-op, `editable={false}`, `importing`. |

A quote of a session in a comment, and a session shown in a post attachment, do not draw `SessionHead`: `components/social/CommentWork.tsx` and `components/build/PieceView.tsx` / `PartWindow.tsx` draw the session as a piece (its window, `kind: "session"`), with their own heads. The reader's fold is `foldedKeys` in `StepsList` (`BuildSteps.tsx:597`), starting from `session.collapsed` (what the maker left folded), kept for this visit only. The part head is `WorkstreamHead`.

## 4. What you need

`whatYouNeed(steps, tree, making, media)` in `src/lib/build/readerSteps.ts:872` returns `NeedGroup[]`, each `{ key, label, rows, note? }`. Drawn by `NeedPanel` (`BuildSteps.tsx:1073`, desktop side column) and `PhoneNeed` (`PhoneBuild.tsx:277`).

| Group key | Label | Row kinds (`NeedRow.kind`) | Where a row's steps can be read from today |
| --- | --- | --- | --- |
| `tools` | Tools and models | `harness` (one per harness, `model` lists its models), `model` (a harness-less session or an agent's model), `tool` (a tool tile; `extra` for an MCP server), prerequisite (no kind) | Only as text in `detail` / `where` ("Steps 2 and 3"). No ids. A harness row's steps are the prompts of its sessions (`promptNumbersOf`). |
| `files` | Files | `file` | `steps` (links with `id`, `number`, `label`) for a file tile or a file used by steps; `detail` text for the rest; `madeIn` makes "Made in step 2". |
| `runs` | How it starts | none | Text only. |
| `accounts` | Accounts, keys and installs | none | `need.steps` as text. |
| `time` | Time | none | none. |
| (rest) | Other parts | none (rows open `AnatomyDialog` through `onOpenOther`) | The row's id. |

Rows carry no `ids` (the steps that use them) or `sessions` today. BP-05 and BP-06 add them (README Decision 12). The selection is `ReaderSelectionProvider` (`readerSelection.tsx`), mounted by `DesktopBuild` only (`BuildView.tsx:852`); `PhoneBuild` has none, so `StepsList` falls back to its own `ownSelected` state.

## 5. The Map

`ReaderMap.tsx` draws `MapCanvas` (`compose/MapCanvas.tsx`) with `mode="reader"` (a `MapStack` on a phone). In reader mode a tile press is `click` -> `onOpenTile(id)` = `ReaderMap`'s `onRead` = `openStep` in `StepsList` (`BuildSteps.tsx:654`).

| Gesture | What happens today | 1440 | 1180 | 900 | 390 |
| --- | --- | --- | --- | --- | --- |
| Click or tap on a tile | `openStep(id)`: selects the step in the shared selection (so Details fills where it is drawn) and opens its window: a prompt's window (`setOpen`), or a part window (`setPart`) for any other tile. Phone: the window is the sheet. | window opens, Details also fills | window opens, Details also fills | window opens | sheet opens |
| Double click | Nothing of its own: the second click opens the window again. | same as click | same | same | n/a |
| Enter / Space on a focused tile | The tile is a button in the tab order (outside editing), so it fires the same `click`. | same as click | same | same | same |
| Details' "Open Step n" | Sets `shared.request`; `StepsList` effect calls `openStep`. | yes | yes | no Details | no Details |

README Decision 13 changes this: at 1024 and up a click fills Details and a double click opens; under 1024 a click opens the window.

## 6. Where the premises of BP-00 Part 0 differ

None of Part 0's assumptions is false after SW-11a. Two details later prompts must know: the phone and desktop post fold both live in `PostGroup.tsx` and the phone fold is read once on mount; `ThreadHero` and `PhonePost` are the only two uses of `EngagementRow variant="page"`.
