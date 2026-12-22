# RT-07 before

Read against RT-06 on the session branch `claude/blissful-ramanujan-coubo9` (not `rt-07-model-picker`: this session may push only there).

## Assumptions

- **How `ModelPicker` built its list.** From `modelMenu(tool)` alone. `fixed`: the tool's ids grouped by lab, with "Another model" only when `other` was true. `any`: "Suggested", then every current text model by lab, with "Another model". `tiers`: the tier names. `hidden`: the tool's note in place of a picker. `none`: nothing. No tool: a disabled button and "Select a tool first, then pick its model".
- **How `anyWithoutTool` worked.** `harnessTool(tool)` turned no tool into "My own code (API)", a name no tool has, so every current text model was offered by lab.
- **Drawn as** a Radix menu of radio items with no search and no logos. The picture is a searchable list with logos, which is what `ToolPicker` already is.
- **Call sites (15).** The session's line, the prompt's Model block, its models list (two), More details, the Add a subagent window, an agent's setup (two), Add code, the session window, the system prompt, the check, the judge, a model field in the details panel, Built on, and the composer's prompt box. The first seven sit on a step that can have a route.
- **`ran_as` and `served_by`** were stored, checked and read (`Step.ranAs`, `Step.servedBy`) and no window set them.
- **No model said it was redirected.** Gemini 4 Argon was `preview`; Gemini 4 Carbon was not listed.

## Decisions taken without asking

- **A link's group keeps its own whole list**, so a model two links offer is in both. It is marked as chosen in the first.
- **The registry's order is the tool's own list order.** The picture puts the step's own models first; the prompt says registry order, and the prompt wins.
- **A harness the registry does not know** (Goose, a typed name, the maker's own code) has no list to head "Goose runs", so every text model stays on offer by lab, unless another harness on the route is known.
- **A redirect is read, never stored.** It applies to a step dated on or after the day it began. In the edit window an undated step reads as today.
- **Clearing a filled "Ran as" stores the model asked for** as the one that ran. No new key is needed, and the registry's answer does not come back.
- **"Served by" uses the tool picker**: it names a product, not a model.
- **Gemini 4 Carbon and Argon's redirect are brought forward from RT-09**, because Part 4 cannot be tested without them.

## Plan

- Part 1: `routeModels.ts` (groups, order, retired last), `ModelPicker` as a searchable list, the route passed from every window on a step -> verified by: `routeModels.test.ts`, `ModelPicker.test.tsx`.
- Part 2: the role at the right of a row -> verified by: `ModelPicker.test.tsx`.
- Part 3: "Another model" always last -> verified by: `ModelPicker.test.tsx`.
- Part 4: `ranAs.ts`, `RanAsFields`, `redirectsTo` -> verified by: `ranAs.test.ts`, `ModelPicker.test.tsx`.
- Checks: `e2e/routes/model-picker.spec.ts`, picture 07.
