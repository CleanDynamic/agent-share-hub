# Series WD-00 to WD-10: step windows that read and grow like their tiles

The CS series gave every step one window, read-only for readers. The SW series made a step a group and six windows progressions. The MV series put file tabs on the tiles' edges. The WD series changes how every step window is laid out and what the dataset and prompt windows ask, so a window reads as the tile it came from.

1. **One shell for every window.** Builder and reader windows share one header (`1.2 · Dataset · Part of Step 1`, then the title, then one line of place), one body and one footer (save status on the left, one action on the right). Four type sizes, two weights, 32px controls, labels above fields, facts as rows of key and value.
2. **A window carries its tile's tabs.** The tabs on a tile's top edge are the window's Inputs, under the header. The tab on its bottom edge is the window's Outputs, after the content. Same names, same colours, same order. "Output of n", Uses, Used by, Makes and Attached go.
3. **Boxes grow; windows grow.** A text box is as tall as its text and never scrolls inside. The window grows with it until it reaches the screen's height less the window's top and bottom margin, then only the body scrolls.
4. **A dataset is recorded from its source.** A link, an earlier step, a file read in the browser, or recorded without sharing the data. One question asks what the data is and what this step used it for. Its format, size and fields are read from the file and marked so. Sample rows stay private until the builder publishes them. Version, preparation, access, terms and known gaps each show a value or a state. The dataset tile shows the new facts.
5. **A prompt says whether its response is the words or a summary.** The builder picks Verbatim or Summary, so a reader never takes a summary for the model's words.

This file is `design/prompts/wd-series/README.md`. Every prompt sits beside it as `WD-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/wd-series/WD-00-foundation.md`". Every prompt reads this file, `design/prompts/sw-series/README.md`, `design/prompts/mv-series/README.md`, `design/prompts/cs-series/README.md` and `design/prompts/cs-series/CONNECTIVITY.md` first.

## The reference

Everything this series builds towards is drawn in `design/reference/step-windows/`:

| Path | What it is |
| --- | --- |
| `AUDIT.md` | The forensic audit the windows were checked against: rules H1 to H6, T1 to T5, S1 to S11, P1 to P7, Z1 to Z7, W1 to W8, V1 to V4, A1 to A5; checklist A-01 to A-34; decisions D1 to D9 |
| `today/<window>.jpg` | All 40 windows as main drew them on 11 December 2026, Dusk, 1440 wide: builder adding, builder editing, progressions on their first question and review, and reader windows |
| `source/findings.json` | Every finding per window: check, severity, what was measured |
| `proposed/dataset-builder-edit.png` | The dataset window, editing: source, use, structure, rebuild and reuse, outputs |
| `proposed/dataset-builder-new.png` | The dataset window, adding: four ways to give a source |
| `proposed/dataset-reader.png` | The new dataset tile, then the reader window |
| `proposed/dataset-tile.png` | The new dataset tile on its own, with its bottom tab |
| `proposed/prompt-reader-with-tile.png` | A prompt's tile with its tabs, then its reader window carrying the same tabs as Inputs and Outputs |
| `proposed/prompt-builder-grown.png` | The prompt window, editing, holding a 163-word prompt: the box grows; the dashed line is the screen's height at 900, below which only the body scrolls |
| `source/proposed.py`, `source/proposed.html` | The markup the proposed pictures were drawn from, in the Dusk values of `src/index.css`. Open `proposed.html` in a browser to inspect sizes |
| `canvas/` | The audit canvas's boards as files: `Main.dc.html` (summary), `Log.dc.html` (findings log), one `W-<window>.dc.html` per window with today's picture, its findings and, for five windows, the proposed window beside it |

The canvas itself: https://claude.ai/artifact/6cpisXnesTysbzDp5SqXr9

**How to use it.** The proposed pictures are the target for layout, order, words and states. They were drawn by hand outside the app, so where a value in them differs from a token, the token wins (see Decisions 2 and 3). `today/` shows what each prompt starts from. The audit's checklist is how each prompt's last part checks its windows.

## The series follows the MV series

