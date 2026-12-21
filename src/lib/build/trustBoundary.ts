// SV-28 Part 6: the trust boundary. An agent that reads outside content (email, web pages, messages the maker does not control)
// can be steered by what it reads. When its work reaches an agent that can send messages, write to accounts or spend, with no
// person approving in between, a reader should know before copying it.
//
//   Reads outside content  `readsOutsideContent(agent, tree)` names at least one tool (the harness, or an Available tool whose
//                          registry entry has `readsOutside: true`). `reads` holds those names.
//   Can send or spend      any `tool_permissions` value is `write` or `delegated`, or `approval_mode` is `full`. `acts` holds the
//                          tools and what they may do ("Slack", "write"), or "full access". SW-07 P4: read through
//                          `accessOfPermission` with the tool's `account` beside it, so Read and write with "The builder's own
//                          account" reads "acts as the builder", as `delegated` does.
//   A crossing             one agent that does both, or a handoff rule from an agent that reads to one that acts. One agent that
//                          reads and writes through the same tool is a crossing: it is the commonest injection path (an email that
//                          makes the agent forward the inbox; a Slack message that makes it post private content elsewhere).
//   Not a crossing         when an approval sits between: the handoff rule has `needs_approval`; every job of the receiving agent
//                          has `needs_approval`; an Approval step blocks the receiving agent (or the team it is in); or the
//                          receiving agent's approvals (its session's, SW-01, else its own `approval_mode`) are `every` or
//                          `reviewer`.
//
// It describes the build; it blocks nothing. PURE.

import { labelOf } from "@/lib/build/customEntry";
import { toolName } from "@/lib/tools/registry";

import { accessOfPermission, actsAsBuilder } from "./toolAccess";
import { sessionApprovals, sessionsMetaFrom } from "./effectiveSettings";
import { readsOutsideContent } from "./outsideContent";
import { agentLabel, gateOf, handoffsOf, jobOf, type TeamNode } from "./teamFields";
import type { BuildRecord } from "./types";

export interface Crossing {
  /** The agent that reads outside content. */
  from: string;
  /** The agent that can send or spend: `from` itself when one agent does both. */
  to: string;
  reads: string[];
  acts: string[];
}

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const flat = (nodes: readonly TeamNode[]): TeamNode[] => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);
const payloadOf = (node: TeamNode | undefined): Raw => (node && isRecord(node.payload) ? node.payload : {});

const AGENT = "agent_config";
const TOOL_NODE = "integration";

/** An agent's Available tools as tool ids: an integration node's service, or the id or name stored as it is. */
function toolsOf(payload: Raw, all: readonly TeamNode[]): string[] {
  const raw = Array.isArray(payload.tools) ? payload.tools : [];
  return raw.flatMap((entry) => {
    if (typeof entry === "string" && entry.trim()) return [entry.trim()];
    const ref = isRecord(entry) && typeof entry.tool_ref === "string" ? entry.tool_ref : null;
    const service = ref ? labelOf(payloadOf(all.find((node) => node.id === ref && node.type === TOOL_NODE)).service) : null;
    return typeof service === "string" && service.trim() ? [service.trim()] : [];
  });
}

/** The outside tools an agent reads, through `readsOutsideContent`: its harness, then each of its tools. */
export function readsOf(agent: TeamNode, all: readonly TeamNode[]): string[] {
  const payload = payloadOf(agent);
  const tools = toolsOf(payload, all);
  const nodes = tools.map((service, at) => ({ id: `tool:${at}`, type: TOOL_NODE, payload: { service } }));
  return readsOutsideContent({ kind: "agent", harness: typeof payload.harness === "string" ? payload.harness : null, toolRefs: nodes.map((node) => node.id) }, nodes);
}

/** SW-01 P5: the approvals an agent ran with: its session's (`sessionApprovals`), else its own. */
type Meta = Readonly<Record<string, unknown>>;
const approvalOf = (agent: TeamNode, all: readonly TeamNode[], meta: Meta): string | undefined => (sessionApprovals(all, meta, agent.id) ?? undefined)?.mode;

/** SW-07 P4: the account a tool used, from its Tool node in the build (by service), when one says. */
function accountOf(tool: string, all: readonly TeamNode[]): unknown {
  const node = all.find((candidate) => candidate.type === TOOL_NODE && labelOf(payloadOf(candidate).service) === tool && payloadOf(candidate).account !== undefined);
  return node ? payloadOf(node).account : undefined;
}

