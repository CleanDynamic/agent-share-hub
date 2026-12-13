# BP-04 before

Checked against `main` at `b410cc7`, after BP-03.

## Assumptions

| Premise | Found |
| --- | --- |
| The build page draws its List with `BuildList`, `reader: true`, from `StepsList` (`BuildSteps.tsx`) at every width | True. `BuildView` and `PhoneBuild` both draw `StepsList`; the Map (`ReaderMap`) is a sibling, outside the List. |
| Every top-level tile goes through `ListTile` | True: `StepCard`, `ContainerCard`, `PlainCard` (manual, tool, decision, retrieval, system prompt, dataset, repository, file), `CodeCard`, `CheckCard`. |
| A grouped step draws its tiles on the List | True (`GROUP_VARIANT_RULE.list = "group"`): `SentWithTile`, `AttachmentTile`, `OutputTile`, under the step, inside its card. |
| The cuts come from `truncate.ts` (`TITLE_LINE`, `PREVIEW`), `clamp2`/`clamp3`, `clamp(n)` in `tileBodies.tsx`, and `lean` bodies | True. Nothing else cuts text, but `lean` bodies, `SmallCodeWell`, `TileFooter` and `ContainerCard` also leave content out. |
| A step's card is `#step-<id>` and an address scrolls it to the middle | True (`useCardRef`, `go` in `useStepsList`, `block: "center"`). The page keeps `scroll-padding-top` equal to the site's bar (`useHeaderCompact`). |
| Expand all (BP-03) opens parts and sessions only | True, with a comment that BP-04 adds the steps. |
| A step's window has Back and Next that set `open` | True; they never touch what the page shows beyond opening the session holding the step. |

## What each tile kind clips today, and what its full form shows

| Tile kind | Short form clips | Full form shows |
| --- | --- | --- |
| Prompt | Title on one line; key text two lines (desktop) or one line at 13 (phone), as a plain preview without its line breaks; the response on one line with its breaks folded to spaces; the foot's facts to three, on one line | Title wrapped; every line of the key text, as written, 15/22 Text on the notepad layer; the whole response with its breaks; every fact, wrapped |
| Agent | Instructions' first line, one line; tools to 3; its prompts folded behind Show prompts; each inner prompt two or three lines, title on one line | Instructions' first line wrapped; every tool; every prompt in it, each in full; no Show prompts |
| Team | Agents' names and models on one line each; agents folded behind Show agents; each agent's own prompts behind Show its prompts | Names and models wrapped; every agent and every agent's prompts, each in full; no Show agents or Show its prompts |
| Manual step | Two of its steps, behind Show all steps | Every step; no Show all steps |
| Tool | Scopes on one line; how it was connected left out | Scopes wrapped; how it was connected |
| Decision | Two answer lines and two pipeline lines; each answer line on one line | Every line, wrapped, and the expected answers |
| Retrieval | The index, the query and keyword search left out | Those lines too |
| System prompt | Two lines | Every line, as the window draws it |
| Dataset | Description on one line; columns on one line | Both wrapped |
| Repository | Description two lines; its use on one line | Both uncut |
| File | Preview two lines; the note one line | The whole preview; the note uncut |
| Code | Three lines, behind Show all n lines | Every line; no Show all n lines |
| Check | Pass criteria two lines | Every line |
| Inside a grouped step (sent with it, attachments, outputs) | Kind line on one line; text two lines; code six lines | Wrapped; every line; every line of code |
| Every tile | Kind line on one line | Wrapped |

A Result on the List is not a step and has no Show all.

## Plan

- Part 1: `stepFull.tsx` in compose: the page's `StepsFullContext` (`isFull`, `toggle`), each top-level tile's scope (`TileFullScope` in `ListTile`), `useTileFull` for the tile and everything inside it, and `ShowAll` (the brand `Button`, secondary, 28/36, `SHOW_ALL` and `showAllStyle` in `tileRecipes.tsx`) as each card's last child. `WHOLE` and `wholeIf` in `truncate.ts` undo a cut. Each clip in the table reads `useTileFull`. Without the context (the composer, the map, `PieceView`) nothing draws or changes -> verified by: `bp04.full.test.tsx` (prompt, dataset, code, grouped step; double click; select; keyboard; phone; composer).
- Part 1: `StepsList` holds `fullIds`; Expand all fills it with every step, Collapse all empties it -> verified by: `bp04.full.test.tsx`, `bp03.sessions.test.tsx` untouched.
- Part 2: the state lives in `StepsList`, so a fold keeps it; `go` lands a step shown in full on its top (`block: "start"`) -> verified by: `bp04.full.test.tsx`.
- Part 3: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`; `e2e/build-page/bp-04.spec.ts` films state 3 and Expand all at 1440, 1180, 900, 390 in both themes into `design/audits/bp/bp-04/`.
