# SW-04 · Groups made on import

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-02 has merged (SW-03 may run beside it). Read the README and `design/audits/sw/inventory.md` table 6. Pull main. Branch `sw-04-import-groups`. Open one pull request titled `SW-04 groups from imports`.

When a builder adds a session from a chat export, the export already says which files were sent with which message. Today those files land as attachments of their prompt or as steps of their own, depending on the reader. After this prompt every import lands as groups, the way the builder pressed Enter, and the builder can see where each file went.

## Part 0: plan

The README's audit file and plan. From table 6, for each reader in `supabase/functions/_shared/intake/readers/` (`claude.ts`, `transcript.ts`, `lovable.ts`) and `src/lib/build/intake.ts`, `buildFileImport.ts`, `repo.ts`: what it keeps of a message's attachments, files, images and pasted code, and what `materialiseProposal` and `addSessionToBuild` turn each into.

## Part 1: readers place tiles in their group

- A file, image, attachment (`attachments[].extracted_content` in `claude.ts`) or pasted block sent with a user message becomes a tile sent with that message's prompt: an attachment of the prompt as `attachments.ts` makes one, or a nested tile for a kind that is not a file (a repository link, a dataset). Order is the order the export lists them.
- A file the harness wrote, or an image it returned, becomes an output of the prompt it answered, linked as "made in step n" already is in `sourcesModel.ts`.
- A reader that cannot tell which message a file belongs to leaves it where it puts it today and the review says so (Part 2). Never guess a group.
- `addSessionToBuild` keeps writing a session in one go and taking it away on failure. Groups are written in the same batch as their instruction, so a half-written group can never be seen.
- Tests per reader with the existing fixtures in `readers/fixtures/`: a message with two attachments, a message with an image, an assistant message that wrote a file, a file with no message.

## Part 2: the review shows groups

Wherever the builder sees an import before it lands (table 6 names it; `ImportingPieces.tsx` while it lands), steps are shown as groups through the List's own tile, with the numbers SW-02 gives. A file the reader could not place sits at the end under "Not sent with a step", each with "Send with Step n" (a select of the session's steps) and "Leave as its own step". Nothing else on the review changes.

## Part 3: where each file went

- The Sources panel (`SourcesPanel.tsx`, `sourcesModel.ts`) adds one note beside the two it has: "sent with step {n}". A file now reads "opened in session 2", "sent with step 3", "made in step 4" or "added by you".
- A tile that comes from an earlier step of the same build (the same file sent again, a picture from Step 3 sent with Step 5) is linked, never copied: its row reads "From Step 3", its window opens the original, and the build counts it once. Match by the source reference the readers already keep (`source-ref.ts`), not by name alone.
- **A linked tile is counted once** everywhere a count appears: a card's file count, What you need (`runtimeNeeds.ts`), the export, the Sources panel. Its second place is a link, not a second file.

## Part 4: the connector

The connector (`supabase/functions/mcp/`) sends sessions through the same shared intake, so Part 1 reaches it. Its own description of what it sends must say so too, or later connector work will undo the grouping:

- Each tool description in `supabase/functions/mcp/` that takes a session says a file, image or pasted block goes with the message it was sent with, as an item of that message, not as a separate message.
- `.claude/skills/buildgallery-extractor/SKILL.md` and `docs/connector/HANDOVER.md` say the same in their vocabulary and contract sections. Change only those lines; the tool names, their annotations and the response shape stay.
- `supabase/functions/mcp/index.test.ts` gains a session with two files sent with one message, landing as one group.

## Part 5: phone

A builder can add a session from a phone today; check the review and the Sources notes at 390 wide in both themes. The "Not sent with a step" rows use the phone row (`PhoneRow.tsx`) with the select opening as the site's phone menu.

## Part 6: check

Reader tests above. `src/test/intake.test.ts` gains a grouped export. Dev page: `?build=grouped` imported from the fixture export, before and after. Screenshots at 1440 and 390 in both themes into `design/audits/sw/sw-04/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`. The edge function bundle check (`src/test/edgeBundles.test.ts`) still passes.