- **Run WD-00 only after MV-09 has merged.** The windows' Inputs and Outputs read the tabs MV-03 puts on tiles (`EdgeTabs`, `edgeStack`, the file colours in moment order). If MV-03 or any prompt this series touches has not merged, stop at Part 0 and say which.
- **Look comes from the tokens, behaviour from this series.** Every surface is built from what the code already has: `modalRecipes.tsx`, `ModalFrame.tsx`, `ProgressionWindow.tsx`, `FullPromptWindow.tsx`, `PartWindow.tsx`, `stepWindowKit.tsx`, `readerSections.tsx`, `tileRecipes.tsx`, `tileBodies.tsx`, `Notepad`, `EdgeTabs`. Never a new colour, size, radius or shadow. Never a hex.
- **Every place a window opens.** The composer's List and Map, Details in the composer, the build page at every width tier (Details at 1024 and up, the window at 768 to 1023, the phone sheet under 768), a quote or suggestion opened from a comment, a post attachment.
- **Phone.** Under 768 the window is `FullPromptWindow`'s phone sheet and the progressions' phone layout. Every WD change is checked at 390 wide in both themes and must read as part of the current phone UI.
- **Every width.** A prompt that changes a reader window checks it at 1440, 1180, 900 and 390. A prompt that changes only builder windows checks at 1440 and 390.

## How every prompt works

As the CS README says ("How every prompt works", "House rules"), with these names: branch `wd-nn-<name>`, plan file `design/audits/wd/wd-nn-before.md`, pictures in `design/audits/wd/wd-nn/`, one pull request titled as the prompt says, the report at the end of its description under `Done`, `Differences from the prompt`, `Questions`, `Dead code seen`, `Checks run`.

The CS, SW and MV house rules all hold: migrations written, never applied; no secrets in the repo or bundle; no new dependencies; tokens only; one tile; detail lives in the window; sentence case, no em dashes, every string in a `*_COPY` object; CONNECTIVITY.md's words and nothing else; nothing from "Never in the UI"; no new motion; every action by keyboard; ids and keys stay; `npm test` after every part, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit` before the pull request.

Three more for this series:

- **Old builds read as before.** A stored key never changes meaning. A new key is optional, and a build without it reads exactly as it did. Where a fact gains a state ("Not recorded", "Not shared"), a build saved before this series shows "Not recorded" only where the builder could have answered and didn't; it never shows a state for a question that did not exist when the build was posted (Decision 9).
- **Compare with the reference.** Each prompt's last part films its windows with the WD fixture at the widths above and puts each picture beside the matching one in `design/reference/step-windows/`. A difference the prompt doesn't ask for is fixed or listed under `Differences from the prompt` with the reason.
- **Check against the audit.** Each prompt's last part runs the audit checks it names (`AUDIT.md`, checklist A-01 to A-34) on every window it changed, and lists each as holds, partly or open.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| WD-00 | Foundation: inventory of the 40 windows against `today/`, the WD fixture, dev kit states, how payload keys are stored and checked | no |
| WD-01 | The shell: header, body, footer, width, padding, previous and next, one action | no |
| WD-02 | Type, fields and facts: four sizes and two weights, 32px controls, one radius for fields and buttons, labels above, facts as rows | no |
| WD-03 | Boxes grow, windows grow: no inner scroll anywhere | no |
| WD-04 | Inputs and Outputs carried from the tile's tabs; the body's order | no |
| WD-05 | The prompt window: Verbatim or Summary, the gaps line, the prompt as text with Copy | no |
| WD-06 | The dataset's stored shape: source, role, version, preparation, access, terms, gaps, states, private samples | written, not applied, only if Part 0 of WD-00 finds the database checks payload keys |
| WD-07 | The dataset window for builders: adding and editing | no |
| WD-08 | The dataset window for readers | no |
| WD-09 | The dataset tile, and every other place a dataset is shown | no |
| WD-10 | The other windows swept against the audit; words, cleanup, end-to-end tests | no |

WD-01 to WD-04 change every window and run in order. WD-05 and WD-06 to WD-09 touch different files and can run on separate branches once WD-04 has merged. WD-06 to WD-09 run in order. WD-10 runs last.

## Decisions made for this series

