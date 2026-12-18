# MC-15: words, cleanup and the full walk

Branch `mc-15-words-and-walk`. Pull request title: **MC-15 the build page line, words and the full walk**.

## Part 1: the build page line

A build composed through the connector shows one line under the builder on `/b2/:slug`: "Composed with <tool> from <n> sessions in <n> tools · prompts quoted from their sessions", or "· <n> prompts rebuilt" when any were. Picture `06-proposed-build-line.jpg`. Copy in the build page's `*_COPY`.

## Part 2: words

Search `src/` and `supabase/functions/` for "pipe", "verbatim and complete", "whole conversation", "Sessions arrive through", "No connections" and the old connector wording; replace with the reference README's words. A harness is never an "app".

## Part 3: cleanup

Remove code the series made dead, listed per prompt. Keep old import rows and old proposals readable.

## Part 4: the full walk

`e2e/connector/walk.spec.ts` walks: connect with the four switches; a raw send from a session fixture; a composed draft; the hub with groups, sources, reads; Manage and Disconnect; the composer's source panel; the build page line; a raw Claude Code session whose commands, plan and edited files land inside their steps under the tile rule. Frames are read as contact sheets beside every reference picture.

## Part 5: the contract

Re-read `.claude/skills/buildgallery-extractor/SKILL.md` against the code and correct anything that drifted. Run the full test list and the conformance suite.
