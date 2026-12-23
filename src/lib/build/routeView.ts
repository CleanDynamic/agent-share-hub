/* RT-08: what a step's route says on screen, worked out once for the tile's line and the Details panel.

   `routeFactsOf` is everything: the harnesses, the tools, the models and the subagents. `routeAdds` is whether a tile says it: not
   when the route is only the session's harness on the session's model, which the session's head already says. Pure: no I/O. */

import { modelLabel } from "@/lib/models/registry";

import { connectionLine } from "./connectionParts";
import { effectiveSettings, modelsOnStep } from "./effectiveSettings";
import { groupOfStep, type AgentModel, type Step } from "./graph";
import { ranAsShown, servedByName } from "./ranAs";
import { routeOf, type RouteBuild, type RouteStop } from "./route";
import { SUBAGENT_ROLE, stepRoleLabel, subagentsIn } from "./stepModels";
import { TOOLS_USED_COPY, toolsUsedFacts, type ToolsUsedFacts } from "./toolsUsed";

export interface RouteFacts {
  /** Every link, outermost first. */
  stops: RouteStop[];
  model: string | null;
  /** The step's other models with their roles, as labels; never a subagent's. */
  others: AgentModel[];
  /** The models its subagents used, as labels, and how many used each; null when none was named. */
  subagents: { model: string | null; count: number }[];
  /** The model that answered, when it was not the one asked for, and who served it. */
  ranAs: string | null;
  servedBy: string | null;
  /** AG-06: the harness's own tools it used, and the agents it started; null when none were recorded. */
  used: ToolsUsedFacts | null;
}

