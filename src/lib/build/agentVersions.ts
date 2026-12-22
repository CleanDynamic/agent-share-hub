/* AG-01: an agent's setup has versions. PURE, but for registering the cleaners the extras writer uses.

   An agent's node holds its setup as it is now, with `payload.version` (absent: 1). Saving a change to the setup moves the setup it
   had into `payload.previous`, with its number and the step that changed it, and raises the number. The newest PREVIOUS_MAX are
   kept; older ones are a count (`payload.previous_more`). What names an agent keeps the version it named (`agent_version`, on the
   input itself, or on a prompt inside the agent or a check of it); with none stored it reads as the version now.

   A name, a title, a colour or what a run cost is not setup, so changing one makes no version. A subagent is one run, not a setup:
   it has no versions. */

import type { Json } from "@/integrations/supabase/types";

import { redactSecrets } from "@/lib/secrets/scan";

import { isSubagentNode } from "./stepModels";
import { registerCleaners } from "./tileExtras";

export const PREVIOUS_MAX = 10;
const AGENT = "agent_config";

export const VERSION_COPY = {
  short: (version: number) => `v${version}`,
  changedIn: (version: number, step: string) => `${VERSION_COPY.short(version)}, changed in Step ${step}`,
  madeIn: (version: number, step: string) => `${VERSION_COPY.short(version)}, made in Step ${step}`,
  /** A previous version, with the step that changed it: that step is where the next version is "changed in". */
  until: (version: number, step: string) => `${VERSION_COPY.short(version)}, until Step ${step}`,
  heading: "Previous versions",
  more: "More detail",
  less: "Less detail",
  /** "4 older versions, not kept". */
  older: (count: number) => `${count} older ${count === 1 ? "version" : "versions"}, not kept`,
  /** A previous version with no step named. */
  noStep: "Step not recorded",
  changedField: "Changed in",
  changedHint: "The step where this change happened. A save makes a new version.",
  noInstructions: "No instructions",
  removeLabel: (version: number) => `Remove ${VERSION_COPY.short(version)}`,
} as const;

/** The payload keys that are an agent's setup: its instructions, its models, its tools, its access and its behaviour. */
export const SETUP_KEYS = [
  "system_prompt",
  "model",
  "models",
  "modelRun",
  "model_routing",
  "compatible_models",
  "harness",
  "built_in_code",
  "framework",
  "route",
  "tools",
  "tool_permissions",
  "approval_mode",
  "reviewer_model",
  "sandbox",
  "limits",
  "memory",
  "memory_tidy",
  "changes_each_round",
  "helpers",
  "handoffs",
  "output",
  "output_rules",
  "output_shape",
  "rules_followed",
  "starts",
  "finishes",
  "at_once",
  "runs",
] as const;

/** The keys versions are written under. A copy starts without them: they are the original's history (`forkRules.ts`). */
export const VERSION_KEYS = ["version", "previous", "previous_more", "agent_version"] as const;

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const whole = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null);

interface VersionedNode {
  id: string;
  type: string;
  parent_id?: string | null;
  payload?: unknown;
}

export interface PreviousVersion {
  version: number;
  /** The step that changed it into the next version, by node id; null when nobody said. */
  changedIn: string | null;
  setup: Raw;
}

export interface AgentVersions {
  version: number;
  /** Newest first. */
  previous: PreviousVersion[];
  /** How many older versions were not kept. */
  more: number;
}

export const isVersioned = (node: Pick<VersionedNode, "type" | "parent_id" | "payload">): boolean => node.type === AGENT && !isSubagentNode(node);

/** The version a payload is at; 1 when it says none. */
export const versionOf = (payload: unknown): number => (isRecord(payload) ? (whole(payload.version) ?? 1) : 1);

/** An agent's versions, read defensively from its payload. */
export function agentVersionsOf(payload: unknown): AgentVersions {
  const raw = isRecord(payload) ? payload : {};
  const version = versionOf(raw);
  const rows = (Array.isArray(raw.previous) ? raw.previous : []).flatMap((entry): PreviousVersion[] => {
    if (!isRecord(entry)) return [];
    const at = whole(entry.version);
    if (at === null || at >= version) return [];
    return [{ version: at, changedIn: typeof entry.changed_in === "string" && entry.changed_in ? entry.changed_in : null, setup: isRecord(entry.setup) ? entry.setup : {} }];
  });
  return { version, previous: rows.sort((a, b) => b.version - a.version), more: whole(raw.previous_more) ?? 0 };
}

