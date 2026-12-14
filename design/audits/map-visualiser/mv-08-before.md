# MV-08 before

Checked against this branch after MV-07 (`811676f`).

## Assumptions

| Premise | Found |
| --- | --- |
| How the composer changes `making` | `patchMaking(buildId, fn)` in `src/lib/build/making.ts` (the function form works the change out from `making` as stored when the write's step starts), run in the node queue (`nodes.run`), then the compose query is invalidated. `setMapLayout` was the MS editor's; the MV writers are MV-01's `setMapMoments`, `setMapBox`, `setMapCanvas`. |
| How it records history | `useBuildHistory`'s `track(sentence, task)`: a snapshot before (from what the page holds), the task, a snapshot after (read once the queue has landed); the difference is one step of Undo and Redo, named by the sentence the title row's Undo reads ("Undo: Changed Session 1's fill"). |
| A snapshot keeps the Map's keys | Not on main: `MAKING_KEYS` in `buildSnapshot.ts` kept only the sessions, parts and `map` settings, so a Map edit made no step at all. MV-08 adds `map_moments`, `map_boxes`, `map_canvas` (found by the failing test first). |
| How it autosaves | Every edit is written at once; there is no separate Save. The editor draws the change at once over the view until the saved `making` comes back. |
| Where the composer keeps uploaded pictures | `uploadMedia({ buildId, file })` in `src/lib/build/media.ts`: the private `build-media` bucket at `<buildId>/…`, with a `build_media` row. The box keeps the object's `path`; the Map signs it (`signedMediaUrl`) to draw it. |
| A box's title | `sessions_meta[key].title`, written by the composer's own `edits.onTitle`, a step of its own ("Changed the title of Session 3"). |

## Plan

- Part 1: `MapEdit` and `mapEditPatch` (`src/lib/build/mapEdits.ts`); `SandboxPage`'s `saveMapEdit` writes each through `patchMaking` in the node queue; a picture uploads first -> verified by: `mv08.saving.test.tsx`.
- Part 2: each edit one step of Undo and Redo, in `MAP_EDIT_COPY`'s words; `MAKING_KEYS` keeps the Map's keys -> verified by: `mv08.saving.test.tsx` (Undo restores `making` exactly).
- Part 3: tests: only the key changes, Undo restores, a reload shows the saved Map, the build page's view draws the same rows -> verified by: `mv08.saving.test.tsx`.
- Part 4: `npm test`, lint, tsc; Playwright `e2e/map-visualiser/mv-08.spec.ts`: edit, reload, see it; Undo, see it gone.
