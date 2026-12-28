# RE-16: suggest a better step from a chat

Branch `re-16-suggest-from-a-chat`. Pull request title: **RE-16 an AI prepares a suggestion, a person sends it**.

The target is `12-suggestion.jpg`: the site's suggestion viewer as it is.

## Part 0: plan

Read `post_proposals`, `prepare_reply`, comments that carry work (`work_kind`, its snapshot, `used_at`), and the suggestion viewer with "Changed since" and Keep my later edit. A suggestion prepared here ends as exactly the comment the site already makes. Nothing new is drawn to read one.

## Part 1: one tool

**`prepare_suggestion`**: the step's address, the new text or fields, what is different in a sentence, and why in at most 400 characters. From a making, it fills in what was changed and what the Check showed.

- One step, one change. More than one step is a version of their own: say so, and offer RE-15.
- The server works out the difference. It never repeats the AI's account of it as fact.
- If the step has changed since they started, the answer says so and shows both.
- It is kept as a new kind in `post_proposals`: private, 7 days, at most 10 a day, as help posts are. Under **Prepare posts and replies**.

The migration adds the kind. Until it is applied, the AI gives the person the text to paste into Suggest an edit.

## Part 2: sending it

The review page shows the site's own two-column difference, the reason in a box they can change, and **Send suggestion** or Discard. When nearly every word changed: "This replaces most of the prompt. Read both."

## Part 3: for the builder

- Suggestions a step already has are shown before another is sent, so the same one doesn't come twice. A match, word for word, isn't sent.
- In a build's own settings: **Suggestions** from anyone, from people you follow, or paused.
- Open and Used stay the only states. A builder who doesn't want one can reply, or leave it.

An AI never offers this more than once for a step, and never goes through a build making them.

## Part 4: tests

Prepared, changed, sent, used and credited. The step changed in between. Paused. A second the same. Eleven in a day. A connector token trying to send one is refused by the database.
