/* RT-05 Part 2: reading a step's route.

   `routeOf` gives the links of a step, outermost first: its own route when it has one, else what the build already says, its
   harness and then each Tool tile it uses, in the order used. A step with neither gives just its harness, as pages read today.
   Each link comes back resolved: its name, the listed tool it is (for its mark), and how it was connected.

   `routeLabel` is the route as words, "Claude Code › GitHub (MCP) › Opus 5.5", for text places. Pure: no I/O. */

import { modelLabel } from "@/lib/models/registry";
import { toolFor } from "@/lib/tools/registry";

import type { CustomEntry } from "./customEntry";
import { effectiveSettings } from "./effectiveSettings";
import { CONNECTION_MARK_COPY, type SessionGroup, type Step, type ToolConnection } from "./graph";
import { partsOfConnection, type ConnectionParts } from "./connectionParts";
import { refKey, toolRefOf, type RouteLink, type RouteRef } from "./routeShape";

/** What a route is read against: the build's steps and sessions, and the names of the pieces that are not steps. */
export interface RouteBuild {
  steps: readonly Step[];
  groups: readonly SessionGroup[];
  names?: Readonly<Record<string, string>>;
}

/** A link with what it names worked out. */
export interface RouteStop extends RouteLink {
  name: string;
  /** The listed tool's id, for its mark; null for a custom entry. */
  toolId: string | null;
  /** The Tool tile it names; null for a tool named without one. */
  nodeId: string | null;
  custom: CustomEntry | null;
  /** AG-06: how it was connected, in four parts. */
  parts?: ConnectionParts;
}

const allSteps = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...allSteps(step.children), ...allSteps(step.sentWith ?? []), ...allSteps(step.made ?? [])]);

const tilesOf = (build: RouteBuild): Map<string, Step> => new Map(allSteps(build.steps).filter((candidate) => candidate.kind === "tool").map((tile) => [tile.id, tile]));

/** A link worked out against the build; null when the tile it names has gone. What the link itself says wins over its tile. */
function stopOf(link: RouteLink, tiles: ReadonlyMap<string, Step>, names: Readonly<Record<string, string>>): RouteStop | null {
  const said = link.connection ? { parts: partsOfConnection(link.connection, link.runs_at) } : null;
  if (typeof link.ref !== "string") return { ...link, ...said, name: link.ref.name, toolId: null, nodeId: null, custom: link.ref };
  const tile = tiles.get(link.ref);
  if (tile || names[link.ref]) {
    const name = tile?.tool ?? names[link.ref] ?? tile?.title ?? tile?.defaultTitle ?? "";
    const app = tile?.app;
    // A tile's place and server go with its own connection: a link that says another way of connecting does not take them.
    const same = !link.connection || link.connection === app?.connection;
    const connection = link.connection ?? app?.connection ?? undefined;
    const runsAt = link.runs_at ?? (same ? app?.runsAt : null) ?? undefined;
    const server = link.server ?? (same ? app?.server : undefined);
    const parts = same && app?.parts ? app.parts : partsOfConnection(connection, runsAt, name);
    return { ...link, ...(Object.keys(parts).length > 0 ? { parts } : null), ...(connection ? { connection } : null), ...(runsAt ? { runs_at: runsAt } : null), ...(server ? { server } : null), name, toolId: toolFor(name)?.id ?? null, nodeId: link.ref, custom: app?.custom ?? null };
  }
  const tool = toolFor(link.ref);
  return tool ? { ...link, ...said, name: tool.name, toolId: tool.id, nodeId: null, custom: null } : null;
}

/** The Tool tiles a step uses, each once: its inputs, then the tiles sent with it, then what an agent could call. */
export function toolTilesOf(step: Pick<Step, "uses" | "sentWith" | "toolRefs">): string[] {
  const used = step.uses.filter((use) => use.kind === "tool").map((use) => use.node_id);
  const sent = (step.sentWith ?? []).filter((tile) => tile.kind === "tool").map((tile) => tile.id);
  return [...new Set([...used, ...sent, ...(step.toolRefs ?? [])])];
}

/** The harness a step ran in, by name: an agent's own, else its session's, else the step's own. */
function harnessNameOf(step: Step, build: RouteBuild): string | null {
  if (step.kind === "agent" && step.harness) return step.harness;
  if (step.kind === "agent" && step.builtInCode) return null;
  return effectiveSettings(build, step.id)?.tool ?? step.tool ?? null;
}

/** The links the build says without a route of the step's own: its harness, then its Tool tiles. */
export function readRouteOf(step: Step, build: RouteBuild): RouteLink[] {
  const harness = toolRefOf(harnessNameOf(step, build), "harness");
  return [...(harness ? [{ role: "harness" as const, ref: harness }] : []), ...toolTilesOf(step).map((ref): RouteLink => ({ role: "tool", ref }))];
}

/** A step's route, outermost first. Empty when the step names no harness and no tool. */
export function routeOf(step: Step, build: RouteBuild): RouteStop[] {
  const tiles = tilesOf(build);
  const links = step.route && step.route.length > 0 ? step.route : readRouteOf(step, build);
  return links.flatMap((link) => stopOf(link, tiles, build.names ?? {}) ?? []);
}

/** RT-08: the tools these steps went through, each once by its name and connection, in the order used; inside them too. */
export function toolsUsedIn(steps: readonly Step[], build: RouteBuild): RouteStop[] {
  const tiles = tilesOf(build);
  const out = new Map<string, RouteStop>();
  for (const step of allSteps(steps)) {
    const links = step.route?.length ? step.route.filter((link) => link.role !== "harness") : toolTilesOf(step).map((ref): RouteLink => ({ role: "tool", ref }));
    for (const link of links) {
      const stop = stopOf(link, tiles, build.names ?? {});
      const key = stop ? `${stop.name.toLowerCase()}|${stop.connection ?? ""}` : "";
      if (stop && !out.has(key)) out.set(key, stop);
    }
  }
  return [...out.values()];
}

/** Whether two routes say the same. */
export const sameRoute = (a: readonly RouteLink[], b: readonly RouteLink[]): boolean => {
  const key = (link: RouteLink) => [link.role, refKey(link.ref as RouteRef), link.connection ?? "", link.runs_at ?? "", JSON.stringify(link.server ?? null)].join("|");
  return a.length === b.length && a.every((link, at) => key(link) === key(b[at]));
};

/** A route as it is stored after an edit: null when it says only what the build already says, so it keeps following the build. */
export const routeToStore = (links: readonly RouteLink[], step: Step, build: RouteBuild): RouteLink[] | null => (links.length === 0 || sameRoute(links, readRouteOf(step, build)) ? null : [...links]);

/** How a link was connected, after its name: "MCP". Null for the ways that are drawn without a mark. */
export const connectionMarkOf = (connection: ToolConnection | undefined): string | null => (connection ? (CONNECTION_MARK_COPY[connection] ?? null) : null);

/** "Claude Code › GitHub (MCP) › Opus 5.5"; the model last, when there is one. */
export function routeLabel(route: readonly Pick<RouteStop, "name" | "connection">[], model?: string | null): string {
  const words = route.map((stop) => {
    const mark = connectionMarkOf(stop.connection);
    return mark ? `${stop.name} (${mark})` : stop.name;
  });
  return [...words, ...(model ? [modelLabel(model)] : [])].join(" › ");
}