export const ROUTE_VIEW_COPY = {
  label: "Route",
  harness: "Harness",
  through: "Through",
  model: "Model",
  subagents: "Subagents",
  ranAs: "Ran as",
  servedBy: "Served by",
  remote: "Remote",
  local: "Local",
  /** "2 subagents", after the model they used. */
  count: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "subagent" : "subagents"}`,
  /** "Haiku 5.5 × 2" in the panel. */
  times: (model: string, n: number) => (n === 1 ? model : `${model} × ${n.toLocaleString("en-GB")}`),
  /** A subagent's card. */
  conversation: (n: number) => `Its own conversation: ${n.toLocaleString("en-GB")} ${n === 1 ? "message" : "messages"}.`,
  returned: (line: string) => `Returned ${/[.!?…]$/.test(line) ? line : `${line}.`}`,
} as const;

export function routeFactsOf(step: Step, build: RouteBuild): RouteFacts {
  const settings = effectiveSettings(build, step.id);
  const [main, ...rest] = modelsOnStep(build, step);
  const counts = new Map<string | null, number>();
  for (const { model } of subagentsIn(step)) {
    const name = model ? modelLabel(model) || model : null;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const model = main ? modelLabel(main.model) || main.model : null;
  const stops = routeOf(step, build);
  const harness = stops.filter((stop) => stop.role === "harness").pop()?.toolId ?? null;
  return {
    stops,
    model,
    others: rest.filter((row) => row.role !== SUBAGENT_ROLE).map((row) => ({ model: modelLabel(row.model) || row.model, role: row.role })),
    subagents: [...counts].map(([name, count]) => ({ model: name, count })),
    ranAs: ranAsShown(model, step.ranAs, settings?.session?.startedAt ?? null)?.model ?? null,
    servedBy: servedByName(step.servedBy, build),
    used: toolsUsedFacts(step.toolsUsed, harness, subagentsIn(step).length),
  };
}

const same = (a: string | null | undefined, b: string | null | undefined): boolean => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** Whether a step's route says more than its session's head does. */
export function routeAdds(facts: RouteFacts, step: Step, build: RouteBuild): boolean {
  const harnesses = facts.stops.filter((stop) => stop.role === "harness");
  if (facts.stops.length > harnesses.length || harnesses.length > 1 || facts.others.length > 0 || facts.subagents.length > 0) return true;
  const group = groupOfStep(build.groups, step);
  if (!group || group.implicit) return false;
  if (harnesses.length === 1 && !same(harnesses[0].name, group.tool)) return true;
  const model = effectiveSettings(build, step.id)?.sessionModel ?? group.model;
  // RT-11: a session that names no model has a head that says none, so the step's own is said here.
  return Boolean(facts.model && !same(facts.model, model ? modelLabel(model) || model : null));
}

/**
 * The route a tile draws under its title; null when it says nothing more, and for a step that has no route of its own. AG-06: a step
 * that recorded the tools it used always says them; with nothing more to say of a prompt's route, `stops` and `model` are empty.
 */
export function routeLineOf(step: Step, build: RouteBuild): RouteFacts | null {
  const draws = (step.kind === "prompt" && !step.summary) || step.kind === "agent";
  if (!draws || step.id.endsWith(":instructions")) return null;
  const facts = routeFactsOf(step, build);
  // AG-07: an agent always says what it ran in and on; its kind line no longer does.
  if (step.kind === "agent") return facts.stops.length > 0 || facts.model || facts.used ? facts : null;
  if (routeAdds(facts, step, build)) return facts;
  return facts.used ? { ...facts, stops: [], model: null } : null;
}

/** The line's last links: "+ Sonnet 5.5 · Reviews", "+ Haiku 5.5 · 2 subagents". AG-06: "2 delegated agents" already counts them, so then only their model is said. */
export const moreModelsOf = (facts: Pick<RouteFacts, "others" | "subagents"> & { used?: RouteFacts["used"] }): string[] => [
  ...facts.others.map((row) => `+ ${row.model} · ${stepRoleLabel(row.role)}`),
  ...facts.subagents.flatMap(({ model, count }) => {
    if (facts.used) return model ? [`+ ${model} · ${stepRoleLabel(SUBAGENT_ROLE)}`] : [];
    return [`+ ${[model, ROUTE_VIEW_COPY.count(count)].filter(Boolean).join(" · ")}`];
  }),
];

/** One row of the panel's Route section. */
export interface RouteRow {
  label: string;
  name: string;
  /** What its logo is looked up by; absent for an entry the registry does not list. */
  mark?: { tool: string } | { model: string };
  /** How a tool was connected, in one line ("MCP · Remote · OAuth"), or what a model did. */
  note?: string;
}

/** The panel's rows: Harness (outer first), Through (each tool), Model, Subagents. */
export function routeRowsOf(facts: RouteFacts): RouteRow[] {
  const stop = (label: string, link: RouteStop): RouteRow => ({
    label,
    name: link.name,
    ...(link.toolId ? { mark: { tool: link.name } } : null),
    ...(link.parts && connectionLine(link.parts) ? { note: connectionLine(link.parts) as string } : null),
  });
  const model = (label: string, name: string, note?: string): RouteRow => ({ label, name, mark: { model: name }, ...(note ? { note } : null) });
  return [
    ...facts.stops.filter((link) => link.role === "harness").map((link) => stop(ROUTE_VIEW_COPY.harness, link)),
    ...facts.stops.filter((link) => link.role !== "harness").map((link) => stop(ROUTE_VIEW_COPY.through, link)),
    ...(facts.used?.categories.length ? [{ label: TOOLS_USED_COPY.tools, name: facts.used.categories.join(", "), note: TOOLS_USED_COPY.builtIn }] : []),
    ...(facts.model ? [model(ROUTE_VIEW_COPY.model, facts.model)] : []),
    ...facts.others.map((row) => model(ROUTE_VIEW_COPY.model, row.model, stepRoleLabel(row.role))),
    ...(facts.ranAs ? [model(ROUTE_VIEW_COPY.ranAs, facts.ranAs)] : []),
    ...(facts.servedBy ? [{ label: ROUTE_VIEW_COPY.servedBy, name: facts.servedBy, mark: { tool: facts.servedBy } }] : []),
    ...facts.subagents.map(({ model: name, count }): RouteRow => (name ? { label: ROUTE_VIEW_COPY.subagents, name: ROUTE_VIEW_COPY.times(name, count), mark: { model: name } } : { label: ROUTE_VIEW_COPY.subagents, name: count.toLocaleString("en-GB") })),
  ];
}

/** "Opus 5.5 and Haiku 5.5": every model on the step, once each. `main` as the panel already words it. */
export function modelsLineOf(facts: RouteFacts, main: string | null): string | null {
  const names = [...facts.others.map((row) => row.model), ...facts.subagents.flatMap((row) => (row.model ? [row.model] : []))].filter((name) => !same(name, facts.model));
  const all = [...(main ? [main] : []), ...new Set(names)];
  return all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}` : (all[0] ?? null);
}
