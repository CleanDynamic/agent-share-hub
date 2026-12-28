# RE-09: the site says how the prompts were written

Branch `re-09-how-prompts-were-written`. Pull request title: **RE-09 written from the output, in the composer and on the build page**.

A reader should know whether a prompt is the one the builder sent, and otherwise not be bothered by it.

## Part 0: plan

Read `ComposedPanel.tsx`, `composedDraft.ts`, `composedLine.ts`, the byline in `BuildView.tsx` (about line 656) and `composed_line` in `20270103120000_mc15_composed_line.sql`. Picture a composed draft and a composed build at every width, in both themes. The target is `05-composer-written-from-the-output.jpg`.

## Part 1: the composer

For a `from_output` draft, the composed panel:

- counts the new source among the values: "38 written from the output";
- has one line in place of a card for each prompt: "14 prompts written by Claude from the output", opening a button for each step. No Keep or Remove: writing them was the point, and the builder edits or deletes a step as any other. `rebuilt` prompts keep their cards;
- links to the breakdown.

With a step selected, Details shows "Written by Claude from the output" where "Written by Claude" sits today, and under it "Holds 9 details", which opens them. Editing the prompt clears the tag as it does today. **If an edit takes out an exact value the step held, say so in one quiet line,** "This no longer says `DD/MM/YYYY`", with Put back. It never stops them.

## Part 2: the build page

| Prompts | The line under the builder |
| --- | --- |
| All quoted | As today |
| All written | "Composed with Claude · prompts written from the output" |
| Both | "Composed with Claude · 3 prompts quoted, 14 written from the output" |

A written prompt says "Written from the output" in its details and in the step viewer, where each already keeps a quiet fact. Not on every tile, and not in the feed. Nothing says what it was read from, how many details there are, or that a copy was made.

Long builds: check that parts, sessions and the step viewer hold a build at RE-06's new size. Report what doesn't, with pictures. Fix only what is broken by length.

## Part 3: the migration

`composed_line` also returns `approach`, `written_prompts` and `quoted_prompts`, counting only steps still on the build and not changed since by the builder. For Miles, additive.

Until it is applied the answer lacks these, and the line ends after the tool's name. **"Prompts quoted from their sessions" must never show for a build whose prompts were written.** Check a draft composed before the migration too.

A single step knows from its node's `source_ref.composed.values`. Confirm it reaches the page and carries no path or detail id. If not, stop and say so.

## Part 4: tests

The panel and the line in each form, and before the migration; an exact value taken out and put back; signed out, nothing the page asks for returns a detail, a unit or a path; every width and both themes.
