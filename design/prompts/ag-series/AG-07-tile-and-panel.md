# AG-07: the tile and the panel

Branch `ag-07-tile-and-panel`. Pull request title: **AG-07 agent tile and panel, summary first**.

Match `05-proposed-tile-and-panel.jpg`.

## Part 0

Plan file. Record:
- every line the agent and team tiles draw today, with its file and line;
- every section of their details panel.

## Part 1: the tile

- Title: the agent's name or the work's title.
- Under it, one line: RT's route (harness › model), then "Used tools: …" and Show calls (AG-06).
- For a team: "<n> agents · <layout name>", or the count that is true. For example, "1 worker setup × 120 runs".
- The existing "Event · …" line stays.
- Counts on the tile say what they count (Decision 5).
- Drop "2 prompts · 1 helper"-style summaries where they are the tile's main line.

## Part 2: the panel

Four sections, in this order:

- **Setup:**
  - Source (from AG-03);
  - Harness;
  - Model;
  - Tools;
  - Version.

  Each value has its source under it.
- **Access:** AG-05's plain lines.
- **Work:** what starts it, its tasks, the instructions as a word count with "Show the instructions", and its typed limits.
- **Output:** what it produced, or "Not recorded" with an Answer link for the builder.

Everything else today's panel shows (uses, used by, linked text, memory, supporting model calls, sample transcript) moves under one link at the end: "<n> more: …", naming what is there.

## Part 3: the words

Apply AG-00's words on these screens:
- Supporting model calls;
- Tasks;
- Where it ran;
- Made in this session;
- How they worked together.

Update tests that asserted the old words.

## Part 4: the build page

Readers see the same tile line and the same four sections. They never see an Answer link or "Not recorded" rows; those are for the builder. A Not shared answer shows as "Not shared".

## Checks

- **Unit tests:**
  - the tile line;
  - the four sections and their order;
  - the more link names what it holds;
  - readers see no Answer links.
- **Playwright:** take `05` beside the reference, and the build page at desktop and phone sizes.
