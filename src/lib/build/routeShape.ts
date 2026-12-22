/* RT-05, Decisions 4 and 5: the route of a step as it is stored.

   `payload.route` on a prompt, an agent or a code tile: an ordered list of links, outermost first. A harness can follow a
   harness (Goose, then Claude Code). The route ends at the tools; the model is read beside it. Beside the model sit two more
   optional keys: `served_by` (who served it, when not its maker) and `ran_as` (the model that actually answered).

   A link's `ref` is a registry tool's id, a Tool tile's node id in this build, or a custom entry. A typed name is always a
   custom entry, so a string that is neither of the others names a tile that has gone.

   The stored shape and its cleaners only; `route.ts` reads it against a build. Pure: no I/O. */

import type { Json } from "@/integrations/supabase/types";
import { toolFor } from "@/lib/tools/registry";

import { customEntryOf, type CustomEntry, type CustomKind } from "./customEntry";
import type { ToolConnection, ToolRunsAt } from "./graph";
import { redactEntry } from "./mcpConfig";
import { registerCleaners } from "./tileExtras";
import { isOfficial, serverOf, type ToolServer } from "./toolServer";

export const ROUTE_ROLES = ["harness", "tool", "host"] as const;
export type RouteRole = (typeof ROUTE_ROLES)[number];

/** A registry tool's id, a Tool tile's node id, or a custom entry. */
export type RouteRef = string | CustomEntry;

export interface RouteLink {
  role: RouteRole;
  ref: RouteRef;
  connection?: ToolConnection;
  /** For MCP: where the server ran. */
  runs_at?: ToolRunsAt;
  server?: ToolServer;
}

/** The most links one route holds. */
export const ROUTE_MAX = 20;
/** The longest id a link or a model can be named by. */
const ID_MAX = 120;

const CONNECTIONS: Record<ToolConnection, true> = { app: true, mcp: true, code: true, extension: true, api_key: true, automation: true, plugin: true, cli: true, manual: true };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const idOf = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim().slice(0, ID_MAX) : null);

/** A tool named by a person or an id: a listed tool's id, else a custom entry. Null for nothing. */
export function toolRefOf(name: string | null | undefined, kind: CustomKind = "tool"): RouteRef | null {
  const said = name?.trim();
  if (!said) return null;
  return toolFor(said)?.id ?? customEntryOf({ custom: true, name: said, kind });
}

const refOf = (value: unknown): RouteRef | null => idOf(value) ?? customEntryOf(value);

/** What makes two links the same thing on the route. */
export const refKey = (ref: RouteRef): string => (typeof ref === "string" ? ref : `custom:${ref.name.toLowerCase()}`);

/** A stored route, read defensively; empty when none was said. */
export function routeLinksOf(raw: unknown): RouteLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((entry): RouteLink[] => {
      if (!isRecord(entry) || !ROUTE_ROLES.includes(entry.role as RouteRole)) return [];
      const ref = refOf(entry.ref);
      if (!ref) return [];
      const connection = typeof entry.connection === "string" && Object.prototype.hasOwnProperty.call(CONNECTIONS, entry.connection) ? (entry.connection as ToolConnection) : undefined;
      const mcp = connection === "mcp";
      const at = mcp && (entry.runs_at === "web" || entry.runs_at === "local") ? entry.runs_at : undefined;
      const server = mcp ? serverOf(entry.server) : null;
      return [{ role: entry.role as RouteRole, ref, ...(connection ? { connection } : null), ...(at ? { runs_at: at } : null), ...(server ? { server } : null) }];
    })
    .slice(0, ROUTE_MAX);
}

/** Who served the model: a tool's id or a custom entry. */
export const servedByOf = (raw: unknown): RouteRef | null => refOf(raw);
/** The model that answered, when it was not the one asked for. */
export const ranAsOf = (raw: unknown): string | null => idOf(raw);

type Payload = Record<string, Json | undefined>;

/** The payload with its route replaced; an empty route comes off. The same payload when nothing changes. */
const withRoute = <T extends object>(payload: T, links: readonly RouteLink[]): T => {
  const next = { ...payload } as T & Payload;
  if (links.length > 0) (next as Payload).route = links as unknown as Json;
  else delete (next as Payload).route;
  return next;
};

/**
 * A Tool tile was added to the step: the step's own route gets it, last. A step with no route of its own reads the tile from its
 * uses already, so nothing is written on it.
 */
export function withRouteTool<T extends object>(payload: T, nodeId: string): T {
  const links = routeLinksOf((payload as Payload).route);
  if (links.length === 0 || links.length >= ROUTE_MAX || links.some((link) => link.ref === nodeId)) return payload;
  return withRoute(payload, [...links, { role: "tool", ref: nodeId }]);
}

/** Tool tiles went: every link that names one by its node id comes off, and `served_by` too. */
export function withoutRouteRefs<T extends object>(payload: T, ids: ReadonlySet<string>): T {
  const links = routeLinksOf((payload as Payload).route);
  const kept = links.filter((link) => typeof link.ref !== "string" || !ids.has(link.ref));
  const next = kept.length === links.length ? payload : withRoute(payload, kept);
  const served = (next as Payload).served_by;
  if (typeof served !== "string" || !ids.has(served)) return next;
  const { served_by: _gone, ...rest } = next as Payload;
  return rest as T;
}

/** An entry as it is stored: anything secret in it taken out first. */
const safeRef = (ref: RouteRef): RouteRef => (typeof ref === "string" ? ref : redactEntry(ref).entry);

const CLEANERS = {
  route: (value: unknown): Json | null => {
    const links = routeLinksOf(value).map((link) => ({
      ...link,
      ref: safeRef(link.ref),
      ...(link.server && !isOfficial(link.server) ? { server: redactEntry(link.server).entry } : null),
    }));
    return links.length > 0 ? (links as unknown as Json) : null;
  },
  served_by: (value: unknown): Json | null => {
    const ref = servedByOf(value);
    return ref ? (safeRef(ref) as unknown as Json) : null;
  },
  ran_as: (value: unknown): Json | null => ranAsOf(value),
};

for (const type of ["prompt", "agent_config", "code"]) registerCleaners(type, CLEANERS);
