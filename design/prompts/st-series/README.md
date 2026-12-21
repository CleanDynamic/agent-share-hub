# Series ST-00 to ST-05: the step viewer

Pressing a step opens it full screen, as the picture viewer opens a picture. It shows:
- the step in full;
- what was sent with it;
- what it made;
- where that is used later;
- its own comments and suggestions.

You move through the build's steps: swipe up on the phone, arrows on desktop. The build's Result is the last item. Reading a build becomes stepping through it in order.

The reference is `design/reference/step-viewer/`. Its README holds every measurement and the rule for each line. Its two films and its pictures are the target, drawn on the live build page from the page's own parts. Its `source/steps.json` is what the viewer must show for each step of the example build.

This file is `design/prompts/st-series/README.md`. Every prompt sits beside it as `ST-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/st-series/ST-00-foundation.md`".

Every prompt reads these first:
- this file;
- `design/reference/step-viewer/README.md`;
- `design/reference/picture-viewer/README.md`;
- `design/prompts/pv-series/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`.

## When it runs

After PV-05 has merged. The step viewer is the picture viewer's frame with a step's content in it, so it uses PV's frame, recipe module and motion rather than building its own. If PV has not merged, stop at Part 0 and say so in the report.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first: Lovable commits straight to main.
- **Branches and pull requests:** branch `st-nn-<name>`, a commit at the end of every part, and one pull request titled as the prompt says.
- **Plan first.** Part 0 of every prompt writes `design/audits/st/st-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found;
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `4000aef` (16 December 2026). Where a name or behaviour differs, follow the code, do the nearest correct thing, and list the difference. Never invent a table, a column, a function or a token.
- **Surgical.** Every changed line traces to the prompt. Dead code you did not create goes under `Dead code seen`.
- **Questions.** Miles is not watching. Take the safer reading, carry on, and put the question in the report.
- **Pictures.** Take the frames in one walk and read them as contact sheets, not one picture at a time.
- **The report** goes at the end of the pull request description, under these headings:
  - `Done`;
  - `Differences from the prompt`;
  - `Questions`;
  - `Dead code seen`;
  - `Checks run`;
  - `Pictures`, beside the reference picture each matches.

## House rules

- **Reuse the site's own parts.** The viewer adds no new look. It takes:
  - **From the picture viewer:** the frame, track, snap, end, close, stage, arrows, counter, panel, action bar, motion and `viewerRecipe.ts`.
  - **From the build page and step window:** the step card's number badge, prompt box, response line and code block; the file chips; `SentWithSection` and `PartOfSection`'s data; `StepConversation`; the comment box from `Comments`.
  - **From the existing icon sets:** `MobileIcon` and `Glyph`.

  No new colour, radius or shadow, and no hex. Step measures go into `viewerRecipe.ts` beside PV's, under a `STEP` group.
- **No new dependencies.**
- **Copy:**
  - Sentence case, no em dashes.
  - Every string in `STEP_VIEWER_COPY` or the existing `STEP_WINDOW_COPY`, `FULL_PROMPT_COPY` and `VIEWER_COPY`.
  - CONNECTIVITY.md's words.
  - No page repeats a word.
- **Motion:** PV's timings and easing. Under reduced motion every change is immediate.
- **Accessibility:**
  - The viewer is a dialog titled with the step ("Step 6, Write the engine from the rules table").
  - Focus stays inside and returns to the step pressed.
  - Escape closes. Left and Right move on desktop; Up and Down on the phone.
  - The conversation sheet is a dialog of its own, and focus returns to the pill that opened it.
- **Scope:** one build's numbered steps, then its Result. Never another build's.
- **Tests:** run `npm test` after every part. Before the pull request, run `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit` and the walks the prompt names.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| ST-00 | Foundation: audit, the step measures in `viewerRecipe.ts`, the reference walk moved under `e2e/step-viewer/` | no |
| ST-01 | What the viewer shows: `stepViewerItemsOf`, matched to `steps.json` | no |
| ST-02 | The phone viewer: step card, bottom block, conversation sheet, Result, end, close | no |
| ST-03 | The desktop viewer: stage card, panel, action bar, conversation, the smooth change | no |
| ST-04 | Every way in: the build page's step cards, the Map, step attachments, the numbers inside the viewer | no |
| ST-05 | Words, cleanup, both walks filmed again against the reference | no |

ST-02 and ST-03 can run on separate branches once ST-01 has merged.

## Decisions

1. **One viewer, two contents.** The step viewer is the picture viewer's frame given a step item instead of a picture item.
   - Below 768 it draws the phone layout; from 768, the desktop layout.
   - A press says which build and which step. The viewer loads that build's items, opens on that step, and can reach no other build's.
2. **For readers, the viewer replaces the step window.**
   - On the build page, a press on a step opens the viewer, where it opened `FullPromptWindow` or `PartWindow` in reader mode before. Maker mode (the composer, the sandbox) keeps the windows as they are.
   - Everything the reader window shows has a place in the viewer. ST-00 maps each reader section to its place: model, effort and variables go in the card's head and box; "Before you send it" becomes Sent with it. Anything left over goes under the Response in the card, and is listed.
3. **The items are the numbered steps.**
   - Every step the page numbers, in that order, is one item, then the Result.
   - A piece nested in a step (6.2) is not an item. It shows in its step's Sent with it, and pressing it opens its own window above the viewer.
   - Code a step made is a piece of that step too (`6.3 src/engine/iht.ts`). It shows under Made as its number and chip, pressing it opens the code window, and closing that returns to the step at the same scroll position. VW-05 replaces that window with the code viewer. The films show it as an item: skip that screen, and compare `phone-5-code.jpg` with the 6.3 window.
   - Numbers and "n of N" are the page's own, in the viewer and in the tests. Never write the total down: the films say 22, the page says 19 since WD-11, and TR-02 moves made files inside their steps, so it drops again.
4. **The links are worked out, not stored.**
   - Sent with it, Made, Made by and Used in come from the node tree: `parent_id`, `payload.uses`, `payload.made_by`.
   - These are the same reads the step window and the Map's lines already use. ST-01 finds them and reuses them.
5. **The conversation is the step's own.**
   - It shows comments and suggestions whose `node_id` is the step, as `StepConversation` draws them, with Use this for the builder.
   - Phone: a sheet from the Comment or Suggest an edit pill. Desktop: in the panel, under the action bar.
6. **The actions are the piece menu's.**
   - Comment, Suggest an edit (Edit for the builder), Rebuild from here, Copy and Save, through the hooks the piece menu already uses.
   - On desktop there is no Comment: the comment box is in the panel.
7. **Nothing follows the Result.** The phone gives a little at the end and settles. Desktop hides the next arrow and the counter reads End.
