# AG-01: an agent's setup and its runs

Branch `ag-01-setup-and-runs`. Pull request title: **AG-01 agent versions, uses and teammates**.

Decisions 1 and 2. Data and reading first, then the smallest visible change: "Agent · v1" on the tile and the version in the panel.

## Part 0

Plan file. Record:
- how an agent node stores its setup today;
- how a prompt "Add as an agent" makes one;
- how a step uses an agent (`uses`, nesting under the agent, or both);
- how "Built in this session" finds what a session made.

## Part 1: versions on the agent's node

- An agent's setup (instructions, models, tools, access, behaviour) gets a `version` number, starting at 1 for every existing agent.
- **Changed after review (22 December):** a save keeps the old setup and raises the number only when a step used it or "Changed in" is filled in. Any other save replaces it. See `design/audits/ag/ag-01-before.md`.
- Saving a change to the setup:
  1. moves the old setup into `previous`, with its version and the step that changed it;
  2. raises `version`.
- Keep at most 10 previous versions per node. Older ones collapse into a count.
- A run, use or step that names the agent stores `agent_version`. With none stored, it reads as the current version.

## Part 2: Made in this session

- Rename "Built in this session" to "Made in this session" (AG-00's word).
- Each entry reads "<name> · v<n>, made in Step <n>" and links to that step.
- An agent changed in a later session shows there as "v2, changed in Step <n>".
- The list is worked out from the nodes. It never holds the only copy.

## Part 3: delegated work and teammates

- A subagent stays RT-06's nested step.
- Add a `teammate_session` link: a nested step can point at another session in the build as its teammate ("Teammate · Session 9"). That session's head shows "Teammate of Step <n>".
- A remote agent whose internals can't be seen:
  - is a subagent with `internals: "not_shared"`;
  - shows what was sent, what came back, and "Internals not shared".

## Part 4: the tile and panel

- The agent tile's eyebrow shows "Agent · v<n>" when there is more than one version. With one, it shows "Agent".
- The panel's head line gains "v<n>".
- Previous versions sit under "More detail" in the panel, each with the step that changed it.

## Checks

- **Unit tests:**
  - versions rise on save, and a step keeps its version;
  - previous versions are capped at 10;
  - Made in this session lists the creating and changing steps;
  - a teammate link round-trips.
- **Playwright:** edit the Estate letter drafter's instructions in the `iht` fixture and see v2 on the tile, and v1 under More detail.
