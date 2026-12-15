# Series LC-00 to LC-08: say it once, name it precisely

The WD series made every step window read like its tile. The LC series goes through every surface that shows a build (the build editor, the build page's List and Map, the step windows, the result and the map visualiser) and does four things:

1. **Say a thing once, at the level it applies to.** If a container, a heading or the line next to it already says something, the item inside doesn't. Which lines go depends on what is on screen: "8 lines" goes when the code is shown in full, and stays on the map, where the code isn't.
2. **Attached is not an output.** Items sent with a prompt (a dataset, a repository, a file) are extra information for that prompt. They are headed "3 attached", have no colour and are numbered inside their step. Outputs are what a step makes that a later step uses.
3. **One output, one colour, one name.** An output keeps the same colour and the same name everywhere: on the step that makes it, on the tag between steps, where a later prompt mentions it, in the step window and on the map. Every place says where it is used later: "Used in Step 2 and Step 5".
4. **Name pieces precisely and concisely.** Use "Step 4 · Build the homepage", never "Output of 4" or "what step 2 gave you". The verbs on screen are short ("Copy", "Comment", "Remove", "Open site"), because their place already says what they act on.

This file is `design/prompts/lc-series/README.md`. Every prompt sits beside it as `LC-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/lc-series/LC-01-words.md`". Every prompt reads this file, `design/reference/language/README.md`, `design/prompts/wd-series/README.md`, `design/prompts/mv-series/README.md`, `design/prompts/cs-series/README.md` and `design/prompts/cs-series/CONNECTIVITY.md` first.

## The reference

Everything this series builds towards is in `design/reference/language/`. There are 13 pairs of real screens from main, each with a Today and a Proposed picture, plus the script that made them. The Today pictures outline every repeat in red. `source/shoot.cjs` lists, for every view, exactly which strings change and which lines go. The canvas: https://claude.ai/artifact/AMLfimxQnEunwtHdEnwgQK

The pictures were made by editing the live page, so they show the words, the removals, the colours and the spacing. They do not show a map laid out again after lines were removed (see the reference README's "Limits of the pictures"). Where a picture and a token disagree, the token wins.

## The series follows the WD series

- **Run LC-00 only after WD-15 has merged.** LC builds on WD-04's Inputs and Outputs (one reader of a step's tabs, `edgeStack`), WD-11 to WD-14's code naming and MV-03's file tabs and colours. If any of these hasn't merged, stop at Part 0 and say which.
- **Where WD already decided something, LC checks it rather than redoing it.** WD-04's window sections stay. LC removes what still repeats them, for example a "Before you send it" list that names the same steps as Inputs.
- **Look comes from the tokens, behaviour from this series.** No new colour, size, radius, shadow or motion. Output colours are MV-03's file colours, in moment order. A chip in running text is the same component, size and colour as the tag on a tile's edge (`EdgeTabs`).
- **Every place a build is shown:**
  - the composer's List and Map, and Details in the composer;
  - the build page's List and Map at every width tier;
  - step windows, for builders and readers;
  - the result;
  - the map visualiser (`MomentMap`, `/dev/map-visualiser`);
  - a quote or suggestion in a comment, and a post attachment.
- **Every width and both themes.** Check at 1440, 1180, 900 and 390, in Dusk and Exhibition.

## Rules

R1 to R6 apply to every string and every line on every surface.

- **R1, said above.** A line is left out when the screen already shows the same fact within the same piece or a piece that holds it. This includes the session header, the part header, the window header, a section heading, the line beside it, and the tile's own content. Examples:
  - "Generated with Claude Code" under a session headed Claude Code;
  - "Part of Step 1" on items inside Step 1;
  - "Last used 2 Nov 2026" under "since 2 Nov";
  - "8 lines" over code shown in full;
  - "1 prompt" under a listed prompt;
  - a "What it built" chip when the Response line is on screen;
  - a step title equal to its one-step session's title;
  - "3 comments" twice in one window.
- **R2, shown elsewhere stays.** The same line stays where nothing else on that screen says it: "8 lines" on the map, "Part of Step 1" on a post attachment, "Last used" on a map tile with no since line. Every removal is decided by what is on that screen, never globally.
- **R3, one name per piece.**
  - A step is "Step n · <title>".
  - An item in a step is "n.m".
  - An output is named by its file when it has one ("routing-plan.md"), otherwise by its step ("Step 2 · Homepage copy") (Decision 2).
  - The same piece carries the same name on a tile, a tag, a chip, a window row, the map and a notification.
- **R4, one colour per output.** The output's colour marks:
  - its tile or Response line on the step that makes it;
  - the tag between steps;
  - every chip where a later prompt or response names it;
  - its row in a window;
  - its tile on the map.

  Attached items, and outputs nobody uses later, have no colour.
- **R5, the same thing is the same size.** An output item and an attached item in the same step have the same height, padding, number position and indent. A chip in running text is the same size as a tag on a tile's edge. A number ("1.2") sits on its title's line, and a description lines up with the title, not the number.
- **R6, removing reflows.** When a line goes, the space it took goes too. Tiles shrink, the map lays itself out again and its connectors are drawn again, and nothing leaves an empty row with a fixed height.

## The words

| Today | Becomes | Where |
| --- | --- | --- |
| Sent with it | 3 attached | heading of a step's attached items (`stepGroups.ts` `sentWith`) |
| Part of Step 1 (on each item inside Step 1) | (nothing) | R1. Kept outside the step (R2) |
| Output (on the output item inside its step) | (nothing) | the section heading "Output" stays |
| 2 sent with it · 1 output | 2 attached | step strips and map tiles (`StepStripTiles.tsx`). The output count goes where the output shows |
| Length: 3 messages | 3 messages | `sessionFacts.ts` |
| Add a prompt to this agent | Add a prompt | inside the agent (`BuildList.tsx` `placeholderAgent`) |
| Remove step | Remove | step menu (`componentMenus.ts` `removeTile`) |
| Passed 38 of 40 rounds · since 2 Nov | Passed 38 of 40 · since 2 Nov | check tiles |
| Last used 2 Nov 2026 | (nothing) when "since" shows the date | `tileLines.ts` `lastRun` |
| Generated with Claude Code | (nothing) when the session names the harness | `renderers/artefact.tsx`, `readerFacts.ts` |
| Code · CSS · 8 lines | Code · CSS | when every line shows |
| 4 · Prompt | Step 4 · Prompt | window eyebrow |
| Session 4 · Claude Code · 6 Oct 2026 · Step 1 of 6 | Session 4 · Claude Code · 6 Oct 2026 · 1 of 6 | window place line |
| Copy prompt | Copy | under the "Prompt" heading (`FullPromptWindow.tsx`) |
| What the app added | What Claude Code added | the harness's name (`readerSections.tsx` `applied`) |
| Sent from · A harness · Claude Code | (nothing) | R1: the place line and the heading say it |
| It could see | Could see | |
| Connectors used | Connectors | |
| Output of 2 · Homepage copy | Step 2 · Homepage copy | any that WD-04 left |
| Paste in: what step 2 gave you | Step 2 · Homepage copy | as a chip, under one heading |
| Comment on Step 4 | Comment | inside Step 4's own window |
| Result · Deployed app or website | Result · Deployed app | `graph.ts` result kinds |
| a deployed app · from step 9 | From Step 9 | |
| Open result | Open site | for a deployed app; other kinds say what opens |

Every string lives in a `*_COPY` object. Sentence case, no em dashes, British English. Use CONNECTIVITY.md's words and nothing else. "Harness" is the word for Claude Code, Cursor and the rest; this series doesn't change it.

## Decisions made for this series

1. **Attached items have no colour.** Colour means "this goes somewhere later". Items attached to a prompt are part of that prompt.
2. **An output is named by its file when it has one, otherwise by its step.** Recommended to Miles and not confirmed yet. LC-00 Part 0 asks again. If Miles chooses step names everywhere, only R3's middle clause changes.
3. **"3 attached" says no step.** Inside Step 1 the step is already said (R1). Miles's first example said "3 inputs to Step 1"; the wording he chose later is "attached", and R1 drops "to Step 1". LC-00 Part 0 confirms.
4. **An untitled step has no title inside its own tile.** The prompt text under it already says the words. Wherever the text doesn't show (a menu, a link, a tag, a notification, the map), it reads `Step 4 · "Write three reply…"`: the first words in quotes, "…" only when cut. It is linked by id and drawn at text-2.
5. **A one-step session with the step's title shows the title once, on the session.** The step keeps its number and kind.
6. **Per-step "Show less" goes while Expand all is on.** The one Collapse all control does it for every step. With Expand all off, a step that is open shows its own Show less.
7. **The window's Outputs say "Used in".** WD-04's Outputs row reads "Used in Step 9 · Deploy" as a chip in Step 4's colour. In a prompt's reader window this sits beside the Response heading, because the response is the output.
8. **Reader windows' Inputs carry the paste instruction.** A reader's prompt window has one section for what goes into the step: WD-04's Inputs, headed "Paste before you send it". The "Before you send it" list that named the same steps goes.

## How every prompt works

As the CS README says ("How every prompt works", "House rules"), with these names:

- branch `lc-nn-<name>`;
- plan file `design/audits/lc/lc-nn-before.md`;
- pictures in `design/audits/lc/lc-nn/`;
- one pull request, titled as the prompt says;
- the report at the end of the pull request description, under `Done`, `Differences from the prompt`, `Questions`, `Dead code seen` and `Checks run`.

The CS, SW, MV and WD house rules all hold:

- migrations written, never applied;
- no secrets in the repo or bundle;
- no new dependencies;
- tokens only;
- every string in a `*_COPY` object;
- no new motion;
- every action by keyboard;
- ids and keys stay;
- `npm test` after every part, and `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit` before the pull request.

Three more for this series:

- **Nothing stored changes.** This series changes what is drawn, never a stored key. An old build reads with the new rules and loses no fact. A fact that was only hidden by R1 shows again wherever R2 applies.
- **Compare with the reference.** Each prompt's last part films the surfaces it changed, with the fixtures in `design/reference/language/README.md`, at the widths above. It puts each picture beside the matching Proposed picture. A difference the prompt doesn't ask for is fixed, or listed under `Differences from the prompt` with the reason.
- **Test the rule, not the string.** Each prompt adds tests that render its fixture and assert the rule. For example: no tile under a session that names a harness says "Generated with" that harness; every chip for an output has the same colour as that output's tag; the output item and the attached items in a step have the same height.

## Order
README.md
LC-00-foundation.md
LC-01-words.md
LC-02-attached-and-outputs.md
LC-03-output-colour.md
LC-04-tile-repeats.md
LC-05-step-window.md
LC-06-result-and-sessions.md
LC-07-maps.md
LC-08-sweep.md
