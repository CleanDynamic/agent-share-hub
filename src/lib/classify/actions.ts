/* CL-06 Part 1: what the result can do outside the build, and whether a person approves it first. PURE.

   WHOSE ACTIONS. Only the result's (Decision 8). An agent that made the build is never read. An agent or a team is part of
   the result when a session made it (`made_by`) or when it starts on its own. Where the builder counted a result that
   runs with AI and no agent says either, every agent but a subagent is.

   WHAT COVERS AN ACTION. A Manual step where a person approves, blocking the agent on every path that reaches it; or the
   agent's own setup, asking a person before every action. A model approving, an approval on another branch and one that
   can be skipped never do.

   MISSING IS NEVER NO. "Without approval" needs the result's own setup to show it: a mode that never asks a person, or
   approvals recorded elsewhere in the result and none here. Otherwise the action is `unknown` and gives no value. This is
   what the steps show, never a verdict. */

import { labelOf } from "@/lib/build/customEntry";
import { startsOnItsOwn, agentBehaviourOf } from "@/lib/build/agentBehaviour";
import { namesApproval } from "@/lib/build/agentFields";
import { runsWhenOf } from "@/lib/build/decision";
import { AGENT_TYPE, CHECK_TYPE, MANUAL_STEP_TYPE, TEAM_TYPE, TOOL_TYPE, toolRefsOf, usesOf } from "@/lib/build/graph";
import { isSubagentNode } from "@/lib/build/stepModels";
import { gateOf, handoffsOf, jobOf } from "@/lib/build/teamFields";
import { isAgent, linksIn } from "@/lib/build/teamLinks";
import { accessOfPermission, toolAccessOf } from "@/lib/build/toolAccess";
import { toolUsesOf } from "@/lib/build/toolsUsed";
import type { NodeTree } from "@/lib/build/types";
import { builtInToolOf, type BuiltInCategory } from "@/lib/tools/builtInTools";
import { toolFor, toolName } from "@/lib/tools/registry";

import { ACTION_GROUPS, APPROVALS, CONSEQUENTIAL, type ActionApproval, type ActionFact, type ActionGroup } from "./actionFacts";
import type { AnswerState } from "./states";

export interface ActionsRead {
  /** An id of the Actions without approval list, or null: not recorded. */
  value: string | null;
  /** `not_applicable` for a result that does nothing once made. */
  state: AnswerState | null;
  actions: ActionFact[];
  /** Every tool of the result is recorded and none sends: only then is "Sends nothing" said. */
  sendsNothing: boolean;
  from: string[];
}

/** Results that act on nothing once they are made. */
const STATIC_KINDS: ReadonlySet<string> = new Set([
  "document-or-report", "presentation", "image-set", "video", "audio", "dataset", "spreadsheet", "spreadsheet-or-data-model", "fine-tuned-model", "model-adapter", "quantised-model", "merged-model", "benchmark-or-evaluation-dataset", "3d-model-or-design-file", "website-or-landing-page",
]);
/** Results that run with AI, so the build's agents are the result. */
const AGENT_KINDS: ReadonlySet<string> = new Set(["autonomous-agent", "multi-agent-system", "automation-workflow", "configured-assistant", "chatbot-or-assistant", "ai-feature-in-a-product"]);

/** What a service does with Read and write, by its name. Any other service changes records. */
const SENDS = /^(gmail|outlook|slack|telegram|whatsapp|discord|twilio|resend|sendgrid|mailchimp|mailgun|microsoft teams|messenger|intercom|x|twitter|linkedin|instagram|facebook|bluesky|mastodon)$/i;
const SPENDS = /^(stripe|paypal|square|adyen|gocardless|wise|coinbase|alpaca|interactive brokers)$/i;
const CONTROLS = /^(arduino|raspberry pi|ros 2|home assistant|philips hue|smartthings|mqtt)$/i;
const groupOfService = (name: string): ActionGroup => (SENDS.test(name) ? "sends-messages" : SPENDS.test(name) ? "spends-money" : CONTROLS.test(name) ? "controls-devices" : "changes-files-or-records");

