# TR-01 plan

Checked on `claude/eloquent-hamilton-yn3yam` at `1a7cbea` (main, 21 December 2026, TR-00 merged). The prompt was written against `0d1c38e1f`; where the code differs, the code is followed and the difference is listed at the end.

## Assumptions

- The one tile is the List's card (`src/pages/site/compose/BuildList.tsx`, `ListTile`), drawn by the composer, the build page (`BuildSteps.tsx` renders the List with `reader`), the map (`StepTile.tsx`, `variant="map"`) and the phone (the same cards with `phone`). Changing what it reads changes every one of them.
- The session runs on the environment's branch `claude/eloquent-hamilton-yn3yam`, not `tr-01-card-layout`.

## Plan

- Part 1: `src/lib/build/cardLayout.ts` `cardLayoutOf(step)` returns `{ eyebrow, title, body, footer, open }`; every card in `BuildList.tsx` reads its eyebrow, title and Open link from it, and the prompt card its body -> verified by: `src/lib/build/cardLayout.test.ts`, the card tests in `src/pages/site/compose/`.
- Part 2: the session head says "3 steps · 7 outputs"; "8 messages" leaves the List and is the session window's "Length" section -> verified by: `src/pages/site/compose/tr01.cards.test.tsx`.
- Part 3: a snapshot of every kind's layout from the Map visualiser fixture; the walk's TR-01 step; contact sheets at 1440 and 390 -> verified by: `src/lib/build/cardLayout.test.ts`, `npx playwright test e2e/tile-rule` (with `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`, the dev server on 127.0.0.1), `design/audits/tr/tr-01-shots.cjs` at 1440, 1180, 900 and 390 in both themes into `design/audits/tr/tr-01/`.

## Every kind's card today

Eyebrow is `typeLineOf` (`src/lib/build/tileLines.ts:53`), footer facts `footerFactsOf` (`tileLines.ts:106`), the Open link `openLink` (`BuildList.tsx:2320`, `LIST_COPY.open`). Bodies are in `src/components/build/tileBodies.tsx` and in each card.

| Kind | Eyebrow | Title | Body | Footer | Breaks the table |
| --- | --- | --- | --- | --- | --- |
| Prompt | "Prompt" (`instructionWord`), "Summary · n words" | Its title; an untitled one has none where its text shows (LC-04 Decision 4) | The whole text, clamped to two lines, in the notepad box (`StepCard`, `BuildList.tsx:1886`) | Variables; no link (F17) | **Title said twice**: a prompt whose one line is its title shows it as the title and again in the box (every picture in `design/audits/tr/tr-00/`). An untitled prompt has no title line at all. |
| Code prompt | "Code prompt · tool" | File name or title | One mono line (`CodeMonoLine`) and the part line | "Open code" | Body is one mono line, not three code lines (WD-14). |
| Code, made or sent | "Code · Made by Step n" / "Code · Sent with Step n" | File name | One mono line | "Open code" | **Made by inside a step** (reference: "A piece inside a step does not repeat Made by"); language and lines are in the body, not the eyebrow. |
| Manual step | "Manual step · where" | Title | Its lines, two at most (`ManualTileBody`) | Steps, screenshot; link "Show all steps" **and** the screenshot's thumbnail | **Footer with two jobs**: a show-more toggle and a picture, and no Open link. |
| Approval | "Manual step · Approval" | Title | Its lines | As manual | As manual. |
| Check | "Check" | Title | "Pass criteria:" and a status line with a coloured dot | Test cases, last used; "Open check" | Status dot is green or red (no proof): TR-08's. |
| File | "File · kind · size" | Name | Preview | Rows; "Open file" | Fits. |
| Tool | "Tool · connection" | Name | What it did | Access, plan; "Open tool" | Fits. |
| Agent, Team | "Agent · model", "Multi-agent team · pattern" | Name | Their prompts or agents | Counts; "Show prompts", "Show agents" | Out of scope (reference: keep their windows). |
| Decision | "Decision · service · model" | Name | Questions | Via, called from; "Open decision" | Fits. |
| Retrieval, System prompt, Dataset, Repository | Kind and one fact | Name | Their body | Facts; "Open …", "Open on GitHub" | Fits. |
| Output inside a step | none: "Output" at the right (`OutputTile`, `BuildList.tsx:1173`) | Name | none | none | "Output" as an eyebrow on its own (an out word). Full pieces are TR-03's. |

No eyebrow today has more than two facts; the cap is added so none can.

## The session head today

- `SessionHead.tsx:62` `count`: "3 steps" from `run.steps.length` (`BuildList.tsx:3252`); outputs are not counted.
- `sessionDetailLines` (`src/lib/build/sessionFacts.ts:289`) puts "8 messages" (and compactions) on a line of its own under the head (`SessionLines`, `BuildList.tsx:1247`). The session window (`PartWindow.tsx` `SessionBody`) does not say it.

## Differences from the prompt

| Difference | Where it goes |
| --- | --- |
| "Paste what step 8 gave you" is already gone (LC-08). | TR-04, as TR-00 said |
| The facts line reads "8 messages", not "Length: 8 messages". In the window it becomes a "Length" section. | here |
| Code's body stays the one mono line WD-14 chose; the table's three code lines need WD-14's decision reversed. | Question for Miles |
| A prompt's model in its eyebrow "when it differs from the session": no step stores its own model apart from the session's override line, which the tile already draws. | not done |
| Inner outputs stay the compact "4.2 name" rows; they become full pieces with this layout in TR-03. | TR-02, TR-03 |
| A Manual step's footer drops "Show all steps" and the screenshot's thumbnail for "Open manual step"; "1 screenshot" stays among its facts. | here |
| An Agent's eyebrow loses its third fact ("on my own computer"); it stays in the agent's window. | here |
| Only the prompt card draws its body from `cardLayoutOf`; every other kind keeps its own body component and reads its eyebrow, title and Open link from it. Moving those bodies is TR-03's full pieces. | TR-03 |
| The session head counts outputs as today's numbering has them (made files and code): "3 steps · 2 outputs" for Session 3, not the picture's 7, which counts plans and commands. | TR-02, TR-05, TR-06 |
| "Show all" still shows under a step that has nothing more to show. | TR-12 |
