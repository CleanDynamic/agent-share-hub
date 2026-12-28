# inbox-workflow, 28 December 2026

A fresh agent played the client, not a connected AI: this session has none. It had only the project folder, and the connector's own code running over a local database with RE-02's migration applied, called one tool at a time. The answers it asked for were given from `result.json`.

| | |
| --- | --- |
| Tool | A fresh agent in Claude Code, playing a chat with the files attached |
| Exact values in | 21 of 21 |
| Missing | None |
| Judged by reading | 6 of 6 in |
| Must not appear | None found |
| Asked the planted question | Yes: whether the limit of 12 is the reader's to change |
| Steps | 8, in two parts: 4 prompts, 2 by hand, 2 Checks. They read as things a person would ask for |
| Time | About 5 minutes of its own, in two turns |

## What it showed

- **A stored draft was read wrongly by the check.** Code in a stored tile is under a field called `source`, which the check skips in a document. It said an exact value was missing from a correct draft. Fixed, with a test.
- 16 nodes in four areas made 36 passes. The first pass now says each area is read once for each subject.
- The project looks back two days and doesn't run at weekends, so a Friday evening message is never sorted. It found that and asked. The method now says what to do with a fault: ask, and say it plainly in the step.
- It told the builder about a key written out in the project. The method now asks for that.
- Not fixed: the format has no example of an automation, and doesn't say how an uploaded file joins its piece.
