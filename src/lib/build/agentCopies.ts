/* AG-09 Part 3: what a reader can copy from an agent, and nothing it does not have. PURE.

   Instructions, setup and task input are the builder's own words, as they were recorded. The checklist is put together here from the
   recorded details, so it says so (`MADE_FROM_DETAILS`). A key is named, never its value; what is Not shared is left out. */

import { answerStatesOf, hidesValue } from "@/lib/agents/answerSource";
import { readAgentFile } from "@/lib/agents/agentFiles";
import { agentFileOf, builtInToolsOf } from "@/lib/agents/agentSource";
import { toolFor, toolName } from "@/lib/tools/registry";

import { agentToolsOf } from "./accessLines";
import { MADE_FROM_DETAILS, definedInTiles } from "./agentCode";
import { deploymentTilesOf } from "./deployment";
import { stepTitle, toolRefsOf, type Step } from "./graph";
import { agentSetupItemsOf, setupServerOf } from "./setup";
import { TOOL_ACCOUNT_LABEL } from "./toolAccess";
import type { NodeTree } from "./types";

export type AgentCopyKind = "instructions" | "setup" | "input" | "checklist";
export interface AgentCopyItem {
  kind: AgentCopyKind;
  label: string;
  text: string;
  /** Put together here, not the builder's own words. */
  made?: true;
}

export const AGENT_COPIES_COPY = {
  label: "Copy",
  kinds: { instructions: "Copy instructions", setup: "Copy setup", input: "Copy task input", checklist: "Copy setup checklist" } satisfies Record<AgentCopyKind, string>,
  /** What a click says, by kind. */
  copied: { instructions: "Instructions copied", setup: "Setup copied", input: "Task input copied", checklist: "Setup checklist copied" } satisfies Record<AgentCopyKind, string>,
  /** Under the buttons: which of them is made here. */
  note: `Setup checklist: ${MADE_FROM_DETAILS}`,
  checklist: (name: string) => `Setup checklist for ${name}`,
  tools: "Tools",
  accounts: "Accounts",
  keys: "Keys, by name only",
  builtIn: (names: string) => `${names} (built in)`,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const flat = (nodes: readonly NodeTree[]): NodeTree[] => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);
const heading = (name: string, text: string, many: boolean): string => (many ? `# ${name}\n${text}` : text);

/** The names of the keys the agent's own servers, its tools' servers and its channels need. Values are never read. */
function keyNames(id: string, refs: readonly string[], tree: readonly NodeTree[]): string[] {
  const servers = [
    ...agentSetupItemsOf(tree, id).filter((item) => !item.notShared).map((item) => item.server),
    ...flat(tree).filter((node) => refs.includes(node.id) && isRecord(node.payload) && node.payload.not_shared !== true).map((node) => setupServerOf(node.payload)),
  ];
  const channels = deploymentTilesOf(tree as NodeTree[])
    .filter((tile) => tile.kind === "channel" && (tile.payload as unknown as Record<string, unknown>).agent === id)
    .map((tile) => toolFor((tile.payload as unknown as Record<string, unknown>).provider as string)?.secret);
  return [...new Set([...servers.flatMap((server) => (server ? [...Object.keys(server.env), ...Object.keys(server.headers)] : [])), ...channels.filter((name): name is string => Boolean(name))])];
}

function checklistOf(step: Step, payload: Record<string, unknown>, tree: readonly NodeTree[]): string | null {
  if (hidesValue(answerStatesOf(payload).tools)) return null;
  const refs = toolRefsOf(payload);
  const tools = agentToolsOf(payload, flat(tree));
  const typed = (Array.isArray(payload.tools) ? payload.tools : []).filter((entry): entry is string => typeof entry === "string" && Boolean(entry.trim())).map((entry) => toolName(entry) ?? entry);
  const builtIn = builtInToolsOf(payload);
  const sections: [string, string[]][] = [
    [AGENT_COPIES_COPY.tools, [...new Set([...tools.map((tool) => tool.name), ...typed]), ...(builtIn.length > 0 ? [AGENT_COPIES_COPY.builtIn(builtIn.join(", "))] : [])]],
    [AGENT_COPIES_COPY.accounts, tools.flatMap((tool) => (tool.account && tool.account !== "none" ? [`${tool.name}: ${TOOL_ACCOUNT_LABEL[tool.account]}`] : []))],
    [AGENT_COPIES_COPY.keys, keyNames(step.id, refs, tree)],
  ];
  const said = sections.filter(([, lines]) => lines.length > 0).map(([name, lines]) => `${name}\n${lines.map((line) => `- ${line}`).join("\n")}`);
  return said.length > 0 ? [AGENT_COPIES_COPY.checklist(stepTitle(step)), MADE_FROM_DETAILS, ...said].join("\n\n") : null;
}

/** What there is to copy of an agent, in the order the buttons stand. `parts` are the build's steps, inside ones included. */
export function agentCopiesOf(step: Step, parts: readonly Step[], tree: readonly NodeTree[] = []): AgentCopyItem[] {
  if (step.kind !== "agent") return [];
  const node = flat(tree).find((entry) => entry.id === step.id);
  const payload = node && isRecord(node.payload) ? node.payload : {};
  const states = answerStatesOf(payload);
  const file = agentFileOf(payload);
  const read = file?.text ? readAgentFile(file.text, { path: file.path, as: file.format }).read : null;
  const code = definedInTiles(step, parts).filter((tile) => tile.text.trim());
  const tasks = step.children.filter((child) => child.kind === "prompt" && !child.id.endsWith(":instructions") && child.text.trim());
  const texts: Record<AgentCopyKind, string | null | undefined> = {
    instructions: hidesValue(states.instructions) ? null : step.text.trim() || read?.instructions,
    setup: file?.text || code.map((tile) => heading(tile.name, tile.text, code.length > 1)).join("\n\n"),
    input: step.subagent?.sent || tasks.map((task) => heading(stepTitle(task), task.text.trim(), tasks.length > 1)).join("\n\n"),
    checklist: checklistOf(step, payload, tree),
  };
  return (Object.keys(AGENT_COPIES_COPY.kinds) as AgentCopyKind[]).flatMap((kind) => {
    const text = texts[kind];
    return text ? [{ kind, label: AGENT_COPIES_COPY.kinds[kind], text, ...(kind === "checklist" ? { made: true as const } : null) }] : [];
  });
}
