# VW-02: the suggestion viewer

Branch `vw-02-suggestions`. Pull request title: **VW-02 suggestion viewer**.

Match these, and the reference README's Suggestions section:
- the stage and its movement in `openbuilds-suggestion-viewer-phone.mp4` and `-desktop.mp4`;
- the panel and block in `pictures/panel-desk-2-suggestion.jpg` and `panel-phone-2-suggestion.jpg`.

## Part 0

Plan file. Record:
- `versionsOf`, `choicesOf`, `resultOf`, `mergeWords` and `creditPayload`;
- what Use this does today: it opens the composer with the suggested piece beside the builder's own;
- where a suggestion is pressed today: the comment's suggestion tile, and a step's "1 suggestion".

## Part 1: items and stage

**Items:** the build's suggestions in time order. The viewer opens on the one pressed.

**The stage:** Current and Suggested, each marked against the step as it was when suggested.
- **Desktop:** side by side.
- **Phone:** tabs (`role="tablist"`) and a sideways swipe, opening on Suggested.
- **Height:** each version is as tall as its words, and the view eases between them.

## Part 2: the Use this bar

For the builder only. Readers see no bar.
- **Desktop:** under the versions. **Phone:** the block's decision slot.
- **The line first:** "Step n changed after @who suggested this." (from `USE_THIS_COPY`) when the step changed since.
- **Keep my later edit:** a checkbox, on by default, shown only when `mergeWords` merges. On it means `both`, off it means `only`.
- **Keep mine:** only when the step changed.
- **Use this:** the primary.
- Each does what `useUseThis` does today. Nothing new is written.

## Part 3: the panel

- Context: "Suggestion on Step n".
- Title: the suggester's name.
- Meta: "time · Step n changed since" (the second part only when it did).
- Text: their note.
- Actions: Open Step n (it opens the step viewer), Copy, Copy link, Report.
- Conversation: the replies, with the box ("Reply to @who") above them.

## Part 4: the fixture question

On the BP fixture, the build page says "Changed since this comment · Step 14 edited" for a suggestion whose step has not changed. Find why (`changedSince` comparing a snapshot that holds only `text` with a live node that holds more). Fix it, or put it in the report.

## Checks

- **Unit tests:**
  - the items' order;
  - two versions and their marks;
  - the bar shows only for the builder;
  - the checkbox shows only when the edits merge;
  - each button calls the choice `choicesOf` gives.
- **Playwright:** the suggestion walk at both sizes, its frames beside the films' in the report.
