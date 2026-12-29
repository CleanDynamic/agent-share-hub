# RE-15 Part 0: before Post your version

29 December 2026. The making list (RE-12) isn't a draft. This is the one place it becomes one.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| `startRebuild` freezes the credit | `rebuild.ts`, `fork.ts` | Yes: the title and handle as they are when it is called. It copies the build as it is today, so it needs telling what the steps were |
| A making has their words | `making_steps`, `record_making_step` | No. A change is `what` and `why`, one line each, and neither says whether a step was left out or added. Without the words a changed prompt can't come through as one |
| A finished making knows its draft | `makings` | No. The list can't link to a draft or a post it doesn't know |
| `matchNodes` pairs the copy with the build | `rebuildPairsOf` | Mostly. With a step left out, two untitled prompts can pair one place off, which would mark steps nobody changed. The pairs are known here, so they are written on the draft |
| A Check's result can be put in | `changeSet`, `method.ts` | As evidence, yes, but it counts as a change. What someone saw isn't something they changed |
| An existing draft is found | `getRebuildDraft` | Yes, and `/rebuild/:slug` opens it without asking. From a making it has to ask |
| The connector can make the rebuild | `create_draft`'s `rebuild_of` and `breakdown_id` | It can send a whole build as a rebuild. It can't put a making into one, and no draft is made without the person's yes, so the chat gives the address where they press it |
| The page shows the change list as it is | `PublishControl`, `Compose.tsx` | Yes. Nothing new is drawn there but one line |

## Changes to RE-12's migration

It isn't applied, so it is edited. A change gains `kind` (changed, left_out, added) and `text`, the words as they were sent; a making gains `version_id`, set only in the browser. Both are safe to run over an earlier copy.

## Plan

- Part 1: `src/lib/making/version.ts` (pure: a making and the build's pieces in, the rebuild's pieces out), `forkBuild`'s `adapt`, the choices on `/rebuild/:slug?making=` -> verified by: `version.test.ts`, `rebuild.test.ts`, `RebuildPage.test.tsx`
- Part 1, chat: `record_step` keeps the words, the last step asks, `make-a-build.md` -> verified by: `mcp/making.test.ts`
- Part 2: the row links to the draft, then the post -> verified by: `making.test.tsx`, `re12-makings.sql`
- Part 3: the tests the prompt names -> verified by: the same files