/** A harness's own tool, by its plain category. Reading files, planning and asking act on nothing outside the build. */
const GROUP_OF_CATEGORY: Partial<Record<BuiltInCategory, ActionGroup>> = {
  "Write files": "changes-files-or-records",
  "Web search": "reads-the-web",
  "Web fetch": "reads-the-web",
  Browser: "reads-the-web",
  Shell: "other",
  "Code execution": "other",
  Other: "other",
};

/** The words an agent's Limits line uses for each kind ("Ask before sending"). */
const NAMES_GROUP: Partial<Record<ActionGroup, RegExp>> = {
  "sends-messages": /\b(send|sends|sending|email|emailing|messag\w+|post|posting|repl(?:y|ies|ying))\b/i,
  "changes-files-or-records": /\b(writ\w+|chang\w+|edit\w*|delet\w+|updat\w+|sav\w+)\b/i,
  "spends-money": /\b(pay\w*|spend\w*|buy\w*|purchas\w+|trad\w+|charg\w+)\b/i,
  "controls-devices": /\b(device\w*|switch\w*|mov\w+)\b/i,
};
const EVERY_ACTION = /\b(every|each|any|all)\s+\w*\s?actions?\b|\bbefore acting\b/i;

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const payloadOf = (node: NodeTree): Raw => (isRecord(node.payload) ? node.payload : {});
const said = (value: unknown): boolean => (Array.isArray(value) ? value.length > 0 : isRecord(value) ? Object.keys(value).length > 0 : typeof value === "string" ? value.trim() !== "" : value === true);
const isActor = (node: NodeTree): boolean => node.type === AGENT_TYPE || node.type === TEAM_TYPE;

export interface ActionsInput {
  /** Every placed node of the build, flat, each with its `parent_id`. */
  nodes: readonly NodeTree[];
  /** The kinds of the results the builder counted; null when none is answered. */
  countedKinds: readonly (string | null)[] | null;
}

