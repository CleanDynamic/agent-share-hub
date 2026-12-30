# RE-09 before: how the prompts were written

Read on the session's branch after RE-08, 29 December 2026.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| A step knows from its node's `source_ref.composed.values` | `draftOf`, RE-01's and RE-06's migrations | Yes: `{ key, values: { text: { source } }, sha }`. A value's `ref` is taken out before it is stored, and the key is the document's, not a detail's |
| Editing a prompt clears its tag today | `savePromptText`, `ai_written` | **No.** Only the build's description does, by a trigger. A prompt kept "Written by Claude" whatever the builder did to it |
| `composed.sha` can say the builder changed a prompt | what it is made from | Too widely. It covers the whole step, so adding a reply or a model would take a written prompt out of the count. The composer now puts `edited` beside the source when the words change, and the composer, the page and the function all read that |
| The builder can type over a prompt in the composer | `SandboxPage`, `FullPromptWindow` | **No.** Its words change by a variable or by taking a suggestion. Both go through `composePrompts.ts` |
| The build page shows the composed line | `BuildView`, `PhoneBuild` | On a desktop. A phone never drew it, nor the credit for copied work |
| `written_from_output` is in `ai_written` | `draft.ts` | No, so nothing else tags it |

## Plan

- Part 1: `promptWords.ts` (whose words), `exactWords.ts` (a value lost and put back), `WrittenFromOutput.tsx`, one line in `ComposedPanel` -> verified by: `exactWords.test.ts`, `ComposedPanel.test.tsx`, the walk
- Part 2: the line's four forms, on a phone too; "Written from the output" in a prompt's Facts and in the step viewer -> verified by: `mc15.composedLine.test.tsx`, the walk, and a build of 96 sessions and 180 steps
- Part 3: `20270118120000_re09_how_prompts_were_written.sql` -> verified by: `supabase/tests/mc15-composed-line.sql` on a local replay
- Part 4: `e2e/connector/written.spec.ts`, signed in and out, both themes, 1440, 1180, 900 and 390
