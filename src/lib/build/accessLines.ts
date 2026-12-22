/* AG-05 Part 4: what an agent could reach and do, as plain lines for the panel's Access section. PURE.

   Each line comes from one stored answer: what it could reach (its session's access), what it could do (its tools' permissions), its
   approval mode, whose account, isolation and network. One nobody gave reads "<thing> not recorded"; one answered with a state says
   the state. `how` is said only where the source says how the limit was applied: a harness applies its own modes, as the mode's page
   says. No line judges: nothing here is called safe or verified, and none is coloured. */

import { ANSWER_COPY, answerStatesOf, hidesValue, type ChosenState } from "@/lib/agents/answerSource";
import { toolFor, toolName } from "@/lib/tools/registry";

import { agentFieldsOf, APPROVAL_LABEL, APPROVALS_COPY, NETWORK_LABEL, type ApprovalMode, type Network, type Sandbox } from "./agentFields";
import { labelOf } from "./customEntry";
import { toolRefsOf } from "./graph";
import { modesOf } from "./harnessMap";
import type { AccessEntry, AccessScope, AccessSystem, Isolation } from "./sessionAccess";
import { accessOfPermission, toolAccessOf, type ToolAccount } from "./toolAccess";

export const ACCESS_COPY = {
  heading: "Access",
  notRecorded: (thing: string) => `${thing} not recorded`,
  stated: (thing: string, state: ChosenState) => `${thing}: ${ANSWER_COPY.state[state].toLowerCase()}`,
  things: { reach: "Systems it could reach", tools: "Tool permissions", mode: "Approval mode", account: "Account", isolation: "Isolation", network: "Network access" },
  fromSession: (n: number) => `From Session ${n}`,
  /** A harness's own mode is applied by the harness. */
  byHarness: (harness: string) => `${harness} applies this`,
  mode: (line: string, name: string) => `${line.replace(/\.$/, "")} (${name})`,
  tool: { read: (name: string) => `Can read in ${name}`, write: (name: string) => `Can read and write in ${name}` },
  account: {
    own: "Uses the builder's own account",
    shared: "Uses a shared or team account",
    service: "Uses a separate service account",
    none: "Uses no account",
  } satisfies Record<ToolAccount, string>,
  accountIn: (line: string, names: string) => `${line} in ${names}`,
  sandbox: { none: "Works on the host, with no sandbox", container: "Works in a container", vm: "Works in a virtual machine", vendor: "Works in the vendor's cloud" } satisfies Record<Sandbox, string>,
  isolation: { worktree: "Works in a Git worktree", container: "Works in a container", vm: "Works in a virtual machine", none: "Works with no isolation" } satisfies Record<Isolation, string>,
  /** Part 3: a model that reviews its work is a check. */
  addReviewer: "Add the reviewer as a Check",
} as const;

/** What a session's access lets an agent do, one line for each system. */
const REACH: Record<AccessSystem, Record<AccessScope, string>> = {
  code: { read: "Can read the code", write: "Can change the code" },
  tests: { read: "Can read the tests", write: "Can change the tests" },
  run_app: { read: "Can start the app", write: "Can start the app" },
  prod_logs: { read: "Can read production logs", write: "Can change production logs" },
  metrics: { read: "Can read metrics", write: "Can change metrics" },
  deploy: { read: "Can see deployments", write: "Can deploy" },
  release: { read: "Can see releases", write: "Can release" },
  feature_flags: { read: "Can read feature flags", write: "Can change feature flags" },
  issues: { read: "Can read issues", write: "Can change issues" },
  email_users: { read: "Can read users' email", write: "Can email users" },
  database: { read: "Can read the database", write: "Can change the database" },
};
const NETWORK: Record<Network, string> = { none: NETWORK_LABEL.none, limited: "Can reach only the sites it was allowed", open: "Can reach any site" };

export interface AccessLine {
  thing: keyof typeof ACCESS_COPY.things;
  text: string;
  /** Muted, after the line: where it came from, or how the limit was applied. */
  how?: string;
  /** Nobody gave this one: the line is muted. */
  missing?: true;
  /** It was answered with a state ("Not shared"), which a reader sees too. */
  stated?: true;
}

/** What an agent's session says, which it follows where it says nothing of its own. */
export interface SessionReach {
  number: number;
  harness?: string | null;
  mode?: ApprovalMode | null;
  access?: readonly AccessEntry[];
  isolation?: Isolation;
}

