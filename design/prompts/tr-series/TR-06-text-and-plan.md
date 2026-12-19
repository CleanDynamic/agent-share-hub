# TR-06: Text and Plan

Branch `tr-06-text-and-plan`. Pull request title: **TR-06 Text outputs and the Plan view**.

Reference README Decisions 7 and 13, the stored shape. Research `03-plan.md`, with `04-tile-structure.md` deciding its home. Pictures `02-step-with-pieces.jpg`, `06-window-plan.jpg`.

## Part 1: the kind

- Migration, written not applied: a `text` row in the registry.
- The payload reader. Text and items are shown as text; Markdown is drawn with the site's existing safe text rendering only, never as HTML.

## Part 2: the tile

Inside its step. Text: "Text", heading, two lines. Plan: "Plan · Proposed approach" or "Plan · Recorded task list", heading, the first two items, footer "4 items · revised in 5.1", "Open plan". A revision's eyebrow is "Plan · Revision of 4.1".

## Part 3: the window

Inputs, Plan (the approach text, then numbered items), Recorded item states (one row per item, the source's own words, and one line naming where and when they were recorded, "Not checked by OpenBuilds"), Revisions, Facts, More details. Footer: Copy as recorded, Copy as a fresh checklist (every item open; the record is unchanged). No ticks, no completed totals.

## Part 4: editing

After review the builder can edit the text and items; recorded states stay as recorded and are labelled with their source. There is no separate blank Plan form; Part 5 makes one from pasted Text.

## Part 5: making one by hand

Add step › Inside Step › Text (TR-10) opens one screen:
- Text: a pasted box. Shown as text, never rendered.
- "This is a plan": sets `variant: "plan"` and splits the text into items, one per numbered or bulleted line; the builder can fix the split. Item states stay empty unless the builder types them, and those are labelled "You said".
- "It revises an earlier plan": a picker of the plans earlier in the build; sets `plan.revision_of`.
- "I pasted only part of it": sets `completeness.cut_by_source` with no count (TR-09).

This is the hand path for people whose harness has no import (Claude.ai, ChatGPT, Gemini, any chat).

## Part 6: tests

A pasted numbered list ticked as a plan becomes four items with no states; a revision picked by hand links both ways; the fixture's 4.1 and 5.1 draw and link both ways; Copy as a fresh checklist has no states; Markdown with a script tag shows as text.
