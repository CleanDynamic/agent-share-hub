/* AG-06, Decision 6: a connection in four parts. PURE.

   Four optional keys of the integration payload, beside `connection`, `runs_at` and `server`: how the tool was called
   (`called_as`), what it went through (`through`), where it ran (`ran_at`) and how it was signed in (`signed_in_with`).

   `CONNECTION_FILLS` is the fixed table from RT-04's nine choices to the four. A tool saved before AG-06 stores none of them, so
   `partsOf` reads them from its `connection` by the same table, and nothing is written back. `connectionOfParts` goes the other
   way, so every reader of `connection` works. */

import { customEntryOf, type CustomEntry } from "./customEntry";
import type { ToolConnection, ToolRunsAt } from "./graph";

export const CALLED_AS = ["built_in", "function", "mcp", "api", "sdk", "cli", "browser", "manual"] as const;
export const THROUGHS = ["native", "plugin", "n8n", "make", "zapier", "gateway", "custom_code"] as const;
export const RAN_AT = ["local_process", "local_http", "remote", "container", "vm", "managed"] as const;
export const SIGNED_IN_WITH = ["none", "oauth", "api_key", "workload_identity", "browser_login", "other"] as const;
export type CalledAs = (typeof CALLED_AS)[number];
export type Through = (typeof THROUGHS)[number];
export type RanAt = (typeof RAN_AT)[number];
export type SignedInWith = (typeof SIGNED_IN_WITH)[number];

export interface ConnectionParts {
  called_as?: CalledAs;
  through?: Through | CustomEntry;
  ran_at?: RanAt;
  signed_in_with?: SignedInWith;
}
export const PART_KEYS = ["called_as", "through", "ran_at", "signed_in_with"] as const;

export const PARTS_COPY = {
  called_as: "Called as",
  through: "Through",
  ran_at: "Ran at",
  signed_in_with: "Signed in with",
  other: "Something else",
  otherName: "What it went through",
  byHand: "Copied by hand? That is a Manual step with its file, not a connection.",
} as const;

export const CALLED_AS_LABEL: Record<CalledAs, string> = { built_in: "Built in", function: "Function", mcp: "MCP", api: "API", sdk: "SDK", cli: "CLI", browser: "Browser", manual: "Manual copy and paste" };
export const THROUGH_LABEL: Record<Through, string> = { native: "Native integration", plugin: "Plugin", n8n: "n8n", make: "Make", zapier: "Zapier", gateway: "Gateway", custom_code: "Custom code" };
export const RAN_AT_LABEL: Record<RanAt, string> = { local_process: "Local process", local_http: "Local HTTP", remote: "Remote", container: "Container", vm: "Virtual machine", managed: "Managed" };
export const SIGNED_IN_LABEL: Record<SignedInWith, string> = { none: "No sign-in", oauth: "OAuth", api_key: "API key", workload_identity: "Workload identity", browser_login: "Browser login", other: "Another sign-in" };

/** The nine choices, each with the parts it says. "Zapier, Make or n8n" does not say which: `through` waits for the tool's name or the builder. */
export const CONNECTION_FILLS: Readonly<Record<ToolConnection, ConnectionParts>> = {
  mcp: { called_as: "mcp" },
  app: { through: "native" },
  code: { through: "custom_code" },
  extension: { called_as: "browser" },
  api_key: { called_as: "api", signed_in_with: "api_key" },
  automation: {},
  plugin: { through: "plugin" },
  cli: { called_as: "cli" },
  manual: { called_as: "manual" },
};
/** "Local (stdio)" and "Remote (HTTP)". */
const RUNS_AT_FILLS: Readonly<Record<ToolRunsAt, RanAt>> = { local: "local_process", web: "remote" };
const AUTOMATIONS = ["n8n", "make", "zapier"] as const;

