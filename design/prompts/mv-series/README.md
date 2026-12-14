# Series MV-00 to MV-09: the Map visualiser

The Map shows a build the way it happened. Time runs down the page: a box lower on the Map started later, and a tile lower in a box came later. Steps on one row happened at the same time and share a number, joined across the gap by a line with a dot on each end and a play sign in the middle. A file a later step takes in keeps one colour: a small tab on the bottom edge of the step that made it, and the same tab on the top edge of each step that takes it in. The List shows the same tabs. A phone shows the desktop Map shrunk to the screen's width, like a page of a PDF. In the composer's Map tab, the builder arranges it with the build editor's own tools, and the changes save to the draft.

This file is `design/prompts/mv-series/README.md`. Every prompt of the series sits beside it as `MV-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/mv-series/MV-00-foundation.md`". Every prompt reads this file first.

## What the series is built from

- **`source/`** (beside this file): a working version, built and tested against the four example builds on a scratch copy of main at `5ff74101f` (7 December 2026). It is the reference for behaviour, layout, measures and copy. It is not to be pasted in whole: each prompt lands its part in the repo's own modules, with tests, the way the house rules below say. Where the source and this README differ, **this README wins**. Where either differs from the code on main, **the code wins**: follow it, do the nearest correct thing, and report the difference.

  | File | What it is |
  | --- | --- |
  | `MomentMap.tsx.txt` | The Map: placement by moment, parts, boxes, lanes, the single-session aside, tiles, tabs, the same-time line, the bar, playback, the phone fit, and the editor's state and refusals |
  | `MomentMapEditor.tsx.txt` | The editor's toolbar, floating bar, box bar and step bar, built from the build editor's recipes |
  | `EdgeTabs.tsx.txt`, `edgeStack.ts.txt`, `stepsNote.ts.txt` | The tabs: one component for the Map and the List, the row and stack rules, and "Steps 4–6 and 9" |
  | `stepsViewOf.ts.txt` | Builds the reader's steps view from a draft, so the composer can draw the same Map |
  | `BuildList.diff.txt`, `BuildList.test.diff.txt` | The List's tabs (`UsesTabs`) and the Uses chips they replace |
  | `SandboxPage.diff.txt` | The composer's Map tab drawing the Map with `editing` |
  | `BuildSteps.diff.txt`, `readerSelection.diff.txt` | The build page's List and Map switch drawing the Map, and the shared selection |
  | `build.ts.txt`, `builds.ts.txt`, `storage.ts.txt` | The four example builds as fixtures (inheritance tax desk calculator, podcast to newsletter, typed config CLI, coffee roaster spring launch) and the picture server |
  | `maps.spec.ts.txt`, `listtabs.spec.ts.txt`, `formatting.spec.ts.txt` | The Playwright scripts that filmed the reference pictures |

  The diffs also carry other scratch work from the same copy (`StepFull`, What you need lighting, Save and Share pills). That work is **not** part of this series: leave it out.

- **`design/reference/map-visualiser/`**: pictures from the running source, for shape and behaviour, not exact values. Sizes and colours come from the tokens and recipes named in each prompt, never from the pictures.

  | Picture | Shows | Used by |
  | --- | --- | --- |
  | `01-map-desktop-iht.jpg`, `02-map-desktop-launch.jpg` | Whole Maps: parts, boxes, lanes, pictures, tabs, same-time lines, the bar and key | MV-02 to MV-04 |
  | `03-tabs-and-same-time.jpg` | Tabs on top and bottom edges, a stack of two, the same-time line | MV-03, MV-04 |
  | `04-list-tabs-hover.jpg` | The List: three tabs side by side, one opened by pointing at it | MV-03 |
  | `05-map-phone.jpg`, `06-list-phone.jpg` | The phone: the desktop Map shrunk to fit; the List with tabs | MV-05 |
  | `07-editor-box.jpg`, `08-editor-step-refused.jpg`, `09-editor-more.jpg`, `10-editor-background.jpg` | The composer's Map tab: a box selected, a step with Earlier refused, the More menu, the background menu | MV-07 |

## Order

The series runs only after BP-08 has merged: the build page's List and Map switch, Details beside the Map (BP-07) and the shared selection (BP-06) are BP's, and MV builds on them. Each prompt runs after the one before it has merged, one at a time, in number order.

| Prompt | What it does | Migration |
| --- | --- | --- |
| MV-00 | Foundation: inventory, fixtures, dev page, what main has today | no |
| MV-01 | The stored shape in `making` and the placement rules, as pure functions | no |
| MV-02 | The Map, read-only: parts, boxes, lanes, tiles, pictures | no |
| MV-03 | File tabs on the Map and the List | no |
| MV-04 | The same-time line, the bar, the key, Expand all and Start | no |
| MV-05 | The phone: the desktop Map shrunk to fit | no |
| MV-06 | The build page draws the Map | no |
| MV-07 | The editor in the composer's Map tab | no |
| MV-08 | Saving the editor's changes to the draft, with undo | no |
| MV-09 | Cleanup, audits and end-to-end tests | no |

