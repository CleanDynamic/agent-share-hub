/* AG-06, Decision 6: the harness's own tools a step used. PURE.

   `payload.tools_used` on a prompt, an agent or a code tile: a list of `{ name, calls?, targets?, from? }`, the names exactly as the
   harness writes them. An import says how many calls each had and marks itself (`from: "import"`); a tool the builder picks from the
   harness's list has neither. `targets` is what each call acted on, when a source kept it: no reader of ours does today.

   An integration's `tools_used` is another shape, a count by name (`toolsUsedOf` in graph.ts), and is not read here.

   A call that starts an agent (Claude Code's `Agent`) is a delegation: it is counted as one and never listed as a tool. */

import type { Json } from "@/integrations/supabase/types";
import { categoriesOf, isDelegation } from "@/lib/tools/builtInTools";

import { countSaid } from "./agentCounts";
import { registerCleaners } from "./tileExtras";

export interface ToolUse {
  name: string;
  calls?: number;
  targets?: string[];
  from?: "import";
}

/** The most tools one step names, the longest name, and the most targets kept of one tool. */
export const TOOLS_USED_MAX = 60;
const NAME_MAX = 120;
const TARGETS_MAX = 50;
const TARGET_MAX = 200;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function toolUsesOf(raw: unknown): ToolUse[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .flatMap((entry): ToolUse[] => {
      const name = isRecord(entry) ? said(entry.name, NAME_MAX) : "";
      if (!isRecord(entry) || !name || seen.has(name)) return [];
      seen.add(name);
      const targets = Array.isArray(entry.targets) ? entry.targets.map((target) => said(target, TARGET_MAX)).filter(Boolean).slice(0, TARGETS_MAX) : [];
      const calls = typeof entry.calls === "number" && Number.isInteger(entry.calls) && entry.calls > 0 ? Math.max(entry.calls, targets.length) : targets.length;
      return [{ name, ...(calls > 0 ? { calls } : null), ...(targets.length > 0 ? { targets } : null), ...(entry.from === "import" ? { from: "import" as const } : null) }];
    })
    .slice(0, TOOLS_USED_MAX);
}

const cleaner = (value: unknown): Json | null => {
  const uses = toolUsesOf(value);
  return uses.length > 0 ? (uses as unknown as Json) : null;
};
for (const type of ["prompt", "agent_config", "code"]) registerCleaners(type, { tools_used: cleaner });

export const TOOLS_USED_COPY = {
  label: "Tools used",
  tools: "Tools",
  builtIn: "Built in",
  line: (words: readonly string[]) => `Used tools: ${words.join(", ")}`,
  /** LP-01: a delegation is an agent it started, said as that count is said everywhere. */
  delegated: (n: number) => countSaid("started", n) as string,
  show: "Show calls",
  hide: "Hide calls",
  calls: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "call" : "calls"}`,
  fromImport: (calls: string) => `${calls}, from the imported session`,
  add: "Add a tool",
  remove: (name: string) => `Remove ${name}`,
  agents: "An agent it started is added as a subagent.",
} as const;

/** One row of the opened calls: the tool, and what it acted on; how many calls when that was not kept. */
export interface CallRow {
  name: string;
  target: string;
}

export interface ToolsUsedFacts {
  /** "Read files", "Shell": plain categories, or the names themselves for a harness whose list isn't known. */
  categories: string[];
  delegated: number;
  /** The calls an import kept; empty when none were. */
  calls: CallRow[];
  /** How many calls those are. */
  total: number;
}

/** What a tile says of the tools a step used; null when it stores none. `subagents` is how many agents already stand inside it. */
export function toolsUsedFacts(uses: readonly ToolUse[] | undefined, toolId: string | null, subagents = 0): ToolsUsedFacts | null {
  if (!uses?.length) return null;
  const plain = uses.filter((use) => !isDelegation(toolId, use.name));
  const started = uses.filter((use) => isDelegation(toolId, use.name)).reduce((sum, use) => sum + (use.calls ?? 1), 0);
  const kept = plain.filter((use) => use.from === "import" && use.calls);
  return {
    categories: categoriesOf(toolId, plain.map((use) => use.name)),
    // A delegation and the subagent it made are one agent.
    delegated: Math.max(started, subagents),
    calls: kept.flatMap((use) => {
      const targets = use.targets ?? [];
      const rest = (use.calls ?? 0) - targets.length;
      return [...targets.map((target) => ({ name: use.name, target })), ...(rest > 0 ? [{ name: use.name, target: TOOLS_USED_COPY.calls(rest) }] : [])];
    }),
    total: kept.reduce((sum, use) => sum + (use.calls ?? 0), 0),
  };
}

/** "Used tools: Read files, Write files, 2 agents started". */
export const toolsUsedLine = (facts: Pick<ToolsUsedFacts, "categories" | "delegated">): string => TOOLS_USED_COPY.line([...facts.categories, ...(facts.delegated > 0 ? [TOOLS_USED_COPY.delegated(facts.delegated)] : [])]);