/** A payload's setup alone. */
export function setupOf(payload: unknown): Raw {
  const raw = isRecord(payload) ? payload : {};
  return Object.fromEntries(SETUP_KEYS.flatMap((key) => (raw[key] === undefined ? [] : [[key, raw[key]]])));
}

/** A value with its keys in one order and what says nothing left out, so a key put back in another order is no change. */
function plain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(plain);
  if (!isRecord(value)) return typeof value === "string" ? value.trim() : value;
  const entries = Object.entries(value).map(([key, item]) => [key, plain(item)] as const);
  return Object.fromEntries(entries.filter(([, item]) => !isEmpty(item)).sort(([a], [b]) => (a < b ? -1 : 1)));
}
const isEmpty = (value: unknown): boolean => value === null || value === undefined || value === "" || value === false || (Array.isArray(value) && value.length === 0) || (isRecord(value) && Object.keys(value).length === 0);

export const setupChanged = (before: unknown, now: unknown): boolean => JSON.stringify(plain(setupOf(before))) !== JSON.stringify(plain(setupOf(now)));

/** Every string in a value with its keys and tokens taken out: one the builder removed must not stay behind in an old version. */
function withoutSecrets(value: unknown): unknown {
  if (typeof value === "string") return redactSecrets(value);
  if (Array.isArray(value)) return value.map(withoutSecrets);
  return isRecord(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutSecrets(item)])) : value;
}

/**
 * The payload after a save changed the setup: the setup it had goes to `previous` with the step that changed it, and the version
 * rises. The same payload when the setup is as it was.
 */
export function withNewVersion(before: unknown, now: Raw, changedIn: string | null): Raw {
  if (!setupChanged(before, now)) return now;
  const held = agentVersionsOf(now);
  const rows = [{ version: held.version, changedIn, setup: withoutSecrets(setupOf(before)) as Raw }, ...held.previous];
  const more = held.more + Math.max(0, rows.length - PREVIOUS_MAX);
  return {
    ...now,
    version: held.version + 1,
    previous: rows.slice(0, PREVIOUS_MAX).map((row) => ({ version: row.version, ...(row.changedIn ? { changed_in: row.changedIn } : null), setup: row.setup })),
    ...(more > 0 ? { previous_more: more } : null),
  };
}

/** The version a thing that names an agent used: the one it kept, else the agent's version now. */
export const usedVersionOf = (stored: unknown, agentPayload: unknown): number => whole(stored) ?? versionOf(agentPayload);

/** The agent a check says it tested, by id: a check is a use of the agent as it was then. */
const testedOf = (payload: Raw): unknown => (typeof payload.tests === "string" ? payload.tests : isRecord(payload.tests) ? (payload.tests.node ?? payload.tests.node_id) : null);

/**
 * A node that names the agent, with the version it used kept: on each input that names it, and on the node itself when it sits in
 * the agent or tests it. The same payload when it names it nowhere, or has said its version already.
 */
export function withAgentVersion(node: VersionedNode, agentId: string, version: number): Raw | null {
  const payload = isRecord(node.payload) ? node.payload : {};
  let next = payload;
  if (Array.isArray(payload.uses) && payload.uses.some((use) => isRecord(use) && use.node_id === agentId && whole(use.agent_version) === null)) {
    next = { ...next, uses: payload.uses.map((use) => (isRecord(use) && use.node_id === agentId && whole(use.agent_version) === null ? { ...use, agent_version: version } : use)) };
  }
  if ((node.parent_id === agentId || testedOf(payload) === agentId) && whole(payload.agent_version) === null) next = { ...next, agent_version: version };
  return next === payload ? null : next;
}

registerCleaners(AGENT, {
  /** The list with a version taken out by the builder; nothing else writes it through the extras writer. */
  previous: (value) => {
    const rows = agentVersionsOf({ version: Number.MAX_SAFE_INTEGER, previous: value }).previous.slice(0, PREVIOUS_MAX);
    return rows.length > 0 ? (rows.map((row) => ({ version: row.version, ...(row.changedIn ? { changed_in: row.changedIn } : null), setup: row.setup })) as unknown as Json) : null;
  },
});