/** What an agent may do that sends or spends: its tools with Read and write or Acts as the builder, and full access. */
export function actsOf(agent: TeamNode, all: readonly TeamNode[] = [agent], meta: Meta = {}): string[] {
  const payload = payloadOf(agent);
  const permissions = isRecord(payload.tool_permissions) ? payload.tool_permissions : {};
  const tools: string[] = [];
  const kinds: string[] = [];
  for (const [tool, permission] of Object.entries(permissions)) {
    const facts = accessOfPermission(permission, accountOf(tool, all));
    if (facts.access !== "write") continue;
    const name = toolName(tool) ?? tool;
    if (!tools.includes(name)) tools.push(name);
    const word = actsAsBuilder(facts) ? "acts as the builder" : "write";
    if (!kinds.includes(word)) kinds.push(word);
  }
  return [...tools, ...kinds, ...(approvalOf(agent, all, meta) === "full" ? ["full access"] : [])];
}

/** Whether a person approves before this agent acts on work it is given. */
function approvedBefore(agent: TeamNode, all: readonly TeamNode[], meta: Meta): boolean {
  const mode = approvalOf(agent, all, meta);
  if (mode === "every" || mode === "reviewer") return true;
  const jobs = all.filter((node) => node.parent_id === agent.id && node.type === "prompt").map((node) => jobOf(node.payload));
  if (jobs.length > 0 && jobs.every((job) => job.needsApproval)) return true;
  const holders = [agent.id, ...(agent.parent_id ? [agent.parent_id] : [])];
  return all.some((node) => node.type === "manual_step" && (gateOf(node.payload)?.blocks ?? []).some((id) => holders.includes(id)));
}

/** The build's trust boundary crossings, in the order of its agents, each once. */
export function trustBoundaryOf(build: Pick<BuildRecord, "tree"> | { tree: readonly TeamNode[]; /** SW-01 P5: `making.sessions_meta`, for the sessions' approvals. */ sessions?: Readonly<Record<string, unknown>> }): Crossing[] {
  const all = flat(build.tree as readonly TeamNode[]);
  // SW-01 P5: the sessions' approvals, from the build's making (a whole record) or as given.
  const meta: Meta = ("sessions" in build && build.sessions) || sessionsMetaFrom(build);
  const agents = all.filter((node) => node.type === AGENT);
  const out: Crossing[] = [];
  const add = (crossing: Crossing) => {
    if (!out.some((entry) => entry.from === crossing.from && entry.to === crossing.to)) out.push(crossing);
  };
  for (const agent of agents) {
    const reads = readsOf(agent, all);
    if (reads.length === 0) continue;
    const acts = actsOf(agent, all, meta);
    // One agent that does both, including through the same tool.
    if (acts.length > 0 && !approvedBefore(agent, all, meta)) add({ from: agent.id, to: agent.id, reads, acts });
    for (const rule of handoffsOf(agent.payload)) {
      if (rule.needs_approval) continue;
      const to = agents.find((node) => node.id === rule.to);
      if (!to || to.parent_id !== agent.parent_id) continue;
      const theirs = actsOf(to, all, meta);
      if (theirs.length > 0 && !approvedBefore(to, all, meta)) add({ from: agent.id, to: to.id, reads, acts: theirs });
    }
  }
  return out;
}

/* ── the words ── */

export const TRUST_COPY = { head: "Trust boundary" } as const;

/** What `acts` says that is not a tool's name. */
const ACT_WORDS = ["write", "acts as the builder", "full access"];

/** The tools a crossing can send in: its `acts` without the permission words. */
export const sendsIn = (crossing: Pick<Crossing, "acts">): string[] => crossing.acts.filter((word) => !ACT_WORDS.includes(word));

const join = (names: readonly string[]): string => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** What an agent is called in these lines: its role, else its title. */
export function crossingNames(crossing: Crossing, tree: readonly TeamNode[]): { from: string; to: string } {
  const all = flat(tree);
  return { from: agentLabel(all.find((node) => node.id === crossing.from)), to: agentLabel(all.find((node) => node.id === crossing.to)) };
}

/** Details, under Trust boundary: "Reads outside content (Gmail) and passes work to Operations, which can send (Slack, write). No approval between." */
export function crossingDetail(crossing: Crossing, tree: readonly TeamNode[]): string {
  const { to } = crossingNames(crossing, tree);
  const acts = crossing.acts.join(", ");
  return crossing.from === crossing.to
    ? `Reads outside content (${join(crossing.reads)}) and can send (${acts}). No approval between.`
    : `Reads outside content (${join(crossing.reads)}) and passes work to ${to}, which can send (${acts}). No approval between.`;
}

/** Before you copy: "Research reads outside content and passes work to Operations, which can send or spend, with no approval between." */
export function crossingLine(crossing: Crossing, tree: readonly TeamNode[]): string {
  const { from, to } = crossingNames(crossing, tree);
  return crossing.from === crossing.to
    ? `${from} reads outside content and can ${sendsIn(crossing).length > 0 ? `send in ${join(sendsIn(crossing))}` : "send or spend"}, with no approval between.`
    : `${from} reads outside content and passes work to ${to}, which can send or spend, with no approval between.`;
}
