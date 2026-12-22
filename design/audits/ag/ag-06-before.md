# AG-06: tools used, before

Read on 22 December 2026, on `claude/brave-volta-2q4z1g`, after AG-05.

## How a connection is stored

| Key | Where | Values |
| --- | --- | --- |
| `connection` | `ToolConnection`, `src/lib/build/graph.ts` | mcp, app, code, extension, api_key, automation, plugin, cli, manual |
| `runs_at` | `ToolRunsAt`, for MCP only | web, local |
| `server` | RT-04, `src/lib/build/toolServer.ts` | `{ official: true }` or a custom server |

One choice mixes how the tool was called (MCP, CLI), what it went through (Zapier, a plugin), and how it was signed in (API key). A route's link (`routeShape.ts`) carries the same three keys.

## What imports keep about tool calls (RT-10)

- `ProposedToolCall` in `supabase/functions/_shared/intake/envelope.ts`: `name`, `calls`, and `server`, `outside` or `subagent` when they apply. Its contract: "Names only: never an argument, never a result."
- `routeOfCalls` puts what went outside the harness on the step's route. The harness's own calls were read and then dropped.
- A call that starts an agent already lands as a subagent (RT-06), in every reader that can see one.
- An integration's `tools_used` is a count by name of an MCP server's tools (`toolsUsedOf`). A step has none.

## The harness's own tools

`src/lib/agents/builtInTools.ts` (AG-03) lists names for Claude Code, Copilot and Devin, with no category. They mark what an agent file could use (`payload.built_in_tools`), and the panel lists them by name.

## Every reader of `connection`

- Tiles and lines: `tileBodies.tsx`, `tileLines.ts`, `tileRecipes.tsx`, `mapInside.ts`, `BuildList.tsx`, `RouteField.tsx`.
- Panel: `tileSections.ts`, `detailsOptional.tsx`, `detailsView.ts`, `routeView.ts`.
- Windows: `AddToolDialog.tsx`, `tileEdits.ts`, `editKit.tsx`, `useComposePrompts.ts`, `describeIt.ts`.
- Reader's page: `readerSteps.ts`, `needIcon.tsx`.
- Routes: `route.ts`, `routeShape.ts`.
- Classification: `classify/derive.ts`.
- Copies and setup: `portable.ts`, `setup.ts`.
- Edge: `describe-step/core.ts` and `keys.ts`.

All read the one value, so `connection` stays stored and is worked out from the four parts.

## Decided here

- **The step stores** `tools_used`: `[{ name, calls?, targets?, from? }]`, on a prompt, an agent or a code tile.
- **Targets** are drawn when stored. Imports do not store them: the envelope forbids arguments, and a path can hold a person's or a client's name.
- **"Zapier, Make or n8n"** does not say which, so `through` is filled only when the tool is one of the three. The choice itself stays.
- **A server that ran locally** fills `local_process` ("Local (stdio)").
- **Old payloads** are read through the same table and never rewritten.
- **Manual copy and paste** is offered only on a tool that already says it.