### Why this order

1. **The data first** (MV-01): every later part reads moments and box settings, so their shape and the rules that keep the order true are settled and tested before anything draws them.
2. **Then the Map itself** (MV-02 to MV-05), read-only, on the dev page against the fixtures.
3. **Then the places that show it** (MV-06), then **the editor** (MV-07) and **saving** (MV-08), which need the drawn Map.
4. **Cleanup last** (MV-09).

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first: Lovable commits straight to main. Branch `mv-nn-<name>` (the prompt names it). Commit at the end of every part, with the prompt and part number in the message. Open one pull request at the end, titled as the prompt says.
- **Plan first.** Part 0 of every prompt ends by writing `design/audits/map-visualiser/mv-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found.
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `5ff74101f`. If a name, file or behaviour differs, follow the code, do the nearest correct thing, and list the difference in the report. Never invent a table, a column, a function name or a token.
- **Reproduce first.** For a behaviour that is wrong, write the failing test, watch it fail, then fix it.
- **A missing premise is reported, not built.** If something a prompt relies on isn't there, say so and do the nearest correct thing.
- **Surgical.** Every changed line traces to the prompt. Match the style around it. Remove what your own change leaves unused. Dead code you didn't create goes under `Dead code seen` in the report for MV-09. Don't delete it.
- **Questions.** Miles isn't watching the session. Where you would ask, take the safer reading, carry on, and put the question in the report.
- **Short session.** If the session runs short, stop at the end of a finished part with every test green, commit, and report which parts are left.
- **The report** goes at the end of the pull request description, with these headings: `Done`, `Differences from the prompt`, `Questions`, `Dead code seen`, `Checks run` (each command and its result).

## House rules

- **No migration.** Everything the Map stores lives in the build's `making` JSON, beside the keys it already holds (`sessions_meta`, `session_order`, `workstreams`). If you find the Map needs a column, stop and report it; never write or apply one in this series. Never run anything against the live database.
- **Secrets never go in the repo or the bundle.** No service role key, keystore, service account, APNs key or token in any file or `VITE_` variable.
- **No new dependencies.** Use what `package.json` already has (Radix popover and dropdown menu are there).
- **Tokens only.** Colours come from `t.<token>` in `@/lib/theme/tokens`, never a hex in a component, with one exception carried from the source: the six file colours (MV-03) live as one named constant in one recipe module, with a test that each reaches 3:1 on the tile in both themes. Measures live in recipe modules (`canvasRecipes.ts`, `tileRecipes.tsx` and the like).
- **One tile.** A step on the Map is the composer's tile through `StepTile` (CS-01). Never copy its markup.
- **The build editor's parts.** The Map's editor uses the build editor's own toolbar, floating bar, menus, selection ring and refusal note from `canvasRecipes.ts`, `refinedStyles`, `modalRecipes` and the brand `Button`, `IconButton` and `Segmented`. It never draws its own versions.
- **Copy.** Sentence case. No em dashes. Plain words. Headings state the fact, with no label above them and no subtitle. No page repeats a word. Live copy never guesses a person's pronouns. Every user-facing string lives in a `*_COPY` object (`MOMENT_MAP_COPY`, `MOMENT_EDITOR_COPY`).
- **Words.** builder, build, part (a group of sessions only), session, step, output, file, Post. Claude Code, Cursor and similar tools are harnesses, never apps. Out on screen: moment (in code only), arrow, lane, node.
- **Never in the UI.** Gradients, glass, blur, glow, emoji, icons inside labelled buttons, hover fades, scroll reveals, coloured-border cards (a builder's own fill on a session box is theirs, and stays).
- **Motion.** None beyond what the composer already uses. Reduced motion always changes at once.
- **Accessibility.** Every action works with the keyboard. A tab opens on focus as it does on hover. Focus rings are never removed. Announce moves and refusals through the existing live regions.
- **Tests.** `npm test` (vitest) after every part. `npm run lint` and `npx tsc --noEmit` before the pull request. The Playwright suite where the prompt names it.

## Decisions made for this series

1. **Order is position.** No arrows for order or for files. A moment is one row; steps on one row share a number.
2. **A step is never placed out of order.** Never before the step before it in its session, never before a step whose output it takes in, never above the box its session sits in. A move that would break one is refused with the reason, in these words: "Can't be earlier: it comes after Step 4 in its session.", "Can't be earlier: it takes in brief.md from Step 1.", "Can't be earlier: its box sits below Step 7."
3. **Same time is a line, not an arrow.** Between two steps on one row in neighbouring boxes, drawn in the gap, never over a tile: a 1.5px line, a 3px dot at each end, and a 6px circle in the middle holding a play triangle, in the canvas's line ink. It dims with the rest when another step is picked.
4. **Files are tabs.** Each file a later step takes in gets a colour, assigned in moment order. The step that made it carries a tab on its bottom edge; each step that takes it in carries the same tab on its top edge. A tab is 16px high, 10px mono, its name cut at 132px. It sits 6px outside the tile and 10px on it, centred. Up to three side by side; past three, further rows stack away from the edge, each overlapping the one before by 3px, with the row on the border in front; three rows at most, and past nine tabs the last reads "+n more". Pointing at a tab, or focusing it, opens it to its full name and its step ("Step 1" on top, "Used in Steps 5 and 6" underneath). The same component draws the Map's tabs and the List's. An output nobody takes in stays a "Made" chip under the tile.
5. **A phone shows the desktop Map.** The Map is laid out at a fixed desktop width (1120) and shrunk to the screen's width with CSS `zoom`, so a phone and a desktop show the same picture; the reader pinches to zoom and scrolls around. Only the bar above it changes.
6. **A single-session stage** puts the session's picture and description beside its steps, in a 1.7 : 1 split, so a tall picture never spreads the tiles apart.
7. **The editor is the composer's Map tab.** It edits the same component with `editing`; the build page never edits.
8. **Saving goes through the draft's history**, the same way every other composer edit does, so Undo and Redo cover Map edits.
9. **A session on the List is a box on the Map.** The List and the Map show the same build. A session that holds only a system prompt gets a box, and its system prompt is drawn in it as the Map draws a system prompt in a session that also has prompts: a tile. The box is never empty, and the system prompt is never dropped because nothing else is in the session. (A system prompt added from Add is a tile, `step: true`; the newsletter fixture's House style carries it since the MV-01 answers.)
10. **A picture keeps its side.** `map_boxes.layout` is `"picture"` (the picture on the right, so boxes stored before read as they did), `"picture-left"` (on the left) or `"plain"`. No new key. MV-01's reader keeps both picture values; MV-02 draws the picture on the stored side; MV-07's box bar offers Left, Right and None, in the source's words (`pictures: { left, right, none }`).
11. **Main's fixtures, retaken pictures.** Other series have shaped main's fixtures since the reference was filmed on 7 December, and their tests depend on them, so main's are kept. Where main's shape has lost something a picture exists to show (a same-time row, a lane, a part), `map_moments` is added to the fixture to bring it back, never a change to its steps. Picture `01` is retaken from main's IHT fixture in MV-02. (In the IHT build, Part 1's same-time line at row 1 cannot come back: Test data's one tile on main takes in Step 2's file. Rows 7 and 8 still show same-time pairs, and every lane and part is still there, so its `map_moments` is unchanged.)
12. **A move that would change nothing is disabled.** `moveStep` places again and compares; when no tile's row would change, the move is refused, and Earlier or Later is disabled. It never asks whether the step is first or last. Every move that's off says why. A floor's refusal shows in the `REFUSAL` style. A move with nowhere to go shows as a note in the step bar's note line and the live region, not in the refusal style, and its text comes from the same check that turns it off, so the button and the note never disagree. Later on the last step in its session (alone on the bottom row, or with the next box unable to start higher) reads "Already the last step in Session n", with the number the List shows. Earlier on a step alone on the top row reads "Already the first step". A step that shares the bottom or top row can still move onto a row of its own below or above it. A move that's off never changes the stored moments. (Open: Later also does nothing for a step alone on its row whose next row holds only steps that must come after it, such as IHT's Desk voice; its note is not decided yet.)

## Vocabulary

| Word | Means | Not |
| --- | --- | --- |
| moment | One row of the Map; steps that happened at the same time share one (code only) | time slot |
| box | A session drawn on the Map (code only) | card, node |
| part | A named group of sessions (`making.workstreams`) | a single step |
| tab | A file's name on a tile's top or bottom edge | chip, badge |
| same-time line | The line between two steps on one row | arrow, connector |
| fill | A box's colour, from `MAP_FILLS` | |
| background | The Map's paint, from `CANVAS_BACKGROUNDS` or a hex | canvas (on screen) |

## Files the series creates

MV-00-foundation.md
MV-01-stored-shape.md
MV-02-map-layout.md
MV-03-file-tabs.md
MV-04-same-time-and-bar.md
MV-05-phone.md
MV-06-build-page.md
MV-07-editor.md
MV-08-saving.md
MV-09-cleanup.md
README.md
source/