/** What the tiles say of the result's actions. */
export function readActions({ nodes, countedKinds }: ActionsInput): ActionsRead {
  const nothing: ActionsRead = { value: null, state: null, actions: [], sendsNothing: false, from: [] };
  if (countedKinds && countedKinds.length > 0 && countedKinds.every((kind) => kind !== null && STATIC_KINDS.has(kind))) return { ...nothing, state: "not_applicable", sendsNothing: true };

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const parentOf = (node: NodeTree): NodeTree | undefined => (node.parent_id ? byId.get(node.parent_id) : undefined);
  /** A node, the agent or team it sits in, and so on up. */
  const holders = (node: NodeTree): NodeTree[] => {
    const parent = parentOf(node);
    return parent ? [node, ...holders(parent)] : [node];
  };
  const team = (node: NodeTree) => (parentOf(node)?.type === TEAM_TYPE ? parentOf(node)?.payload : undefined);
  const startsAlone = (node: NodeTree): boolean => startsOnItsOwn(agentBehaviourOf(node.payload, team(node)).starts);

  /* ── the agents, and the tools, of the result ── */
  const actorNodes = nodes.filter(isActor);
  const own = actorNodes.filter((node) => said(payloadOf(node).made_by) || startsAlone(node));
  const runsWithAi = (countedKinds ?? []).some((kind) => kind !== null && AGENT_KINDS.has(kind));
  const roots = own.length > 0 ? own : runsWithAi ? actorNodes.filter((node) => !isSubagentNode(node)) : [];
  const inScope = new Set(roots.map((node) => node.id));
  // What works inside one of them, or takes over from one, is the result's too.
  for (let grew = true; grew; ) {
    grew = false;
    for (const node of actorNodes) {
      if (inScope.has(node.id)) continue;
      const inside = node.parent_id !== null && inScope.has(node.parent_id);
      const handed = actorNodes.some((from) => inScope.has(from.id) && handoffsOf(from.payload).some((hand) => hand.to === node.id));
      if (inside || handed) {
        inScope.add(node.id);
        grew = true;
      }
    }
  }
  const agents = actorNodes.filter((node) => inScope.has(node.id) && node.type === AGENT_TYPE);
  // A workflow with no agent can act through its own tool steps.
  const toolSteps = (countedKinds ?? []).includes("automation-workflow") ? nodes.filter((node) => node.type === TOOL_TYPE && node.parent_id === null && payloadOf(node).step === true && toolAccessOf(node.payload).access === "write") : [];
  if (agents.length + toolSteps.length === 0) return nothing;

  /* ── the approvals ── */
  const gates = nodes.flatMap((node) => {
    const gate = node.type === MANUAL_STEP_TYPE ? gateOf(node.payload) : null;
    return gate ? [{ id: node.id, gate, blocking: gate.by !== "reviewer" && payloadOf(node).optional !== true && !runsWhenOf(payloadOf(node).runs_when) }] : [];
  });
  const scopeIds = new Set([...agents, ...toolSteps].flatMap((node) => holders(node).map((held) => held.id)));
  const modelChecks = nodes.filter((node) => node.type === CHECK_TYPE && payloadOf(node).reviewer === "model" && scopeIds.has(String(payloadOf(node).tests ?? "")));
  /** The result records approvals, so an agent none of them reaches is without one. */
  const recordsApprovals = gates.length > 0 || modelChecks.length > 0;

  const gateOver = (node: NodeTree): string | null => {
    const ids = holders(node).map((held) => held.id);
    return gates.find((entry) => entry.blocking && entry.gate.blocks.some((id) => ids.includes(id)))?.id ?? null;
  };
  /** The steps whose work reaches this one, each with whether a person approves the hand-over. */
  const before = (node: NodeTree): { node: NodeTree; approved: boolean }[] => {
    const out: { node: NodeTree; approved: boolean }[] = [];
    const add = (id: string, approved = false) => {
      const found = byId.get(id);
      if (found && found.id !== node.id) out.push({ node: found, approved });
    };
    for (const held of holders(node)) {
      for (const use of usesOf(held)) if (use.kind === "output") add(use.node_id);
      const when = runsWhenOf(payloadOf(held).runs_when);
      if (when) add(when.decision);
    }
    for (const other of actorNodes) for (const hand of handoffsOf(other.payload)) if (hand.to === node.id) add(other.id, hand.needs_approval === true);
    for (const link of linksIn(isRecord(team(node)) ? (team(node) as Raw).links : null)) {
      if ((link.kind === "sends" || link.kind === "takes_over") && isAgent(link.to) && link.to.agent === node.id && isAgent(link.from)) add(link.from.agent);
    }
    return out;
  };
  /** Whether a person approves on every path that reaches this step. */
  const covered = (node: NodeTree, seen: ReadonlySet<string> = new Set()): boolean => {
    if (gateOver(node)) return true;
    if (isActor(node) && startsAlone(node)) return false;
    const from = before(node);
    if (from.length === 0) return false;
    const next = new Set([...seen, node.id]);
    const open = from.filter((edge) => !next.has(edge.node.id));
    return open.length > 0 && open.every((edge) => edge.approved || covered(edge.node, next));
  };

  const approvalOf = (node: NodeTree, group: ActionGroup): ActionApproval => {
    if (covered(node)) return "before";
    const payload = payloadOf(node);
    const mode = payload.approval_mode ?? (isRecord(team(node)) ? (team(node) as Raw).approval_mode : undefined);
    if (mode === "every") return "before";
    if (mode === "full" || mode === "reviewer") return "without";
    // Which actions are risky is not recorded, and a mode of the harness's own that reads as none of the four says less.
    if (mode === "risky" || said(payload.own_mode)) return "unknown";
    if (said(payload.approvals) || said(payload.approval) || said(payload.needs_approval)) return "before";
    const jobs = nodes.filter((child) => child.parent_id === node.id && child.type === "prompt").map((child) => jobOf(child.payload));
    if (jobs.length > 0 && jobs.every((job) => job.needsApproval)) return "before";
    const limits = (Array.isArray(payload.limits) ? payload.limits : [payload.limits, payload.limit]).filter((line): line is string => typeof line === "string" && namesApproval(line));
    if (limits.some((line) => EVERY_ACTION.test(line) || NAMES_GROUP[group]?.test(line))) return "before";
    return recordsApprovals ? "without" : "unknown";
  };

  /* ── what each can do ── */
  const facts = new Map<string, ActionFact>();
  const note = (node: NodeTree, group: ActionGroup, approval: ActionApproval) => {
    const key = `${group}:${approval}`;
    const fact = facts.get(key) ?? { group, approval, from: [] };
    if (!fact.from.includes(node.id)) fact.from.push(node.id);
    facts.set(key, fact);
  };
  /** Every tool an agent has is named, with what it may do. */
  let complete = true;
  for (const node of agents) {
    const payload = payloadOf(node);
    const harness = toolFor(typeof payload.harness === "string" ? payload.harness : null)?.id ?? null;
    const builtIn = [...(Array.isArray(payload.built_in_tools) ? payload.built_in_tools.filter((name): name is string => typeof name === "string") : []), ...toolUsesOf(payload.tools_used).map((use) => use.name)];
    for (const name of builtIn) {
      const category = builtInToolOf(harness, name)?.category;
      const group = category ? GROUP_OF_CATEGORY[category] : "other";
      if (group === "other") complete = false;
      if (group) note(node, group, approvalOf(node, group));
    }
    const services = new Map<string, "read" | "write" | null>();
    for (const [tool, permission] of Object.entries(isRecord(payload.tool_permissions) ? payload.tool_permissions : {})) services.set(toolName(tool) ?? tool, accessOfPermission(permission, null).access);
    for (const ref of toolRefsOf(payload)) {
      const tile = byId.get(ref);
      const service = tile ? labelOf(payloadOf(tile).service) : null;
      if (!tile || !service) complete = false;
      else services.set(toolName(service) ?? service, services.get(toolName(service) ?? service) ?? toolAccessOf(tile.payload).access);
    }
    for (const [service, access] of services) {
      if (access === "read") continue;
      const group = groupOfService(service);
      // What it may do with the tool is not recorded, so neither is whether it acts.
      if (access === null) complete = false;
      note(node, group, access === null ? "unknown" : approvalOf(node, group));
    }
    if (builtIn.length + services.size === 0) complete = false;
  }
  for (const node of toolSteps) {
    const service = labelOf(payloadOf(node).service) ?? "";
    const group = groupOfService(toolName(service) ?? service);
    note(node, group, approvalOf(node, group));
  }

  const actions = [...facts.values()].sort((a, b) => ACTION_GROUPS.indexOf(a.group) - ACTION_GROUPS.indexOf(b.group) || APPROVALS.indexOf(a.approval) - APPROVALS.indexOf(b.approval));
  const matter = actions.filter((fact) => CONSEQUENTIAL.includes(fact.group));
  const any = (approval: ActionApproval) => matter.some((fact) => fact.approval === approval);
  const sources = (some: readonly ActionFact[]) => [...new Set(some.flatMap((fact) => fact.from))];
  const sendsNothing = complete && toolSteps.length === 0 && !actions.some((fact) => fact.group === "sends-messages");
  const read = (value: string | null, from: string[]): ActionsRead => ({ value, state: null, actions, sendsNothing, from });

  const gatesUsed = gates.filter((entry) => entry.blocking).map((entry) => entry.id);
  if (any("before") && any("without")) return read("mixed-controls", [...sources(matter), ...gatesUsed]);
  if (any("unknown")) return read(null, sources(matter));
  if (any("without")) return read("fully-autonomous", sources(matter));
  if (any("before")) {
    // Something else of the result works with no approval: a reader of the web, a helper before the approval.
    const asked = new Set(sources(matter));
    const free = agents.some((node) => !asked.has(node.id) && approvalOf(node, "other") !== "before") || actions.some((fact) => fact.approval === "without");
    return read(free ? "ai-acts-with-approval-gates" : "ai-suggests-and-you-approve", [...sources(matter), ...gatesUsed]);
  }
  // Nothing consequential: a person starts and continues every step, only where the steps say so.
  const directed = agents.length > 0 && complete && agents.every((node) => {
    const behaviour = agentBehaviourOf(node.payload, team(node));
    return behaviour.starts.length > 0 && !startsOnItsOwn(behaviour.starts) && behaviour.finishes?.ends.every((end) => end === "returns") === true;
  });
  return read(directed ? "you-do-each-step" : null, directed ? agents.map((node) => node.id) : sources(actions));
}
