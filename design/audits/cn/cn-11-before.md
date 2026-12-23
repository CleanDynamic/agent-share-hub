# CN-11 before: how each view holds its selection

Pictures: `cn-11/`. `before-*` and `after-*` are one walk through the connected fixture: Step 4 picked on the Map, then List, then a reload, then the Map again. `page-*` are the page whole, for the fit.

## What is there

| View | Where the selection is | What it loses |
|---|---|---|
| Build page, List | `ReaderSelectionProvider` (`readerSelection.tsx`), shared with Details | the address says nothing, so a reload starts with none |
| Build page, Map by moments (`MomentMap.tsx`) | the same provider | on a phone a tapped step was selected and not brought into view on the List |
| Build page, Map with no sessions (`ReaderMap.tsx`) | given `selected`, reports `onPickTile` | the same |
| Picture viewer's Map (`ViewerMap.tsx`) | the same provider | nothing: the List under it holds the selection |
| Composer, List and Details | `SandboxPage`'s `selectedId`; `?step=` opens at one step | the address is not kept up |
| Composer, Map (`MomentMap`, editing) | its own state | the List's selection was not the Map's, nor the Map's the List's |
| An address, `#node-<id>` (CS-06) | revealed and rung for 1.2s | not selected on the List, so Details stayed empty |

## F0

| Addition | Choice | Host |
|---|---|---|
| H33 | 1, nothing drawn | the selection ring and Details |

## Assumptions

- The List writes the address too. If only a map did, picking Step 4 on the Map and Step 6 on the List would reload to Step 4.
- The address is written over the entry the reader is on, as the post's links already do, so Back still leaves the page and nothing scrolls.
- Letting go of a step takes it off the address. An address that names a comment or a session stays until a step is picked.
- "The same top margin as the List" is one function for both (`landOnTile`): a tile comes to the middle; one taller than the window lands on its top. The Map's Start used "nearest", which put a tile flush with the frame's edge; it uses the function now.
- A reload opens the List, the page's first view. The lens itself is not stored.

## Plan

- Part 1: `selectionAddress.ts`, the build page's List and Map -> verified by: `cn11.selection.test.tsx`, the walk.
- Part 2: the composer's Map takes the composer's selection, and the composer opens at its address -> verified by: `mv07.editor.test.tsx`.
- Part 3: films -> verified by: `cn-11/`.

## Fit

| Addition | F0 | Host | Spacing token | Type step | Host height before / after | F0 to F8 |
|---|---|---|---|---|---|---|
| One selection | 1 | ring and Details | none | none | unchanged at every width | holds |

Where Step 4's tile stands from the window's top, in px:

| Step of the walk | 1440 before | 1440 after | 390 before | 390 after |
|---|---|---|---|---|
| Picked on the Map | 471 | 471 | 826 | 826, its window open |
| List | 331 | 331 | 960, below the screen | 327 |
| Reload | not selected | 355, selected, in Details | not selected | 351, selected |
| Map again | not selected | 471, the page's end | not selected | 602, the page's end |

What `fit.cjs` flags, and why it stands: `overflow` at 390 is on the sample page before and after alike, so it is not from this prompt; CN-13 looks at it.
