# AG-04: the review in four groups

Branch `ag-04-review`. Pull request title: **AG-04 grouped review with sources**.

Match `03-proposed-review.jpg`.

## Part 0

Plan file. Record:
- how the progression's review lists answers today ("every answer with Edit");
- which "not recorded" states the code already has.

## Part 1: where each answer came from

- Every answer the Agent and Team progressions store carries `from`, one of:
  - `file`;
  - `session` (with the session's number);
  - `you`;
  - `built_in`.
- Session defaults keep RT's and SW's inheritance. A value that came from the session reads "Session <n>".
- A value only configured is labelled by where it came from. It is never labelled as observed.

## Part 2: the missing states

- Keep the four states: Not recorded, Unknown, Not applicable, Not shared.
- Add two value states:
  - Dynamic ("Chosen during the run");
  - Partial ("Some of it").
- "Not shared" can be chosen on every question. Skip still means Not recorded.

## Part 3: the review screen

- Group the answers under Setup, Work, Access and Output, in that order.
- Each row shows the question's short label, the answer, and its source on the right.
- A missing answer the path needs shows "Not recorded" muted and an "Answer" link, which opens that question.
- Answers from questions the path skipped sit under "More detail" at the end.
- When the instructions are Not shared, the review ends with one muted line: "Example of use. Not enough to recreate the agent." Saving is never blocked.

## Checks

- **Unit tests:**
  - every stored answer has a `from`;
  - the groups and their order;
  - Answer opens the right question;
  - Not shared saves;
  - the not-enough line shows only when the instructions are Not shared.
- **Playwright:** take `03` beside the reference.
