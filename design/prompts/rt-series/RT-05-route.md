# RT-05: the route on a step

Branch `rt-05-route`. Pull request title: **RT-05 the route of a step**.

Decisions 4 and 5. Data and reading only. RT-08 draws it.

## Part 0

Plan file. Record:
- how a step finds its session's harness today;
- how a step points at a Tool tile (`uses` with kind `tool`, the "Part of Step n" nesting, or both);
- every place that reads a prompt's `model`.

## Part 1: the shape

- Add an optional `route` to the payloads of prompt, agent and code nodes. It is an ordered list of links. Each link has:
  - `role`: `harness`, `tool` or `host`;
  - `ref`: a tool id, a node id of a Tool tile in this build, or a custom entry;
  - `connection`: a `ToolConnection`;
  - `runs_at`, for MCP;
  - `server`, when known.
- A harness can follow a harness. The links before it are the outer harnesses.
- Models stay where they are: RT-06 moves them to roles. The route ends at the tools. The model is read beside it.
- Add `served_by` (a tool id or custom entry) and `ran_as` (a model id) beside the model, for Decision 5. Both are optional.

## Part 2: reading a route

- Write `routeOf(step, build)`. It returns the links from:
  1. the step's own `route`, when it has one;
  2. otherwise its session's harness, then each Tool tile the step uses, in the order used.
- A step with neither returns just the harness, as the page reads today.
- Write `routeLabel(route, model)` for text places, for example "Claude Code › GitHub (MCP) › Opus 5.5".

## Part 3: editing a route

- In the step's edit window, under the model, add a "Route" row:
  - it lists the links;
  - "Add a link" opens `ToolPicker` with the job the link's role needs;
  - links can be moved up or down and removed.
- Adding a Tool tile to a step from the build list adds it to that step's route.
- Removing a Tool tile removes it from every route that names it by node id.

## Part 4: from imports

Where an import knows the harness and the MCP tool calls of a turn, set the step's route from them. Use the tool names an import already records, and match them to tools or custom entries. If the import code does not expose MCP tool calls per turn, say so and leave it for RT-10.

## Checks

- **Unit tests:**
  - `routeOf` with no route, with a route, and with a harness inside a harness (Goose then Claude Code);
  - removing a Tool tile cleans the routes;
  - old payloads read unchanged.
- No pictures in this prompt.
