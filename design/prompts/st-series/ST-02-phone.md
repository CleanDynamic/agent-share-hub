# ST-02: the step viewer on the phone

Branch `st-02-phone`. Pull request title: **ST-02 the step viewer on the phone**.

Match `openbuilds-step-viewer-phone.mp4` and `pictures/phone-*.jpg`, with the measurements in the reference README's Phone section.

## Part 0

Plan file. Record:
- how the picture viewer's phone layout takes an item, and where a step item plugs in;
- the step card's parts ST-00 found, and how each is drawn alone.

## Part 1: the step card

In the picture's place, draw the step card for the item's kind:
- **prompt and system prompt:** the whole text, then the Response;
- **code:** every line, numbered;
- **file:** chip, line, size;
- **check:** "n of m pass";
- **agent:** "Runs";
- **decision:** the answer;
- **done by hand:** its lines.

Each comes with the number badge and "kind · model" head.

The card is as tall as its content up to its space, and centred in it. A taller card scrolls inside, with the 40 fade at its foot until the end is reached. The reader window's leftover sections (ST-00's `No place yet`) go under the Response.

## Part 2: the bottom block

From the top down:
1. the title, two lines;
2. the place line;
3. Sent with it, Made or Made by, and Used in, as the grid in the reference;
4. the pills;
5. the comment box, with "Comment on Step n".

Every number moves the track to that step. A sub-piece's number opens its window above the viewer.

**The pills:**
- Comment (comment count), Suggest an edit (suggestion count; Edit for the builder) and Rebuild from here share the width. Copy and Save are rounds.
- Each does what the piece menu does, through the same hooks.

## Part 3: the conversation sheet

Comment or Suggest an edit opens the sheet:
- **Heading:** its fact, "1 suggestion" or "3 comments · 1 suggestion".
- **Contents:** `StepConversation` for the step, then the comment box at its foot.
- **Behaviour:** it scrolls inside, and swiping it down closes it, with focus back on the pill.
- **Comment:** opens it with the box focused.

## Part 4: the Result, the end and close

- **Result:** the last item, as the reference draws it, with the build's pills and a comment box that posts to the build.
- **End:** past the Result the track gives at most 70 and settles.
- **Close:** swipe down closes the viewer from any item, and focus returns to the step pressed.

## Checks

- **Unit tests:** layout numbers come from `viewerRecipe.ts`; Up and Down; Escape; the sheet's focus; a number moves the track; a count of 0 is not drawn.
- **Playwright:** `e2e/step-viewer/film.spec.ts` (phone) runs. Put its frames beside `phone-2-open.jpg`, `phone-3-prompt-in-full.jpg`, `phone-4-suggestion.jpg`, `phone-5-code.jpg` and `phone-8-end.jpg` in the report.
- **Themes:** both, at 390 × 844.
