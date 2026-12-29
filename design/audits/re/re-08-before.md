# RE-08 Part 0: before a breakdown on Drafts

29 December 2026. No migration: everything goes through RE-02's functions.

Drafts today was pictured with the sample hub at 1440, 1180, 900 and 390 in both themes: the drafts panel, the builds found and the sources in the main column, connected tools beside them, and one column on a phone.

## Assumptions

| Question | Taken |
| --- | --- |
| "The panel the hub already uses" | Starting opens `HubSheet`, the sheet Ask your AI and Manage open in. The target draws it as a column; the prompt's words say the panel |
| Where an opened breakdown goes | `/drafts?breakdown=<id>`, in place of Drafts' two panels, as `03-breakdown-on-drafts.jpg` draws it |
| "The way the hub's do" | The hub reads again when the page is looked at again and what it has is over a minute old. So does this, and after each change. Nothing polls |
| ChatGPT's address | `chatgpt.com` can't be reached from this session, so neither address was tried. `?prompt=` is used, which was reported to only fill the box. Copy is always there |
| `/openbuilds make` | A command in Claude Code only. Any other connected coding tool is given a sentence that names the skill |
| Yes | Stores the guess, so the AI reads words and not a bare yes |
| Keep back | Before a draft, the detail's place becomes `kept_back` with a reason only this page writes. No tool can undo it, and `create_draft` and `update_draft` refuse a document that still holds the piece. After a draft, the piece is taken out of it too, asked first |
| What counts as the builder's | Details carried over as they are, by the piece they are in. A step is never one |
| "9 open" | Without the questions, which are first on the page |

## Plan

- Part 1: `StartFromFinished.tsx`, a button beside New build -> verified by: `e2e/connector/breakdown.spec.ts`, each answer, and with no tool connected
- Part 2: `src/lib/breakdown/breakdowns.ts`, `BreakdownRows`, `BreakdownPage`, `BreakdownView`, the composer's link -> verified by: the same walk, `breakdown.test.tsx`
- Part 2, the guard: `_shared/breakdown/kept.ts` in the edge function -> verified by: `supabase/functions/mcp/breakdown.test.ts`
- Part 3: `listBreakdowns` answers null until the tables are there -> verified by: the walk before the migration
- Part 4: HTML as text, someone else's, 390 by keyboard, every width and theme -> verified by: the walk
