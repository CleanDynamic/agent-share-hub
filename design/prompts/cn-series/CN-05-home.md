# CN-05: Home brings you back

Look at `page/home-*` and `page/home-answer-*`. Pull request title: **CN-05 Home brings you back**. Branch `cn-05-home`.

## Part 0

Plan file `design/audits/cn/cn-05-before.md`. Record:

- `HomeView.tsx`'s panels;
- `RequestsSection`;
- `FeedPost` and `RebuildPost`'s meta element (`@handle · 1h`);
- the "n new since you looked" pill.

## Additions

**H4. Your threads (F0 choice 4).**
- What it shows: `RequestsSection` becomes "Your threads": topics and step threads you started or replied in that have unseen replies (CN-00), newest unseen first, five at most.
- Rows: the title, then `<space or build> · <n> new`. A row opens the thread at the first unseen reply.
- If there are none, the section is left out.
- Host: the same rows and heading recipe.

**H6, H28. Why a card is there (F0 choice 2).**
- What it adds: on Everyone, one word or two after the time in the card's meta: Following, <space>, or Rebuild of a saved build. On Following, add <harness> only when a followed topic, not a person, brought the card.
- Host: the meta element.
- Never more than one reason per card.

**H3. One act, one card.**
- What it shows: a build posted as an answer is one card. Its text reads "Answers ‘<topic>’"; its meta adds the space. No second card for the reply (CN-00 `groupEvents`).

## Fit

Film Home in these states:

- signed in, with threads and without;
- on Everyone and on Following;
- at 390.

Check:

- the right panel's rows keep today's height;
- the card meta stays one line.

Report the F table.
