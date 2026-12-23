/* AG-09: a limit is a kind and a number: "3 times", "2 review cycles", "$5". PURE.

   One list of kinds, for what ends an agent's run (`agentBehaviour.ts`) and for a sentence of a team (`teamLinks.ts`). Review
   cycles count a reviewer sending work back, so that kind is offered only where one does (`limitUnitsFor`). */

export const LIMIT_UNITS = ["times", "cycles", "turns", "tool_calls", "minutes", "usd", "retries", "depth", "agents"] as const;
export type LimitUnit = (typeof LIMIT_UNITS)[number];
export interface RunLimit {
  n: number;
  of: LimitUnit;
}

/** The kinds, as the menu beside the number names them. */
export const LIMIT_UNIT_LABEL: Record<LimitUnit, string> = {
  times: "times",
  cycles: "review cycles",
  turns: "model turns",
  tool_calls: "tool calls",
  minutes: "minutes",
  usd: "dollars",
  retries: "retries",
  depth: "levels of nesting",
  agents: "agents at once",
};

const counted = (one: string, many: string) => (n: number): string => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
export const LIMIT_WORDS: Record<LimitUnit, (n: number) => string> = {
  times: counted("time", "times"),
  cycles: counted("review cycle", "review cycles"),
  turns: counted("model turn", "model turns"),
  tool_calls: counted("tool call", "tool calls"),
  minutes: counted("minute", "minutes"),
  usd: (n) => `$${n.toLocaleString("en-GB")}`,
  retries: counted("retry", "retries"),
  depth: counted("level of nesting", "levels of nesting"),
  agents: counted("agent at once", "agents at once"),
};

/** "At most 3 times". */
export const limitLabel = (limit: RunLimit): string => `At most ${LIMIT_WORDS[limit.of](limit.n)}`;

/** The kinds to offer. The one already held stays in its own menu, whatever it is. */
export const limitUnitsFor = (sentBack: boolean, held?: LimitUnit | null): LimitUnit[] => LIMIT_UNITS.filter((of) => of !== "cycles" || sentBack || held === "cycles");

/** A stored limit, or null: any whole number from 1. */
export function runLimitOf(raw: unknown): RunLimit | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { n, of } = raw as Record<string, unknown>;
  if (!LIMIT_UNITS.includes(of as LimitUnit) || typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) return null;
  return { n, of: of as LimitUnit };
}

/** The stored limits, one of each kind, in the order they were given. */
export function runLimitsOf(raw: unknown): RunLimit[] {
  if (!Array.isArray(raw)) return [];
  const out: RunLimit[] = [];
  for (const entry of raw) {
    const limit = runLimitOf(entry);
    if (limit && !out.some((kept) => kept.of === limit.of)) out.push(limit);
  }
  return out;
}
