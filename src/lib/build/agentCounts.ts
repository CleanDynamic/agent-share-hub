/* LP-01 Part 1: a count of agents says what it counts, in its own words (AG README Decision 5). PURE.

   Four counts, never one number for two of them: the setups, the agents started, the limit on how many could run at once, and how many
   did. Each reads whole wherever it stands, so no count needs the one beside it to be understood. "Chosen during the run" and "Not
   recorded" stay words. A count nobody stored says nothing: a limit is not how many ran, and neither is how many were started. */

/** `run`: chosen during the run. `not_recorded`: somebody said that it was not. Absent: nothing was said. */
export type SaidCount = number | "run" | "not_recorded";

const counted = (one: string, many: string) => (n: number): string => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

const COUNTS = {
  setups: { label: "Setups", say: counted("setup", "setups") },
  started: { label: "Agents started", say: counted("agent started", "agents started") },
  limit: { label: "Limit at once", say: (n: number) => `At most ${n.toLocaleString("en-GB")} at once` },
  ran: { label: "How many ran at once", say: (n: number) => `${n.toLocaleString("en-GB")} ran at once` },
} as const;
export type AgentCount = keyof typeof COUNTS;

export const COUNT_COPY = { chosenInRun: "Chosen during the run", notRecorded: "Not recorded" } as const;

/** What a row that holds the count is called. */
export const countLabel = (count: AgentCount): string => COUNTS[count].label;

/** "20 agents started"; "At most 10 at once"; "How many ran at once: Not recorded"; null when nothing was said. */
export function countSaid(count: AgentCount, value: SaidCount | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return COUNTS[count].say(value);
  return `${COUNTS[count].label}: ${value === "run" ? COUNT_COPY.chosenInRun : COUNT_COPY.notRecorded}`;
}
