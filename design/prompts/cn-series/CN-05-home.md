# CN-05: Home brings you back

Home's job is to catch up with what people posted. Look at `page/home-proposed.jpg` and `page/home-answer-proposed.jpg`. Pull request title: **CN-05 Home brings you back**. Branch `cn-05-home`.

## Part 0

Plan file `design/audits/cn/cn-05-before.md`. Record:

- `HomeView.tsx`'s three panels;
- `RequestsSection` and its read;
- `FeedPost` and `RebuildPost`'s header rows;
- the existing "n new since you looked" pill.

## Additions

**H4. Your threads.**
- What it is: replaces `RequestsSection`'s "<n> open in your spaces". Lists topics and step threads you started or replied in that have unseen replies (CN-00 read points), newest unseen first, five at most. A row reads title, then `<space or build> · <n> new replies`.
- Empty: draw nothing and keep the panel's next section (F5).
- Host: the same panel and section recipe.
- Sits: same heading step as "2 rebuilds of your builds" in the left panel; same row height as today's rows.

**H6 and H28. Why a card is there.**
- What it is: one reason line on a feed card when the Everyone tab is open, or when the card is in Following because of a topic. The reasons are: You follow @<handle>, In <space>, Rebuild of a build you saved, You follow <harness>. Show one only: the most personal reason.
- Host: inside the card, above the author row, in the card's text column.
- Size: meta size, label colour.
- Sits: the card's own row gap.
- Never drawn on Following for a person you follow, because that is why the card is there (F6).

**H3. One act, one card.**
- What it is: a build posted as an answer is one card. Its reason reads "Shared as an answer in <space>", and its body line reads "Answers ‘<topic>’". There is no second card for the reply (CN-00 `groupEvents`).

## Fit

Film Home in these states, beside `page/home-proposed.jpg`:

- signed in, with threads;
- signed in, with none;
- on Everyone and on Following;
- at the phone width.

Check:

- the right panel's height changes only by its rows;
- a card's reason line keeps the avatar's alignment with the title;
- the first feed card's top stays inside the first screen at 1440×900.

Report the F table.
