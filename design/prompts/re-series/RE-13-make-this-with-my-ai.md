# RE-13: make this with my AI, and making it on the page

Branch `re-13-make-this-with-my-ai`. Pull request title: **RE-13 Make this with my AI, and a build you can make from the page itself**.

The targets are `06-make-this-with-my-ai.jpg` and `10-follow-on-a-phone.jpg`.

## Part 0: plan

Read the build page's side panel and **What you need**, `PhoneBuild.tsx`, `src/components/build/stepViewer/`, the piece menu, `askLinks`, `variablesFor` and `fillTemplate`. The step viewer already shows one step at a time on both sizes: this builds on it, and adds no second viewer.

## Part 1: the button

**Make this with my AI**, above What you need. It opens:

| Choice | Says beside it | Does |
| --- | --- | --- |
| Each harness or chat they have connected | Connected | Copies the line for a harness; opens a chat |
| Claude, ChatGPT | Opens a new chat | A short request with the build's address |
| Follow on this page | No connector | Part 2 |
| Copy | For any other AI | Part 3 |

The request is one sentence, the address, and "Ask what I want changed before you start". Never the build's text: links are cut at about 10,000 to 14,000 characters. Never anything about the person.

The piece menu gains **Use with my AI** on a step, session, part and agent, in one place in its order, with the same choices for that piece. When a piece leans on something elsewhere in the build, the menu's copy says what comes with it: "Also needs: the band rules table, from step 2".

## Part 2: on the page

Works signed out, on a phone, with nothing installed.

- The step viewer gains a bar: "Step 4 of 15", **Copy prompt**, **Done, next**.
- First, the build's variables, once, all together. What they type is put into every prompt that uses it, and marked. Any left blank stays as `{name}`.
- A step for someone to do by hand says what to do, and has no Copy.
- At a Check: what the builder saw, beside "What did you get?" with **As expected**, **Not as expected**, **Skip**. Not as expected offers the nearest matching steps (RE-11) and Ask for help with this step.
- Signed in, it is kept in builds you're making. Signed out, it is kept in this browser and says so, and signing in moves it across.
- Closing it loses nothing. The page then says "You're on step 4", in place of the button.

## Part 3: Copy

A complete text for an AI with no connector: the build's outline, then the first part in full, with its pieces, variables, Checks and credit, and the address. In numbered parts when it is long, each saying "Part 2 of 4" and what comes next. Nothing is dropped quietly: a file that can't be copied as text is named, with its link.

## Part 4: tests

Every choice, signed in and out. A variable used in three prompts. A 100-step build at 390: the viewer opens, moves and closes as fast as today. Not as expected, then help. Every address the button makes is ours, and carries nothing private. The keyboard, and a screen reader's words for the bar.
