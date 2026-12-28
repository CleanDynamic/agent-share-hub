# RE-15: post your version

Branch `re-15-post-your-version`. Pull request title: **RE-15 what you made becomes a credited rebuild, only when you say so**.

The target is `11-post-your-version.jpg`: the site's rebuild page and viewer as they are.

## Part 0: plan

Read `startRebuild`, `matchNodes`, `changeSet`, `rebuildReadiness`, `getRebuildDraft` and `create_draft`'s `rebuild_of`. The list (RE-12) is not a draft. This is the one place it becomes one.

## Part 1: from the list, or the chat

**Post your version**, on a finished making and in its panel. From a chat: "Your version is done. Shall I prepare it to post?" Only after a yes.

It makes a rebuild through `startRebuild`, so the credit is frozen as always, then puts in what was recorded: the changed prompts and variables, steps left out, steps added, and what they saw at each Check. It starts from the copy they made it from, not from the build as it is today. If those differ, say so once, in the composer.

- If they already have a draft rebuild of that build, it asks whether to use it.
- With nothing changed, it says what a rebuild needs, in the words `rebuildReadiness` has, and offers to write the builder a comment instead: their output on the result, prepared and not posted.
- Values that are theirs, such as a firm's name or a folder, are listed before the draft is made, each to **show** or **make a variable**.

An AI can go further with the first half's method, reading what was really made. It uses the breakdown (RE-02) with the rebuild as its draft.

## Part 2: after

The making stays in the list, with a link to the draft and then to the post. The builder hears "rebuilt your build", as today, and only then.

## Part 3: tests

Three changes come through as three marked changes and nothing else does. The credit is right after the builder renames their build. A firm's name made a variable is in no node. An existing draft. Nothing changed. No draft is ever made without the yes.
