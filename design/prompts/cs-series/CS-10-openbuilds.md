# CS-10 · OpenBuilds posts carry pieces

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-09 has merged. Read `CONNECTIVITY.md` section 7. Look at `06-openbuilds-post.png`. Pull main. Branch `cs-10-openbuilds`. Open one pull request titled `CS-10 openbuilds pieces`.

## Part 0: plan

The README's audit file and plan. Read `PostView.tsx`, `PostReplies.tsx`, `ReplyBox.tsx`, `AttachPicker.tsx`, `StepTileEditor.tsx`, `LineUpSteps.tsx`, `PostCard.tsx` and `src/lib/openbuilds/attach.ts`.

## Part 1: the same tile and menu

Every attached step, session or part in a post or reply is the composer's tile (CS-01, notepad layer) with its origin line ("from Café homepage by @ana") and the piece menu (CS-05). A reader can quote it, suggest an edit to it, add it to a draft or rebuild from it straight from the conversation.

## Part 2: a reply can suggest an edit

`ReplyBox` can carry a suggestion of an attached piece, drawn and marked as in CS-07. When the post's author built that piece, they see Use this, which runs CS-08's flow against their build; the credit lands on their build.

## Part 3: posts about builds

A post that attaches or links a build makes the build page list "Discussed in <n> posts" under its rebuilds, linking to them. Line up steps stays.

## Part 4: Answered

A post has one state, Answered, set and undone by the person who started it. Remove any reward, prize, price or closing-date display from posts (inventory table 6 lists them); `reward_gbp` and `closes_at` stay in the database for CS-14.

## Part 5: check

Dev page `?shot=post`. Playwright: attach a step, reply with a suggestion, mark Answered. `npm test`, `npm run lint`, `npx tsc --noEmit`.
