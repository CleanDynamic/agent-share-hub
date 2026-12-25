/* AG-01: an agent's setup has versions. PURE, but for registering the cleaners the extras writer uses.

   An agent's node holds its setup as it is now, with `payload.version` (absent: 1). A save that changes the setup keeps the one it
   had only when it matters: a step used it, or the builder said which step changed it ("Changed in"). It then goes into
   `payload.previous`, with its number and that step, and the number rises. Any other save replaces the setup and leaves the number
   alone, because a kept setup is public with a posted build: a drafting edit, or a name taken out, must not stay readable. The
   newest PREVIOUS_MAX are kept; older ones are a count (`payload.previous_more`). What names an agent keeps the version it named (`agent_version`, on the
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
  changedHint: "The step where this change happened. Keeps the version before it, which readers can see.",
  /** What a step that used a version no longer kept reads. */
  notKept: (version: number) => `${VERSION_COPY.short(version)}, not kept`,
  /** Said when a save on a posted build keeps a version, with Remove beside it. */
  readersSee: (version: number) => `Readers can still see ${VERSION_COPY.short(version)}`,
  remove: "Remove",
  /** The history's line for it. */
  removed: (version: number) => `Removed ${VERSION_COPY.short(version)}`,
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
  "own_mode",
  "reviewer_model",
  "sandbox",
  "network",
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
  "schedule_ends",
  "finishes",
  "at_once",
  "at_once_limit",
  "runs",
  // AG-03: the file it was read from, and its harness's own tools.
  "agent_file",
  "built_in_tools",
] as const;

/** The keys versions are written under. A copy starts without them: they are the original's history. Kept with the rules that drop them (RP-02). */
export { VERSION_KEYS } from "../../../supabase/functions/_shared/steps/method.ts";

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
 * The payload after a save changed a setup worth keeping (`keepsVersion`): the setup it had goes to `previous` with the step that
 * changed it, and the version rises. The same payload when the setup is as it was.
 */
export function withNewVersion(before: unknown, now: Raw, changedIn: string | null): Raw {
  if (!setupChanged(before, now)) return now;
  const held = agentVersionsOf(now);
  const rows = [{ version: held.version, changedIn, setup: withoutSecrets(setupOf(before)) as Raw }, ...held.previous];
  const more = held.more + Math.max(0, rows.length - PREVIOUS_MAX);
  return {
    ...now,
    version: held.version + 1,
    previous: previousOf(rows.slice(0, PREVIOUS_MAX)),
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

/** Whether a node used the agent as it is now: it names it and has not said an earlier version. */
const usesNow = (node: VersionedNode, agentId: string, version: number): boolean => {
  const payload = isRecord(node.payload) ? node.payload : {};
  const now = (stored: unknown) => (whole(stored) ?? version) === version;
  return (Array.isArray(payload.uses) && payload.uses.some((use) => isRecord(use) && use.node_id === agentId && now(use.agent_version))) || ((node.parent_id === agentId || testedOf(payload) === agentId) && now(payload.agent_version));
};

/** Whether the setup an agent had is kept when a save changes it: a step used it, or the builder said which step changed it. */
export const keepsVersion = (nodes: readonly VersionedNode[], agentId: string, version: number, changedIn: string | null): boolean =>
  Boolean(changedIn) || nodes.some((node) => node.id !== agentId && usesNow(node, agentId, version));

/** `previous` as it is stored. */
export const previousOf = (rows: readonly PreviousVersion[]): Raw[] => rows.map((row) => ({ version: row.version, ...(row.changedIn ? { changed_in: row.changedIn } : null), setup: row.setup }));

/** `previous` with one version taken out, as the extras writer takes it. */
export const previousWithout = (payload: unknown, version: number): Raw[] => previousOf(agentVersionsOf(payload).previous.filter((entry) => entry.version !== version));

/** What a step says of the earlier version it used: "v1", or "v1, not kept" once that setup is gone. Null for the version now. */
export function usedLine(stored: unknown, agentPayload: unknown): string | null {
  const used = whole(stored);
  const { version, previous } = agentVersionsOf(agentPayload);
  if (used === null || used >= version) return null;
  return previous.some((entry) => entry.version === used) ? VERSION_COPY.short(used) : VERSION_COPY.notKept(used);
}

/** What a node says of the versions it used: by agent for each input, and of the agent it sits in or tests. */
export function usedLinesOf(node: VersionedNode, agents: ReadonlyMap<string, VersionedNode>): { inputs: Record<string, string>; own: string | null } {
  const payload = isRecord(node.payload) ? node.payload : {};
  const inputs: Record<string, string> = {};
  for (const use of Array.isArray(payload.uses) ? payload.uses : []) {
    const agent = isRecord(use) && typeof use.node_id === "string" ? agents.get(use.node_id) : undefined;
    const said = agent && isRecord(use) ? usedLine(use.agent_version, agent.payload) : null;
    if (agent && said) inputs[agent.id] = said;
  }
  const tested = testedOf(payload);
  const agent = agents.get(node.parent_id ?? "") ?? (typeof tested === "string" ? agents.get(tested) : undefined);
  return { inputs, own: agent ? usedLine(payload.agent_version, agent.payload) : null };
}

registerCleaners(AGENT, {
  /** The list with a version taken out by the builder; nothing else writes it through the extras writer. */
  previous: (value) => {
    const rows = agentVersionsOf({ version: Number.MAX_SAFE_INTEGER, previous: value }).previous.slice(0, PREVIOUS_MAX);
    return rows.length > 0 ? (previousOf(rows) as unknown as Json) : null;
  },
});