export interface AccessFrom {
  payload: unknown;
  session?: SessionReach | null;
  /** The build's tiles by id, for the tools the agent names. */
  nodes?: readonly { id: string; payload?: unknown; title?: string | null }[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const sameTool = (a: string | null | undefined, b: string | null | undefined): boolean => Boolean(a && b) && (toolFor(a)?.id ?? a) === (toolFor(b)?.id ?? b);

/** Each tool it names, with what it could do and whose account: the agent's own permission first, then the tool's tile. */
export function agentToolsOf(payload: Record<string, unknown>, nodes: AccessFrom["nodes"] = []) {
  const own = agentFieldsOf(payload).toolPermissions ?? {};
  const said = new Map(Object.entries(own).map(([tool, permission]) => [toolName(tool) ?? tool, accessOfPermission(permission, null)] as const));
  for (const ref of toolRefsOf(payload)) {
    const node = nodes.find((entry) => entry.id === ref);
    if (!node || !isRecord(node.payload)) continue;
    const service = labelOf(node.payload.service);
    const name = (service && (toolName(service) ?? service)) || node.title;
    if (!name) continue;
    const tile = toolAccessOf(node.payload);
    const first = said.get(name);
    said.set(name, { access: first?.access ?? tile.access, account: tile.account ?? first?.account ?? null });
  }
  return [...said].map(([name, facts]) => ({ name, ...facts }));
}

export function accessLinesOf({ payload: raw, session = null, nodes }: AccessFrom): AccessLine[] {
  const payload = isRecord(raw) ? raw : {};
  const fields = agentFieldsOf(payload);
  const states = answerStatesOf(payload);
  const { things } = ACCESS_COPY;
  const missing = (thing: AccessLine["thing"]): AccessLine => ({ thing, text: ACCESS_COPY.notRecorded(things[thing]), missing: true });
  const orMissing = (thing: AccessLine["thing"], lines: AccessLine[]): AccessLine[] => (lines.length > 0 ? lines : [missing(thing)]);
  const stated = (thing: AccessLine["thing"], state: ChosenState | undefined, lines: () => AccessLine[]): AccessLine[] =>
    state && hidesValue(state) ? [{ thing, text: ACCESS_COPY.stated(things[thing], state), missing: true, stated: true }] : lines();
  const fromSession = session ? { how: ACCESS_COPY.fromSession(session.number) } : null;

  const reach = (session?.access ?? []).map((entry): AccessLine => ({ thing: "reach", text: REACH[entry.system][entry.scope], ...fromSession }));

  const tools = agentToolsOf(payload, nodes);
  const can = tools.flatMap((tool): AccessLine[] => (tool.access ? [{ thing: "tools", text: ACCESS_COPY.tool[tool.access](tool.name) }] : []));

  const mode = (): AccessLine[] => {
    if (fields.ownMode) {
      const { harness, name } = fields.ownMode;
      const line = modesOf(harness).find((entry) => entry.name === name)?.line;
      return [{ thing: "mode", text: line ? ACCESS_COPY.mode(line, name) : name, ...(line ? { how: ACCESS_COPY.byHarness(toolName(harness) ?? harness) } : null) }];
    }
    // One of the four, kept from before harnesses' own modes were asked for.
    if (fields.approvalMode) return [{ thing: "mode", text: APPROVALS_COPY.recordedAs(APPROVAL_LABEL[fields.approvalMode]) }];
    if (!session?.mode) return [];
    const harness = typeof payload.harness === "string" ? payload.harness : null;
    const followed = !session.harness || sameTool(session.harness, harness) ? modesOf(harness).find((entry) => entry.reads === session.mode) : undefined;
    return [{ thing: "mode", text: followed ? ACCESS_COPY.mode(followed.line, followed.name) : APPROVALS_COPY.recordedAs(APPROVAL_LABEL[session.mode]), ...fromSession }];
  };

  const byAccount = new Map<ToolAccount, string[]>();
  for (const tool of tools) if (tool.account) byAccount.set(tool.account, [...(byAccount.get(tool.account) ?? []), tool.name]);
  const accounts = [...byAccount].map(([account, names]): AccessLine => ({ thing: "account", text: byAccount.size > 1 ? ACCESS_COPY.accountIn(ACCESS_COPY.account[account], names.join(", ")) : ACCESS_COPY.account[account] }));

  const isolation: AccessLine[] = fields.sandbox ? [{ thing: "isolation", text: ACCESS_COPY.sandbox[fields.sandbox] }] : session?.isolation ? [{ thing: "isolation", text: ACCESS_COPY.isolation[session.isolation], ...fromSession }] : [];

  return [
    ...orMissing("reach", reach),
    ...stated("tools", states.tools, () => orMissing("tools", can)),
    ...stated("mode", states.approvals, () => orMissing("mode", mode())),
    ...stated("account", states.tools, () => orMissing("account", accounts)),
    ...orMissing("isolation", isolation),
    ...orMissing("network", fields.network ? [{ thing: "network", text: NETWORK[fields.network] }] : []),
  ];
}

/** Part 3: whether to offer the reviewer as a check: a model reviews what it does, and no check says a model reviewed it. */
export function offersReviewer(id: string, payload: unknown, nodes: readonly { type?: string; payload?: unknown }[]): boolean {
  if (agentFieldsOf(payload).approvalMode !== "reviewer") return false;
  return !nodes.some((node) => node.type === "eval_run" && isRecord(node.payload) && node.payload.reviewer === "model" && node.payload.tests === id);
}
