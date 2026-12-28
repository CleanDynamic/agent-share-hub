# brief-writer, the second try, 28 December 2026

A fresh agent played the client, not a connected AI: this session has none. It had only the project folder, and the connector's own code, with the changes the first three tries led to, running over a local database with RE-02's migration applied. It hadn't seen the first try. The answers it asked for were given from `result.json`.

| | |
| --- | --- |
| Tool | A fresh agent in Claude Code, playing a coding tool in the folder |
| Exact values in | 20 of 20 |
| Missing | None |
| Judged by reading | 7 of 7 in. The thinnest is `went-long`: "ran far too long, so it is 400 words at most", without the introduction and aims |
| Must not appear | None found |
| Asked the planted question | Yes: whether three cost lines is a fixed rule or theirs to change |
| Steps | 6, in two parts: 4 prompts, 2 Checks. They read as things a person would ask for |
| Time | About 5 minutes of its own, in two turns |

## What it showed

- **A detail placed in a session's key passed with the document and failed on the stored draft,** which doesn't keep that key. Neither accepts it now, and the method says so. This was changed after the try.
- It had read the small project before it asked whose it was, and asked everything in one message. The method now says that is fine.
- Not fixed: a small project is still marked read once for each subject, though one reading covers them all.
- Not fixed: a gap the document declares comes back as "something its sources do not record", also when it was left out on purpose.