1. **The repo's type scale, not the audit's.** The audit's D1 asks for title 20, section 16, body 14. The code has five sizes only (`textStep` in `src/lib/theme/type.ts`: 13, 15, 17, 20, and 31 for page titles), so a window uses title `textStep.title` (20) at 500, section `textStep.section` (17) at 500, body `textStep.body` (15) at 400, meta `textStep.meta` (13) at 400 or 500. No 600 anywhere in a window. Today a window's title is `TITLE` at 15/500, the same as its section heads (audit A-02); WD-01 fixes that.
2. **Controls are 6px, site-wide.** The proposed pictures draw controls at 6px and the window at 12px. Since SY-01 the values in `src/index.css` are `--r-control` 18px and `--r-field` 20px, so every 32px or 40px control renders as a pill, which radius.ts's own rule ("nothing is a pill") and the audit's A-25 both forbid; radius.ts's comments still describe the 6px scale SY-01 replaced. Decided (Miles, 11 December 2026): `--r-control` becomes 6px in both theme blocks, and fields, text boxes, selects, segmented choices and buttons inside windows all read `r.control`. Because about 100 files read `--r-control`, every button and input on the site moves to 6px with it; that is intended, so the site and its windows share one control shape. Only the control step changes: chips (`--r-chip` 12), media (16), cards (10), panels (12) and windows (`--r-window` 16) keep SY-01's values, so a window is drawn at 16, not the 12 in the pictures. WD-02 makes the change; WD-10 retires `--r-field` and `--r-area` once nothing reads them.
3. **Width and margins stay the code's.** The pictures draw windows 448 wide with 24px padding. The window stays `MODAL_WIDTH.standard` (440); its padding becomes 24 (`space[6]`, on the spacing scale) in place of `MODAL_PAD` 20. The window's top and bottom margin stays `WINDOW_TOP` (48), so "the screen's height less 48" in the pictures means `windowPlacement`'s `calc(100dvh - 2 * WINDOW_TOP)`.
4. **One footer.** Left: the save status ("Saved · just now", "Not saved: <reason>") for a builder, the comment count for a reader. Right: one action. Filled only when it commits something new (Add); Done, Close and Suggest an edit are unfilled. Cancel goes; Escape and the close square do its job. A window that saves as you type has no Save button.
5. **The header.** Line 1: the eyebrow, the place line SW Decision 10 set, cut to number and kind (`1 · Prompt`, `1.2 · Dataset · Part of Step 1`, `Add a dataset · Step 2`), with previous, next and close as 32px squares (`IconSquare`). Previous is dimmed, never hidden, at the first step. Line 2: the title at 20/500. Line 3: the rest of the place line at 13 (`Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9`). No subtitle under the title for a builder window; the subtitle text that told the builder what a kind is moves to the first field's hint where it still helps.
6. **The body's order, every window.** Inputs; the window's own content; Outputs; Facts; More details. This puts Inputs first where the audit's A-06 puts content first: the tile's top tabs sit above it, so the window reads top to bottom as the tile does. Check A-06 against this order. A section head is its fact where it has one ("Inputs · 3", "Prompt · 35 words"), with its one action on the right as text (Copy, Add an input).
7. **Inputs and Outputs are the tabs.** Both read one function, the one MV-03's `EdgeTabs` reads, so a tab on a tile and its row in the window can never disagree. A row is the tab at its larger size (20px high, 12px mono), then `1.2 · Dataset` under it; a reader's row opens that piece, a builder's row has Remove. An output nobody takes in is a row with "Made here", as MV's "Made" chip.
8. **The dataset is source-led and hybrid.** Research of December 2026 (dataset cards, datasheets, Croissant, Hugging Face's card fields) found people describe data by where it came from, what it is and how it was used, and that a free text box alone loses the facts a rebuilder needs while a long form loses builders. So: a source chosen four ways, never a required file; one plain question for what it is and how it was used; facts read from the file where there is one; and the rest as rows that each show a value or a state.
9. **Four states, and when each shows.** Not recorded (the builder could answer and hasn't), Unknown (the builder said they don't know), Not applicable (the question doesn't fit, such as chunking for data not used for retrieval), Not shared (the builder knows and chose not to publish). A builder sets a state from the row's menu. A build posted before WD-06 shows only the facts it has, with no state rows, until its builder edits it.
10. **Samples are private by default.** A new dataset publishes no sample rows until the builder turns on "Publish these rows". A dataset saved before WD-06 with sample lines keeps them shown, as its builder chose when sample lines were always public.
11. **Response kind.** A prompt's `reply` gains `reply_kind`: `verbatim` or `summary`. A prompt saved before WD-05 has none and reads as "Response", as today.

## Vocabulary added by this series

| Word | Means | Not |
| --- | --- | --- |
| Inputs | The pieces a step took in, as the tabs on its tile's top edge | Uses, Attached |
| Outputs | What a step made, as the tab on its tile's bottom edge | Makes, Output of n, Used by |
| Source | Where a dataset came from: a link, an earlier step, a file, or not shared | |
| Role | What a dataset was for in this build: Evaluation, Retrieval, Examples, Training, Analysis, Other | Use |
| Not recorded, Unknown, Not applicable, Not shared | A fact's four states | empty, N/A, hidden |
| Verbatim, Summary | Whether a prompt's response is the model's words or the builder's summary | |
| Read from the file | A fact the browser worked out from the dataset's file | Worked out from the file |
