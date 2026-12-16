# RT-04: Add a tool names its server and the models it ran

Branch `rt-04-server-and-models`. Pull request title: **RT-04 server and models in Add a tool**.

Match `02-proposed-server.jpg` and `03-proposed-models.jpg`.

## Part 0

Plan file. Record `AddToolDialog`'s five questions and each one's answer in the review. Record how `TOOL_DIALOG_COPY.questions` and the progression count are built.

## Part 0b: what comes later

AG-06 (agents and teams series) splits a connection into four parts: how it was called, what it went through, where it ran and how it signed in. Keep this prompt's screen as it is. Store `server` and `models` so AG-06 can add the four fields beside them without moving them, and do not add new values to `ToolConnection`.

## Part 1: which server

- On "How was it connected?", with MCP server chosen, add a "Which server" row under "Where the server ran". It is a field:
  - its default is the tool's own server from its job 4 entry, shown as "<tool>'s own · <host>" with the tool's mark;
  - a muted line under it reads "Or another: paste its link, npm package or repo".
- Typing a link makes it a custom server (RT-03's shape).
- Store the server in the integration payload as `server`:
  - `{ official: true }` for the tool's own;
  - a custom server object for another.

## Part 2: which models it ran

- Add a question after the connection: "Which models did it run?". The dialog now has six questions.
- It shows only when the tool does job 2 or job 6.
- It lists the tool's models (its `models.ids`, or the suggested ones for `any`) as a two-column choice grid with marks, the first six shown, then "Show all n". An "Another model" row (RT-03's) comes last.
- Several models can be chosen.
- Store them in the integration payload as `models`: ids or custom models.
- The review shows the answer as the models' names.

## Part 3: the copy

- Add the new question and rows to `TOOL_DIALOG_COPY`.
- "Question n of 6" follows from the list of questions; never write it by hand.

## Checks

- **Unit tests:**
  - the server row appears only for MCP;
  - the models question appears only for tools that offer or route to models;
  - both answers are saved and reloaded;
  - Skip leaves both unset.
- **Playwright:** `e2e/routes/add-tool.spec.ts` adds Higgsfield over remote MCP with Seedance 2.5, and takes `02` and `03` beside the reference pictures.
