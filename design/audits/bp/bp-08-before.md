# BP-08 before

Checked against `main` at `270bb8b`, after BP-07 (#599).

## Questions and Dead code seen, BP-00 to BP-07

BP-00 (#591) and BP-01 (#592) have no report in their pull request descriptions, so they have no lines here. The inventory BP-00 wrote is `inventory.md`.

| From | Kind | Line | What BP-08 does |
| --- | --- | --- | --- |
| BP-02 (#593) | Question | Should the import row say "(.json)" too, to match the `.md` row? | Left as BP-02 wrote it ("The build file, to import"). The prompt's wording stands; carried as a question. |
| BP-02 | Dead code | `stepsMarkdown` (`readerSteps.ts`) is no longer called by the page; only `lib/build/index.ts` and tests use it. | Removed (Part 2), with its export, the helpers only it used, and its test assertions. |
| BP-02 | Dead code | The test id `build-copy-for-ai` remains on the Copy button. | Kept: ids stay. |
| BP-03 (#594) | Dead code | In `SessionHead`'s composer branch, `named` with `onOpenWindow` and the `readerMenu || readerExtra` span can no longer be reached. | Not removed. `readerMenu` and `readerExtra` still reach the composer branch when a reader List has no `onOpenSession` (the List in a post's piece, `PieceView.tsx`). Reported again under Dead code seen. |
| BP-04 (#595) | none | | |
| BP-05 (#597) | Question | Should the "How it starts" group read "How it runs", as the picture and the prompt say? | Carried as a question: "How it runs" is in README Decision 9, but the group's label is `whatYouNeed`'s, shared with the composer's previews and tests. |
| BP-06 (#598) | Question | Should picking a step on the Map, or Escape, also be announced? | Carried as a question. |
| BP-06 | Question | Should a part head show the light when its part is folded? | Carried as a question. |
| BP-07 (#599) | none | | |

## Assumptions

| Premise | Found |
| --- | --- |
| `readPostFold` has a reader left | False: it went with BP-01. Nothing to remove. |
| BP-02 removed the button that calls `downloadPortable` | False: Download is a menu, and its second row ("The build file, to import") calls `downloadPortable`. Kept. |
| Nothing calls `stepsMarkdown` | True outside tests: only `lib/build/index.ts` re-exports it, and about twenty test files call it. |
| Nothing draws `EngagementRow variant="page"` | True outside tests: BP-01 took the row off the build page. Its tests still drew it. |
| A `SCRATCH` comment was copied from the patch | False: none in `src` or `e2e`. |

## Plan

- Part 1: CONNECTIVITY.md section 8's Build page row and a section 3 table for Copy, Show all, Show less, Expand all and Collapse all. "Copy for AI" out of code comments, tests, the `onCopyForAI` prop (now `onCopy`), CONCEPT.md, HANDOFF.md and the SW and CS prompts. The head's labels in `HEAD_ACTIONS_COPY`. Verified by: `grep -ri "copy for ai" src e2e`, `npx tsc`.
- Part 2: remove `stepsMarkdown` and what only it used; remove `EngagementRow`'s `page` branch (Share, `compact`, the comment-box focus) and the imports only it used. Verified by: `npm test`, `npm run lint`.
- Part 3: `design/audits/bp/interactions.md`. No code.
- Part 4: `e2e/build-page/build-page.spec.ts`, the desktop and phone walks. Verified by: running it in the `desktop` project.
- Part 5: `design/audits/bp/final.md` and its pictures in `design/audits/bp/bp-08/`; the README's Order table closed.
- Part 6: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the spec.

The branch is `claude/funny-pasteur-z1r3d4`, as this session must push to, not `bp-08-words-and-cleanup`.
