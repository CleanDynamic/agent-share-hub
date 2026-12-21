# The step viewer: reference for ST-00 to ST-05

Pressing a step opens it full screen, the way a picture opens in the picture viewer (`design/reference/picture-viewer/`). The viewer shows:
- the step in full;
- what was sent with it;
- what it made;
- where that is used later;
- the step's own comments and suggestions.

You move through **that build's steps only**. On the phone you swipe up; on desktop you use the arrows. The build's Result comes last, and then the viewer stops.

The structure, spacing, hierarchy and positions are the picture viewer's. Only the content is a step's. Anyone who has used one viewer knows the other.

The films and pictures were drawn on the live build page (`/b2/<slug>`, using the BP series' example build in `e2e/build-page/build.ts`). The viewer in them is a prototype script laid over the page, built from the page's own parts: the step card, the prompt box, the number badge, the file chips, the comment box and Tom's suggestion as `Comments` draws it. **The prototype is the target to match, not code to copy.** The series builds the viewer as real components.

| Path | What it is |
| --- | --- |
| `openbuilds-step-viewer-phone.mp4` | 390 × 844, dark, 41 s, in this order: (1) Step 6 opens from its card; (2) the prompt scrolls to its response; (3) the suggestion sheet opens, scrolls and closes; (4) a swipe through Steps 7 to 22 to the Result; (5) the end gives and settles; (6) a swipe down closes the viewer |
| `openbuilds-step-viewer-desktop.mp4` | 1440 × 900, dark, 36 s, in this order: (1) Step 6 opens from its card; (2) the panel scrolls to its suggestion and back; (3) next through Steps 7 to 22 to the Result; (4) Close |
| `pictures/phone-1-page.jpg` to `phone-8-end.jpg` | The phone states in order: page, open, prompt in full, suggestion, code, check, file, end |
| `pictures/desktop-1-page.jpg` to `desktop-7-end.jpg` | The desktop states in order: page, open, suggestion, code, prompt, agent, end |
| `source/step-viewer.js.txt` | The prototype overlay, phone and desktop: every measurement and behaviour in one place |
| `source/steps.json` | What the viewer showed for each step of the example build: the expected output of `stepViewerItemsOf` on the fixture |
| `source/make-steps.py.txt` | How `steps.json` was worked out from the fixture: numbering, Sent with it, Made, Made by and Used in |
| `e2e/step-viewer/film.spec.ts` (moved from `source/film.spec.ts.txt` by ST-00) | The Playwright walk that filmed both, now driving the real viewer. It uses the BP fixture, `e2e/a11y/fakeDb` and `e2e/build-page/storage` |

## What a step shows

The example is **Step 6, "Write the engine from the rules table"**.

| Line | What it holds | Step 6 |
| --- | --- | --- |
| Number and kind | The step's number badge, its kind and its model | 6 · Prompt · Opus 5.5 |
| The step in full | One of the following, by kind:<br>• **prompt:** the text and its Response<br>• **code:** every line, numbered<br>• **file:** name, what it is, size<br>• **check:** what was tested, what passing means, and "n of m pass"<br>• **agent:** its instructions and when it runs<br>• **decision:** the question and its answer<br>• **done by hand:** its lines | The 70-word prompt, then "Response · Wrote iht.ts with 5 constants and 4 functions…" |
| Title | The step's title | Write the engine from the rules table |
| Place | "Step n of N · Session s · harness" (desktop adds the day) | Step 6 of 22 · Session 3 · Claude Code |
| Sent with it | The pieces nested in it (n.m), then the outputs it uses, each as its step's number and its chip | 6.2 planning-desk/iht-engine · 3 iht-rules-2026-27.md · 5 estates-clean.csv |
| Made | What this step made, as number and chip | 7 src/engine/iht.ts |
| Made by | On an output: the step that made it | (Step 7: 6) |
| Used in | The later steps that use this step or what it made, as numbers | 8 9 10 12 14 |
| Conversation | The step's own comments and suggestions, as the step window draws them | 1 suggestion (Tom Okafor's, with his added line marked) |

**The rules for these lines:**
- A line with nothing in it is not drawn.
- Every number moves the viewer to that step. A sub-piece (6.2) opens its own window above the viewer, as the step window's Sent with it rows do today.
- **Items:** every numbered step in the order the page numbers them (22 in the example), then the Result. Sub-pieces are not items.

## Measurements

### Phone

