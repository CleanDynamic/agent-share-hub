# LP-13 plan

The last of the LP series, built after LP-12 on this session's branch. No migration.

## Assumptions

- "Near the new groups" is every file an LP commit touched. In them the Out list is looked for in what a page shows, not in code names or in a file's own text.
- The five reader tasks were walked by a script and by reading what is on the page. No person took them. They show whether an answer is there, where it is and how many presses it takes. They do not show how people read it.

## Plan

- Part 1: each string the series added, and each group, window and Map label as drawn -> verified by: `lp13.words.test.tsx`.
- Part 2: names nothing uses, now against before LP-00 -> verified by: a search of `src/`, both ways.
- Part 3: the composer's four groups, the one part the walk did not have -> verified by: the walk's LP-13 steps.
- Part 4: the five tasks on `cli-plain` and on `cli` -> verified by: the walk's LP-13 step.
- Part 5: the reference README against the code.

## Words

- Nothing the series shows uses a word from the Out list, so nothing was replaced. `lp13.words.test.tsx` keeps it that way.
- "Set up" and "Recorded" follow each link's own `intent`, on the List and on the Map.
- These are left alone, because they belong to earlier series and to other things: "Trace link" (a link to a tracing tool), "Chosen during the run" and "What ends each run?" (AG's, about an agent), and "LangGraph calls this a swarm." (it quotes that tool's own word).

## Cleanup

| Prompt | What it left dead |
|---|---|
| LP-00 | The walk's note about steps still to fill, now that all are filled. Removed. |
| LP-01 to LP-11 | Nothing. No name went out of use between LP-00 and now, and every string in the series' copy is used. |
| LP-12 | A line in a step's Inputs for more than ten tasks. A step's Inputs never list its subagents, so it did nothing. Removed before LP-12 was committed. |

## The reader tasks

`cli-plain` is the build as it was before the series: the same story with no links, and without the steps that only a group explains.

| Task | Plain column | With groups |
|---|---|---|
| Find what makes a review repeat | Not there. Nothing says a review repeats. | On the page: "Set up in .claude/settings.json", with When, Then, Continue and Stop. The file itself is 1 press away. |
| Say which sessions ran beside each other | A near answer that is wrong. "Same stage as Session 4" stands on Session 5, and nothing says Session 6 was with them. | On the page: "Sessions 4, 5 and 6 ran beside each other", with each session under it. |
| Find where their work came together | Not there. | On the page: "Step 14 · Merge the three branches", and it goes there. |
| Copy what another builder needs | One prompt or file at a time, with nothing saying which ones matter. | 1 press: the files, what they need and what stays behind. |
| Say what is missing from the partial fan-out | Not there. The step reads as one prompt that made one file. | On the page: "14 conversations were not supplied". |

The plain build was never told these things, so what this shows is that the groups add the answers. It does not show that people find them faster.

Misreadings the report asks to watch for:

- **Counts read as "at once".** "20 agents from 2 setups" could be read that way on its own. "How many ran at once: Not recorded" stands in the same tile and in the window.
- **Combining read as approval.** The join is a manual step called "Merge the three branches". No group says approved, passed or checked.
- **A definition read as something OpenBuilds ran.** The loop says "Set up in .claude/settings.json", never "Recorded". "4 turns recorded" stands under it as a separate line.
- **One still open.** "Reviews repeat" is in the present tense, so a reader could think it is happening now. "4 turns recorded" is the only thing on the tile that says it is over. A test with people should ask about this.

## The contract

Corrected in `design/reference/loops/README.md`:

- An agent part's `count`, `links_answered`, and groups worked out from the sessions' facts were in the code and not in the stored shape.
- The 20 agents are started by Step 3 of the fixture, not Step 5.
- Where the pictures and the page differ, and that every copy has its own `README.md`.
- Four words the page uses were not in the table. They are in `CONNECTIVITY.md` too.

## Done

- **Parts 1 to 5** as above.
- The walk draws all four groups in the composer and opens each, at 1440 and 390.
- Closing a group's window in the composer sent focus to the page's title. It now goes back to the button that opened it.
