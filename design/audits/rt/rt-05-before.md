# RT-05 before

Read against RT-04 on the session branch `claude/adoring-gauss-001u64` (not `rt-05-route`: this session may push only there).

## Assumptions

- **A step's harness today.** `effectiveSettings({ steps, groups }, id).tool`: the tool of the session its top-level step sits in (`groupOfStep`), else the step's own `tool`. An agent also has its own `harness` (`payload.harness`, or `built_in_code`). **Present.** So the harness of a step with no route is: an agent's own harness, else its session's, else the step's `tool`; an agent built in code has none.
- **How a step points at a Tool tile: all three ways are live.** (1) `payload.uses` with `{ kind: "tool", node_id }` (`addUse`, `removeUse`, read by `usesOf`); (2) nesting, a Tool tile whose `parent_id` is the step (`nestStep`, read into `step.sentWith`, "Part of Step n"); (3) an agent's `payload.tools[].tool_ref` (`toolRefsOf`). `routeOf` reads them in that order, each tile once.
- **Every place that reads a prompt's `model`.** Written by `composePrompts.ts` (`setPromptModel`, `takeSuggestion`), `graph.ts` (`setAgentSetup`, `addCode`) and `tileExtras.ts` (`settings.model`). Read by: `graph.ts` (`stepFor`, `sessionGroups`), `effectiveSettings.ts` (`ownModelOf`, `modelsRunOn`), `composePrompts.ts`, `attachments.ts` (`sentModelOf`), `buildListModel.ts`, `classify/derive.ts`, `duplicate.ts` (Convert), `findIndex.ts`, `mapInside.ts`, `portable.ts`, `readerSteps.ts`, `setupPrompt.ts`, `tileSections.ts`, `detailsView.ts`, `editKit.tsx`, `FullPromptWindow.tsx`, `PartWindow.tsx`, `SessionSettingsLine.tsx`, `BuildSteps.tsx`, `BuildList.tsx`, `ComparePage.tsx`. None changes here: the route is read beside the model.
- **Ids inside payloads.** A fork maps every string equal to a copied id (`fork.ts`), so a route follows by itself. Duplicate maps named keys only (`rewriteDeploymentRefs`), so `route` is added there.
- **`payload` is json** with no key check in the database: no migration.

## Decisions taken without asking

- **A string `ref` is a registry tool id or a Tool tile's node id, never a typed name.** A typed name is stored as a custom entry, so a string that is neither is a tile that has gone, and `routeOf` leaves it out rather than showing an id.
- **A Tool tile added to a step with no route of its own writes no route.** Such a step's route is read from its session and its tiles, so the tile is in it already, and writing one would freeze the harness when the session's changes. A step that has its own route gets the link written, in the same write as the use.
- **A route equal to the one read from the session and tiles is not stored**, for the same reason.
- **The Route row draws in the prompt, agent and code windows**, by one component.

## Plan

- Part 0: this file -> verified by: reading.
- Part 1: `src/lib/build/routeShape.ts`: `RouteLink`, `routeLinksOf`, `servedByOf`, the cleaners for the three types, `withRouteTool`, `withoutRouteRefs`; `Step.route`, `servedBy`, `ranAs` in `stepFor` -> verified by: `route.test.ts` (cleaning, old payloads unchanged, secrets dropped).
- Part 2: `src/lib/build/route.ts`: `routeOf`, `routeLabel` -> verified by: `route.test.ts` (no route, a route, Goose then Claude Code).
- Part 3: `RouteField.tsx` in the windows; `addUse`, `removeUse`, nesting and every removal keep routes right -> verified by: `routeWrites.test.ts`, `RouteField.test.tsx`.
- Part 4: no reader exposes a turn's MCP calls: `claude-code.ts`, `codex.ts` and `gemini-cli.ts` add them to one count, `otherTools`, that says "other tool calls stay in the source". Left for RT-10.
