# ST-00: foundation

Branch `st-00-foundation`. Pull request title: **ST-00 step viewer foundation**.

## Part 0: audit

First check that PV-05 has merged (`viewerRecipe.ts` and the viewer's phone and desktop layouts are on main). If it has not, write the plan file saying so and stop.

Write `design/audits/st/st-00-before.md`. Record each item with its path and line.

**How a step opens today:**
- On the build page (`BuildSteps.tsx`), what a tap (phone) and a click and double-click (desktop) on a step card do: select, open `FullPromptWindow`, or open `PartWindow`.
- The same for a tile on the Map (`MomentMap`, `ReaderMap`).
- The same for a step carried in a post, a comment or an OpenBuilds attachment.
- The step window's Previous and Next in reader mode, and what they move between.

**What the reader window shows, section by section.** For `FullPromptWindow` (reader mode), `PartWindow` and `stepWindowKit.tsx`, list each section in order, and the place the reference gives it in the viewer:
- header, eyebrow and place line (`windowEyebrowOf`, `windowPlaceLineOf`);
- Prompt and word count, Response, Model settings, variables;
- Sent with it and Part of (`SentWithSection`, `PartOfSection`), Before you send it (`BeforeYouSend`);
- the code, file, check, agent, decision and done-by-hand bodies;
- `StepConversation`, `WindowCommentCount`, the footer (Edit, Suggest an edit, Back to the post).

Any section with no place in the reference goes in a `No place yet` list, with what you will do (under the Response, by Decision 2).

**What the viewer needs, and where it is read today:**
- the step numbers (`stepNumberOf` in `src/lib/build/rebuildStored.ts` and in `src/lib/notifications/stepNumbers.ts`): say which the page uses;
- the uses and made-by links the Map draws;
- each step's comments (`useBuildComments`, `usePartCommentCounts`);
- the build's Result node;
- the piece menu's actions and their hooks (Copy, Suggest an edit, Rebuild from here, Save).

**The parts the reference clones, as components:**
- the number badge, the prompt box, the response line, the code block (`CodeBlock` or whatever the tile uses);
- the file chips above a step;
- the comment box inside `Comments`.

For each, say whether it can be drawn alone.

**Icons.** Whether `MobileIcon` has suggest (a pencil) and copy. If it does not, name the nearest existing icon. Do not draw a new one without listing it.

## Part 1: the step measures

Add a `STEP` group to `src/components/post/media/viewerRecipe.ts` holding every step measurement in the reference README (card sizes, padding and type; the links grid; the sheet; the Result), as named constants. Colours come from tokens and `shade.ts`.

## Part 2: the walk

Move `design/reference/step-viewer/source/film.spec.ts.txt` to `e2e/step-viewer/film.spec.ts`. Change it so it drives the real viewer, not the prototype:
- press the step's card;
- scroll the card;
- open the conversation;
- swipe or press next to the Result;
- close.

The walk:
- keeps the phone and desktop runs (`SV_DESK=1`, or two tests);
- takes the same frames into `design/audits/st/films/`;
- is skipped with a message until ST-02 (phone) or ST-03 (desktop) has merged;
- reuses `e2e/build-page/build.ts`, `e2e/a11y/fakeDb` and `e2e/build-page/storage`.

## Checks

- `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
- The walk is listed and skips with its message.
