# LP-05: groups on the page

Branch `lp-05-groups`. Pull request title: **LP-05 sessions beside each other, loops, fan-out and planners as folded groups**.

Reference README Decisions 1, 8, 9. Pictures `01` to `09`, `22`, `23`.

## Part 1: one group component

A group: a heading that states its fact ("3 sessions ran beside each other", "Reviews repeat", "20 agents from 2 setups"), one line of source ("Set up by the builder · branches from the session facts"), its body, and the join line at the bottom ("Their changes were brought together in Step 14"), with "Open group" opening its window. It holds references only.

## Part 2: the four groups

- **Sessions beside each other:** rows for each session (mark, title, "Session 4 · Codex · branch"), the sentences, the join line. Members next to each other in one part fold their steps under the group; a member in another part is a "Linked" row ("in Part 3").
- **A loop:** above its turns, the four lines (When, Then, Continue, Stop) and "4 turns recorded · 2 shown"; the first and last turns shown, the rest folded ("2 turns folded here", Show). Each turn's eyebrow says "turn n".
- **Agents a step started:** inside the step, "20 agents from 2 setups", "Tasks chosen during the work · 6 conversations included", each setup once, "Show the 20 tasks", and coverage ("How many ran at once: Not recorded · 14 conversations were not supplied").
- **A planner:** the plan (TR-06), then "3 delegated tasks" folded under the step, then what combined them; models and tokens as LP-01's facts.

## Part 3: the group windows

Pictures `03`, `05`, `08`: sessions or setups, How they worked together (sentences, source line), Where it came together, Tasks or Turns with coverage, Facts, More details, and one Copy button (LP-10).

## Part 4: everywhere a build is drawn

The composer's List draws the same groups (editable); Home and Builds cards say nothing new; the step viewer (ST) and its Back and Next go through a group's members in order.

## Part 5: tests

Every fixture group draws as its picture at four widths; opening any member opens its own address; folding is view state; a deep link into a folded turn opens it.
