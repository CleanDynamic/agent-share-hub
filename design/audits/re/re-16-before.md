# RE-16 Part 0: before an AI prepares a suggestion

29 December 2026. A suggestion prepared here ends as the comment Suggest an edit already makes, so the viewer, Changed since, Keep my later edit, Use this and the credit read it as they are.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| `post_proposals` can hold one | `20270102120000_mc14_post_proposals.sql` | With a new kind, a step for its target and the comment's snapshot. Private, 7 days, ten a day and five open are the table's already |
| `claim_post_proposal` and Discard work for a new kind | the same file | Yes. `post_from_proposal` would take one as a post with no thread, so the table refuses a suggestion that holds a post |
| A suggestion is a `build_comments` row | `Comments.tsx`, `validate_build_comment` | Yes: `work_kind` suggestion, one piece, a snapshot with `was` |
| "Changed since" works when it changed before it was sent | `versionsOf` | Yes, from `was`. So `was` is the step as they started from it when it comes from a making, and as it is now when it doesn't |
| The words a making kept can be sent as they are | `making_steps.changes` | No. They were sent with the person's values filled in. A value they gave goes back to being its variable before anything is kept |
| The site refuses a second the same | `Comments.tsx` | No. Neither does it let a builder pause. Both are rules about the comment, so both go on the comment, for the site's own box too |
| A build has settings | `SandboxCard.tsx`, Build details | Yes, Posts is there. Suggestions goes under it |
| Two versions of a step can be told apart on the server | `markChanges` in `src/lib/social/work.ts` | It is pure, so it moves to `_shared` and the site reads it from there. One rule for both |

## Plan

- Part 1: `20270121120000_re16_suggestions.sql` (the kind, `prepare_suggestion`, `send_suggestion`, `builds.suggestions_from`, the rule on the comment) -> verified by: `supabase/tests/re16-suggestions.sql`
- Part 1: `openbuilds_prepare_suggestion` and its words -> verified by: `mcp/suggestions.test.ts`
- Part 2: the review page at `/drafts/prepared/:id` -> verified by: `PreparedPostPage.test.tsx`, `proposals.test.ts`
- Part 3: Suggestions in Build details, and what the box says when one is refused -> verified by: `suggestionsFrom.test.tsx`, `re16-suggestions.sql`
- Part 4: the tests the prompt names -> verified by: the same files
