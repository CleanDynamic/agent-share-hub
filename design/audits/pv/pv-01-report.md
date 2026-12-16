# PV-01 the viewer's items

## Done

- **Part 0:** `design/audits/pv/pv-01-before.md`.
- **Part 1:** `src/lib/post/viewerItems.ts` (pure):
  - `viewerItemsOf(doc, media, { map })` gives every `postMedia` in document order as `{ kind: "picture" | "video", media, attrs, alt, step, caption, captionFrom }`, then `{ kind: "map", head }` when the build page shows its Map.
  - The caption is the post's own blocks since the previous picture (all before it for the first). With none, it is the ALT text as one paragraph; with neither, it is empty.
  - Also `viewerIndexOf` and `docOfPosts`.
- **Part 2:**
  - The viewer can open a build's items: `open({ build, items, index, srcByPath, returnTo })` (`BuildViewerRequest`, `src/components/post/media/viewerRequest.ts`).
  - `ViewerBuildProvider` gives a post's grids their build's items. `PostMediaGrid` finds the pressed picture's index there (`viewerIndexOf`) and opens the build's items on it. The old grid request still works for every other caller.
  - `PostGroup` provides the items on the build page and its dev kit entry. `BuildThreadView.map` carries the head line when the build page shows its Map (`viewerMapOf(reader)`: `mapAvailable`, two or more sessions and the maker has it on).
  - On the fixture, pressing the third picture now opens "3 / 4" over all four of the build's pictures. Before, it opened that one picture alone.

## Differences from the prompt

- **Captions keep every text block.** A caption holds every text block (paragraph, heading, list, code) since the previous picture, not only paragraphs. This keeps a list or heading from being dropped. Empty paragraphs are left out.
- **`open` also takes `srcByPath`.** The viewer needs the signed sources, and the build request carries them.
- **The Map is not drawn yet.** The body draws the build's pictures and leaves the Map item out until PV-02 and PV-04 draw their layouts. A request that opens on the Map shows the last picture (`drawnRequest`).
- **A repeated picture opens on its first place.** A picture shown twice in a post opens where it first appears (`viewerIndexOf` matches by media id).
- **Pictures each item carries.** Each item carries the node's `attrs` (crop, warnings), which the existing viewer reads.
- **The Map follows the page.** The Map item comes only when the build page shows its Map (`mapAvailable`), not whenever the build has steps (Miles' answer).
- **Branch.** As PV-00: no separate branch and no pull request from this session.

## Questions

- None open. Asked and answered: the Map is offered only where the build page shows it (`mapAvailable`), not whenever the build has steps. The prompt's "when the build has steps to draw" is read that way, so the viewer never offers a Map the page does not.

## Dead code seen

- None new.

## Checks run

- `npm test`: the same 13 files fail as on `ff3323f`, and nothing else. The new tests pass: `viewerItems.test.ts` (11), `pv01.open.test.tsx` (3), `pv00.viewerDev.test.tsx` (2).
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npm run lint`: no new error. One new warning: `useViewerBuild` in `MediaViewer.tsx` (react-refresh), the same pattern as the existing `useMediaViewer`.
- In the browser: `/dev/kit/pages/connected?shot=page&build=iht&viewer=desktop&at=2` opens on "3 / 4". Pressing the second picture opens "2 / 4".

## Pictures

- `design/audits/pv/pv-01-dev-link-at-2.png`: the dev link opening on the third of the build's four pictures. There is no reference picture yet: the layouts are PV-02 and PV-04's.