/** The parts one of the nine choices fills, for an MCP server with where it ran. `service` says which automation, when it is one. */
export function partsOfConnection(connection: ToolConnection | null | undefined, runsAt?: ToolRunsAt | null, service?: string | null): ConnectionParts {
  if (!connection) return {};
  const named = connection === "automation" ? AUTOMATIONS.find((name) => name === service?.trim().toLowerCase()) : undefined;
  return { ...CONNECTION_FILLS[connection], ...(named ? { through: named } : null), ...(connection === "mcp" && runsAt ? { ran_at: RUNS_AT_FILLS[runsAt] } : null) };
}

const one = <T extends string>(value: unknown, of: readonly T[]): T | undefined => (of.includes(value as T) ? (value as T) : undefined);

/** The four as they are stored, read defensively; empty when none was. */
export function storedPartsOf(payload: Readonly<Record<string, unknown>>): ConnectionParts {
  const called_as = one(payload.called_as, CALLED_AS);
  const through = one(payload.through, THROUGHS) ?? customEntryOf(payload.through) ?? undefined;
  const ran_at = one(payload.ran_at, RAN_AT);
  const signed_in_with = one(payload.signed_in_with, SIGNED_IN_WITH);
  return { ...(called_as ? { called_as } : null), ...(through ? { through } : null), ...(ran_at ? { ran_at } : null), ...(signed_in_with ? { signed_in_with } : null) };
}

/** A tool's four parts: its own, else what its saved choice says. */
export function partsOf(payload: Readonly<Record<string, unknown>>): ConnectionParts {
  const stored = storedPartsOf(payload);
  if (Object.keys(stored).length > 0) return stored;
  const connection = one(payload.connection, Object.keys(CONNECTION_FILLS) as ToolConnection[]);
  return partsOfConnection(connection, one(payload.runs_at, ["web", "local"] as const), typeof payload.service === "string" ? payload.service : null);
}

/** The one choice the four come to, for every reader of `connection`; null when they come to none of the nine. */
export function connectionOfParts({ called_as, through, signed_in_with }: ConnectionParts): ToolConnection | null {
  if (called_as === "mcp" || called_as === "manual" || called_as === "cli") return called_as;
  if (called_as === "browser") return "extension";
  if (through === "n8n" || through === "make" || through === "zapier") return "automation";
  if (through === "plugin") return "plugin";
  if (through === "custom_code") return "code";
  if (called_as === "api" || (!called_as && !through && signed_in_with === "api_key")) return "api_key";
  if (through === "native" || called_as === "built_in") return "app";
  return called_as === "function" || called_as === "sdk" ? "code" : null;
}

/** `connection` after the four changed. A choice that fills no part of its own ("Zapier, Make or n8n") stays while nothing says otherwise. */
export const connectionAfter = (parts: ConnectionParts, was: ToolConnection | null): ToolConnection | null => connectionOfParts(parts) ?? (was === "automation" && !parts.called_as && !parts.through ? was : null);

/** Where an MCP server ran, as `runs_at` says it. A container or a virtual machine may be on either side, so neither is said. */
export const runsAtOfParts = ({ called_as, ran_at }: ConnectionParts): ToolRunsAt | null =>
  called_as !== "mcp" ? null : ran_at === "remote" || ran_at === "managed" ? "web" : ran_at === "local_process" || ran_at === "local_http" ? "local" : null;

export const throughLabel = (through: Through | CustomEntry): string => (typeof through === "string" ? THROUGH_LABEL[through] : through.name);

export const sameParts = (a: ConnectionParts, b: ConnectionParts): boolean => PART_KEYS.every((key) => JSON.stringify(a[key] ?? null) === JSON.stringify(b[key] ?? null));

/** "MCP · Remote · OAuth"; null when nothing is said. */
export function connectionLine(parts: ConnectionParts): string | null {
  const words = [
    parts.called_as ? CALLED_AS_LABEL[parts.called_as] : null,
    parts.through ? throughLabel(parts.through) : null,
    parts.ran_at ? RAN_AT_LABEL[parts.ran_at] : null,
    parts.signed_in_with ? SIGNED_IN_LABEL[parts.signed_in_with] : null,
  ].filter((word): word is string => Boolean(word));
  return words.length > 0 ? [...new Set(words)].join(" · ") : null;
}