**Frame (the picture viewer's):**
- the `VIEWER_SCRIM` backdrop;
- the round Close at 16, 16;
- a vertical track, one item per screen, snapping;
- past the last item it gives at most 70 and settles;
- swipe down to close.

**The step card** (in the place of the picture):
- **Size and place:**
  - 16 from each side, between 72 from the top and 16 above the bottom block;
  - as tall as its content up to that space, and **centred in it**, as a picture is.
- **Look:** the page's card surface, the site's 12 radius, padding 16, 12 between its parts.
- **Head:** the number badge (the tile's own), then the kind and model at 13.
- **Prompt and system prompt:** the tile's own prompt box, the whole text at 15 on 22, padding 12 and 14. The Response follows: label 13, text 14 on 20, in the tile's response colours.
- **Code:** the site's mono at 11 on 17, line numbers in the label colour, inside a hairline frame.
- **File:** a hairline frame holding the file's chip, its one line at 15 on 22, and its size at 12 in mono.
- **Check, agent, decision and done by hand:** the same box as a prompt with a hairline in place of the prompt's colour. The result ("40 of 40 pass"), "Runs" or the answer goes under it, styled as the Response.
- **Overflow:** a card taller than its space scrolls inside, and its last 40 fade until the end is reached.

**The bottom block**, 20 from each side, 12 between lines, from the top down:
1. **Title:** 16 on 22 at 600, at most two lines.
2. **Place line:** the label mono at 13, in the label colour.
3. **Sent with it, Made, Made by, Used in:**
   - A two-column grid: the label in mono at 12, line 24, in the label colour; the pieces wrap beside it.
   - Columns 12 apart, rows 8 apart.
   - A piece is the number badge and, for a file or piece, its chip (the page's own chip with its colour, or the same shape with a hairline), 6 apart.
4. **Pills:**
   - 40 high, 8 apart, on the page's control fill.
   - Comment, Suggest an edit and Rebuild from here share the width. Copy and Save are 40 rounds.
   - `MobileIcon` at 20, counts 16 at 600, and a count of 0 is not drawn.
   - Comment carries the step's comment count; Suggest an edit carries its suggestion count.
5. **Comment box:** the site's own, 12 from the bottom. Its placeholder is "Comment on Step n", and it changes with the step.

**The conversation sheet:**
- **Opening:** Comment or Suggest an edit brings it up from the bottom, eased.
- **Shape:** 72% of the screen, card surface, top corners 16, a 36 × 4 handle.
- **Contents:**
  - the heading is the fact, "1 suggestion" or "3 comments · 1 suggestion", at 16 on 22 at 600;
  - then the step's conversation as `StepConversation` draws it, scrolling under a 12 fade at its top;
  - then the comment box at its foot.
- **Closing:** swipe it down.

**The Result**, the last item:
- **Card:** "Result" in the kind's style, then the build's result at 20 on 28 at 600.
- **Block:** the build's title, then "End of the build · 22 steps", then the build's own pills from the picture viewer (Comment with the build's count, Rebuild, Like, Save, Share). The comment box posts to the build.

### Desktop

**Frame (the picture viewer's):**
- the stage is the screen less a 400 panel;
- the round Close at 16, 16;
- previous and next rounds at the middle of each side of the stage, each hidden at its end;
- the counter "6 / 22" on `PICTURE_SHADE` at the top centre of the stage, reading "End" on the Result.

**The step card** in the stage:
- **Size and place:** at most 720 wide (and 104 in from each side), as tall as its content up to the stage less 64 at the top and the bottom, and centred.
- **Look:** padding 24 and 28, 16 between parts.
- **Head:** kind at 14.
- **Prompt:** 17 on 26, the box padding 16 and 18. The Response is 15 on 22.
- **Code:** 13 on 20.

**The panel:** the card surface, a 1 px left rule, padding 24. In order:
1. **Place line:** mono 13, with the day: "Step 6 of 22 · Session 3 · Claude Code · 25 Nov".
2. **Title:** 8 below, 17 on 24 at 600.
3. **Sent with it, Made, Made by, Used in:** 16 below, the phone's grid with labels at 13.
4. **Action bar:** 16 below, the picture viewer's bar.
   - Full width, with a 1 px rule above and below and 4 inside each.
   - Suggest an edit (with its count), Rebuild from here, Copy and Save, spread evenly: icons 22, 44 targets.
   - No Comment: the conversation is directly under it.
5. **Heading:** 16 below. The fact: "1 suggestion", "2 comments · 1 suggestion", or "No comments".
6. **The conversation:** the step's comments and suggestions as `StepConversation` draws them, then the comment box ("Comment on Step 6"), all scrolling inside the panel.

On the Result, the panel holds:
- "End of the build · 22 steps", the build's title;
- Rebuild, Like, Save, Share;
- the build's comments.

**Moving.** This is the picture viewer's movement:
- The card slides out to the left and the next comes in from the right.
- The panel's old lines fade out over the first half and the new ones fade in over the second.
- The block's height eases between the two.

### Both

- **Opening:** the step's card on the page grows into the step card in the viewer, and the rest fades in over the second half.
- **Words:**
  - The viewer's words are the site's: Prompt, Response, Sent with it, Made, Made by, Used in, Suggest an edit, Rebuild from here, Copy, Save, Comment on Step n, No comments.
  - Nothing is said twice: the title is not repeated inside the card, there is no Comment button on desktop, and no byline appears on either.
- **Scope:** one build's steps, then its Result. Never another build's steps, and never a feed's next post.
