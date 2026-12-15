# Series PV-00 to PV-07: the picture viewer

Pressing a picture anywhere on the site opens it the way X opens a post's media:
- **Phone:** full screen, swiping up through that build's pictures and then its Map.
- **Desktop:** the picture beside a panel of the post's words, actions and comments.

The reference is `design/reference/picture-viewer/`. Its README holds every measurement. Its two films and its pictures are the target, and they were drawn on the live build page from the page's own parts.

This file is `design/prompts/pv-series/README.md`. Every prompt sits beside it as `PV-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/pv-series/PV-00-foundation.md`". Every prompt reads this file, `design/reference/picture-viewer/README.md` and `design/prompts/cs-series/CONNECTIVITY.md` first.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first: Lovable commits straight to main.
- **Branches and pull requests:** branch `pv-nn-<name>`, a commit at the end of every part, and one pull request titled as the prompt says.
- **Plan first.** Part 0 of every prompt writes `design/audits/pv/pv-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found;
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `a4b435f` (15 December 2026). Where a name or behaviour differs, follow the code, do the nearest correct thing, and list the difference. Never invent a table, a column, a function or a token.
- **Surgical.** Every changed line traces to the prompt. Dead code you did not create goes under `Dead code seen`.
- **Questions.** Miles is not watching. Take the safer reading, carry on, and put the question in the report.
- **The report** goes at the end of the pull request description, under these headings:
  - `Done`;
  - `Differences from the prompt`;
  - `Questions`;
  - `Dead code seen`;
  - `Checks run`;
  - `Pictures`, beside the reference picture each matches.

## House rules

- **Reuse the site's own parts.** The viewer adds no new look. It takes:
  - **From the existing viewer:** the backdrop, the round buttons and the ALT badge (`MediaViewer.tsx`, `shade.ts`).
  - **From the build page:** the byline, the "From step n" line, the post's paragraphs and the comments (`Comments`).
  - **From the existing icon sets:** `MobileIcon` and `Glyph`.
  - **The fills:** the page's control fill and card surface.

  No new colour, radius or shadow. No hex. Measures live in one recipe module, `src/components/post/media/viewerRecipe.ts`.
- **No new dependencies.** The swipe, snap and pinch are written with pointer events, as `MediaViewer` already does its swipe.
- **Copy:**
  - Sentence case, no em dashes.
  - Every string in a `*_COPY` object.
  - CONNECTIVITY.md's words.
  - No page repeats a word: on desktop there is no Comment button, because the comments are in the panel; on the phone there is no byline, because one picture was opened.
- **Motion:**
  - The open, the slide between items, the caption opening and the panel's height change, each 200 to 300 ms with the composer's easing.
  - Under reduced motion every change is immediate.
- **Accessibility:**
  - The viewer is a dialog with a title.
  - Focus stays inside and returns to the picture pressed.
  - Escape closes; Left and Right move on desktop, Up and Down on the phone.
  - The caption's open state is a button with `aria-expanded`.
  - The Map keeps its own keyboard behaviour.
- **Scope:** one build's pictures, then its Map. Never another build's, never a feed's next post.
- **Tests:** run `npm test` after every part. Before the pull request, run `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit` and the Playwright walks the prompt names.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| PV-00 | Foundation: audit, the recipe module, the walks from the reference moved under `e2e/picture-viewer/` | no |
| PV-01 | What the viewer shows: `viewerItemsOf`, captions, step lines, the Map last | no |
| PV-02 | The phone viewer: vertical snap, centring, the bottom block, the caption opening, the end, swipe to close | no |
| PV-03 | The Map in the phone viewer | no |
| PV-04 | The desktop viewer: stage, arrows, counter, panel, action bar, comments, the smooth change | no |
| PV-05 | The live Map in the desktop viewer | no |
| PV-06 | Every page opens it: Home, profiles, OpenBuilds, Library, attachments | no |
| PV-07 | Words, cleanup, both walks filmed again against the reference | no |

PV-02 and PV-04 can run on separate branches once PV-01 has merged. PV-03 follows PV-02, and PV-05 follows PV-04.

## Decisions

1. **One viewer, two layouts.** The viewer replaces today's `MediaViewer` body. Below 768 it draws the phone layout; from 768 it draws the desktop layout. `MediaViewerProvider` and `useMediaViewer` stay as the way in, and every existing caller keeps working.
2. **The items are the build's, not the grid's.** Today a press opens only the pictures of its own grid. From PV-01 a press opens every picture the build's post shows, in order, on the one pressed, then the Map.
3. **A caption is the post's own text.** It is the paragraphs between the previous picture and this one, drawn by the post's own renderer, so reference links keep working. A picture with no paragraphs before it has its ALT text as its caption, and one with neither has none.
4. **The Map is live.** It is the build page's own Map component (`MomentMap`, or `ReaderMap` where it has no sessions to place), with its own selection and windows. It is never a picture of the Map.
5. **The actions are the build's.**
   - **Phone:** Comment, Rebuild, Like, Save and Share, with the build's counts.
   - **Desktop:** Rebuild, Like, Save and Share, with the comments below them.
   - Each does what it does on the build page, through the same hooks (`useSaveAndShare`, the rebuild link, the like toggle).
6. **Nothing follows the last item.** The phone gives a little at the end and settles. Desktop hides the next arrow.
