# CS-15 · Words: one term per thing

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-14 has merged. Read `CONNECTIVITY.md` sections 3, 11 and 12. Use inventory table 7, re-run on current main. Pull main. Branch `cs-15-words`. Open one pull request titled `CS-15 words`.

## Part 0: plan

The README's audit file and plan.

## Part 1: on-screen words

Change every on-screen string to section 3's word: builder (not maker), Post (not publish) for making a draft public, part only for a group of sessions, step for a node, harness for Claude Code, Cursor and the like, Report only for moderation. Strings live in `*_COPY` objects; change them there. Don't rename code identifiers unless a prompt in this series already did; code keeps `workstream` for a part, as `making.ts` explains.

## Part 2: the two open words

"Rebuild" and "Use this" each come from one constant (README Decision 6). Leave their values; list every place that reads them so the change, when Miles decides, is one line each.

## Part 3: a test that keeps them out

A test that scans `*_COPY` objects and route titles for the "Words that are out" list and fails on any. `t.evidence` and other token names are code, not copy, and are skipped.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`.
