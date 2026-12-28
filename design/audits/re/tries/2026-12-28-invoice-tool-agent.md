# invoice-tool, 28 December 2026

A fresh agent played the client, not a connected AI: this session has none. It had only the project folder, and the connector's own code running over a local database with RE-02's migration applied, called one tool at a time. The answers it asked for were given from `result.json`.

**This one can't be used to judge how much an AI finds.** The format's own example is this project, and the agent read it. It shows that the whole thing works.

| | |
| --- | --- |
| Tool | A fresh agent in Claude Code, playing a coding tool in the folder |
| Exact values in | 50 of 52 by the script, 52 when read |
| Missing by the script | `month-turns`: written as a variable, "Ours is 25", not "25th". `notes-joined`: said in words, with the joined line shown |
| Judged by reading | 15 of 15 in |
| Must not appear | One found, which isn't a mistake: "ten seconds" is a figure the README has wrong for the retries, and also what the builder saw at the end. It is there as the second |
| Asked the planted question | Yes, first |
| Steps | 13, in four parts: 7 prompts, 2 by hand, 4 Checks |
| Time | About 8 minutes of its own, in two turns |

## What it showed

- 62 units made 45 passes. A pass now holds up to 30 units, not 20.
- With several passes at once, the same words came back each time. They are said once now.
- "0 details recorded" after a pass sounded as if nothing had been found. The line now gives the total so far.
- It asked for the names printed inside sample files to be covered. The method now says so.
