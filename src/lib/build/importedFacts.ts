/* LP-07: what an import records of a session's place beside others: when it ran, which copy of the project it worked in, and what
   started it. Kept on the session's entry (`sessions_meta[key].imported`) for the importer, so a group can be proposed once its other
   members are in the build. PURE. A folder is its last name only, never a path. */

import type { TranscriptProposal } from "./intake";

export interface ImportedFacts {
  /** Its first and last recorded times, as UTC. Absent when any time does not say its zone: then nobody can say what it overlapped. */
  from?: string;
  to?: string;
  /** The session's id in its own harness, which another session's `launched_from` names. */
  log?: string;
  repository?: string;
  /** The worktree it worked in, when its folder or the list of worktrees says so. A branch alone never does. */
  worktree?: string;
  branch?: string;
  /** LP-08: its own name in the team it was started in. */
  agent?: string;
  /** What the record says started it: another session's `log`, or a team's name. */
  launched_from?: string;
}

const KEYS = ["log", "repository", "worktree", "branch", "agent", "launched_from"] as const;
const FACT_MAX = 200;

const said = (value: unknown): string => (typeof value === "string" ? value.trim().slice(0, FACT_MAX) : "");
/** A time that says its zone, as UTC; null for one that does not, or is no time. */
export const zonedTime = (value: unknown): string | null => (typeof value === "string" && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:?\d\d)$/i.test(value.trim()) && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : null);

/** The facts as they are stored, read defensively; undefined when there are none. */
export function importedFactsOf(value: unknown): ImportedFacts | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const [from, to] = [zonedTime(raw.from), zonedTime(raw.to)];
  const out: ImportedFacts = from && to && from <= to ? { from, to } : {};
  for (const key of KEYS) if (said(raw[key])) out[key] = said(raw[key]);
  return Object.keys(out).length > 0 ? out : undefined;
}

/** What one import says of itself. A reader that gives no first and last time gives its prompts' own. */
export function importedFactsIn(proposal: TranscriptProposal): ImportedFacts | undefined {
  const given = proposal.events.map((event) => event.occurred_at).filter((at) => typeof at === "string" && at !== "");
  const times = given.map(zonedTime);
  const clock = times.length > 0 && times.every((at) => at !== null) ? (times as string[]).sort() : [];
  return importedFactsOf({ ...(clock.length > 0 && !proposal.place ? { from: clock[0], to: clock[clock.length - 1] } : null), ...proposal.place });
}

/** Whether two sessions' records overlap. False where either one's times are not known. */
export const timesOverlap = (a: ImportedFacts, b: ImportedFacts): boolean => Boolean(a.from && a.to && b.from && b.to && a.from < b.to && b.from < a.to);
