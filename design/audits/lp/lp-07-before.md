# LP-07 plan

Checked on `claude/gifted-hawking-ezjdqn` after LP-06. What an import or a composed draft records becomes a proposal the builder answers. No migration.

## Assumptions

- "Source records overlap" means both sessions have a first and a last time, and every one of those times says its zone. One time without a zone makes the session "no times recorded", since nobody can say what it overlapped.
- "Explicit launch links" means the logs name one launch: a Codex thread that started another, or one agent team. A folder or a branch is not one.
- A proposal is worked out from the draft as it stands. It is never stored as a link until the builder groups it.
- The same members means the same kind and the same sessions or steps. After "Not now", fewer of the same members do not ask again; one more does.

## Plan

- Part 1: the readers record a session's place, what repeated and what one setup started; `importRun.ts` keeps them on the session; `linkProposals.ts` works out the groups -> verified by: `linkProposals.test.ts`.
- Part 2: `ProposalPanel.tsx` in the details column -> verified by: `lp07.proposal.test.tsx`; picture 10.
- Part 3: `links` in the build format, its checker and its guide -> verified by: `format/check.test.ts`, `format/draft.test.ts`.
- Part 4: the tests above, and the walk's LP-07 step at 1440 and 390.

## Differences from the prompt

| The prompt or its picture | What was built |
|---|---|
| Picture 10 names the tools in the first sentence. | "Sessions 4, 5 and 6 ran beside each other. Their work came together in Step 14." LP-04 names sessions by number. |
| Picture 10's "Group them" is light and its ticks are squares. | The site's own primary button and tick. |
| The proposal is in the details column. | There at 1180 and wider, with no step selected. Where that column isn't beside the steps, and on a phone, one line above them opens it in a window or a sheet. |
| "The fixture import with three overlapping worktree sessions". | Two Claude Code logs and one Codex log written in the test. Picture 10's third session has no times, so on the sample it is grouped by the one launch all three name. |
| A group with no join is a gap. | Also when the link says `"not_recorded"`. A loop has no join to miss, so it never has this gap. |
| "Turns started by ... a script the import includes". | Only a prompt sent more than once, word for word as the script has it. One the person sent twice is not a loop. |

## Done

- **Part 1:** a Claude Code or Codex import keeps its worktree's name, repository, branch, times and launch on the session, never a folder path. Four proposals come from it: ran beside, repeats (a hook, `/loop`, a schedule or an included script), one for each, and a plan's delegated tasks. A session another one started did not run beside it.
- **Part 2:** the panel says what was found and why, with members ticked, the join when the build shows one, and the sentences open to edit. "Group them" stores the link and each session's word of the others. "Not now" stores only that it was asked. Undo takes either back. A session that joins a group already there is proposed as an addition to it.
- **Part 3:** a link with a `kind` is one of these groups. A part the document does not hold is an error, two links with one id are an error, and a group with no join is a gap. A composed draft's links wait on its first session until the builder answers.
- **Part 4:** `linkProposals.test.ts` (15), `lp07.proposal.test.tsx` (3, in the composer), two format tests. Pictures: `design/audits/lp/lp-07/`, 16, both themes, four widths, no sideways scroll.

### Checks

Results for LP-07 to LP-09 together are at the end of `lp-09-before.md`.

- `deno test supabase/functions/_shared/format/`: 31 passed, 2 failed. The same two fail on `main`: "a label is accepted and turned into its id" and "mc06-iht-rows.json is draftOf's rows".

## For Miles

- The readers and the build format are shared with the edge functions. Proposals from the connector and from uploads read on the server appear only once those functions are deployed again.
