/* SW-07 Part 2: when an agent starts, when it finishes, and how many run at once. PURE.

   `payload.runs` (`Runs`, one `RunsHow`) asked two questions in one: how an agent starts and when it finishes. The Agent
   progression asks them apart, in three new keys beside the old one on the agent's (or team's) payload:

     starts    a list, any number of `{ on, detail? }`: when I asked, on a schedule (the schedule line), when something happened
               (the event line), from a script or GitHub (the command), all the time in the background (what it listens for).
     finishes  AG-09, what ends each run: `{ ends, condition?, goal?, limits? }`. `ends` is any number of: it returns its output, a
               condition is met (`condition`), a person or caller stops it, a limit is reached (`limits`, each a kind and a number,
               `runLimit.ts`), it pauses for input, it keeps running (`goal`, its ongoing goal).
     schedule_ends  AG-09, when the schedule ends, for one that starts on a schedule or all the time.
     at_once   how many ran at the same time: any whole number; absent for one.

   Before AG-09 a finish was one `{ how, detail?, at_most? }`. It is read by the table in design/audits/ag/ag-00-before.md
   (`finishesOf`) and never rewritten: `at_most` is a limit of kind "times", and "When a goal is reached" is a condition.

   `payload.runs` stays readable and is never rewritten. Every reader goes through `agentBehaviourOf`: the new keys when any is
   stored, else `behaviourFromRuns` maps the old one. `runsFromBehaviour` gives the nearest `Runs` of an answer, so the readers
   that still switch on `runs.how` agree with the new keys. */

import { BACKGROUND_DETAIL_MAX, ONGOING_DETAIL_MAX, SCRIPT_DETAIL_MAX, UNTIL_DETAIL_MAX, WHEN_DETAIL_MAX, parseRuns, runsTakeChannels, untilClause, untilDetail, untilParts, type Runs } from "./graph";
import { countLabel, countSaid } from "./agentCounts";
import { limitLabel, runLimitsOf, type RunLimit } from "./runLimit";
import { registerCleaners } from "./tileExtras";
import type { Json } from "@/integrations/supabase/types";
import { redactSecrets } from "@/lib/secrets/scan";

type Raw = Record<string, unknown>;

export const AGENT_STARTS = ["asked", "schedule", "event", "script", "background"] as const;
export type AgentStart = (typeof AGENT_STARTS)[number];
export interface StartEntry {
  on: AgentStart;
  detail?: string;
}

/** AG-09: what can end one run, in the order they are offered and read. */
export const RUN_ENDS = ["returns", "condition", "stopped", "limit", "paused", "ongoing"] as const;
export type RunEnd = (typeof RUN_ENDS)[number];
export interface AgentFinish {
  /** Never empty, each once, in the order of `RUN_ENDS`. */
  ends: RunEnd[];
  /** `condition`: which. */
  condition?: string;
  /** `ongoing`: what it keeps doing. */
  goal?: string;
  /** `limit`: each limit, one of a kind. */
  limits?: RunLimit[];
}

/** AG-09: when a schedule, or an agent that runs all the time, ends. */
export const SCHEDULE_ENDS = ["none", "date", "runs", "condition", "stopped"] as const;
export type ScheduleEndHow = (typeof SCHEDULE_ENDS)[number];
export interface ScheduleEnd {
  how: ScheduleEndHow;
  /** `date`: which. `condition`: what. */
  detail?: string;
  /** `runs`: after how many. */
  runs?: number;
}

export interface AgentBehaviour {
  starts: StartEntry[];
  finishes: AgentFinish | null;
  /** How many at the same time; null for one. */
  atOnce: number | null;
  /** AG-09: it goes with the start: absent when nobody said, or when nothing it starts on has an end. */
  scheduleEnds?: ScheduleEnd;
}

export const STARTS_LABEL: Record<AgentStart, string> = {
  asked: "When I asked",
  schedule: "On a schedule",
  event: "When something happened",
  script: "From a script or GitHub",
  background: "All the time, in the background",
};

export const RUN_END_LABEL: Record<RunEnd, string> = {
  returns: "It returns its output",
  condition: "A condition is met",
  stopped: "A person or caller stops it",
  limit: "A limit is reached",
  paused: "It pauses for input",
  ongoing: "It keeps running",
};
export const SCHEDULE_END_LABEL: Record<ScheduleEndHow, string> = {
  none: "It has no end",
  date: "On a date",
  runs: "After a number of runs",
  condition: "When a condition is met",
  stopped: "When a person stops it",
};
/** What "When a goal is reached" reads as now: a condition that never said which goal. */
const A_GOAL = "A goal was reached";

/** The longest line each start keeps. */
// Getters: graph.ts imports this module, so its constants are read when asked for, never while the two modules load.
export const START_DETAIL_MAX: Readonly<Record<AgentStart, number>> = {
  asked: 0,
  get schedule() {
    return WHEN_DETAIL_MAX;
  },
  get event() {
    return WHEN_DETAIL_MAX;
  },
  get script() {
    return SCRIPT_DETAIL_MAX;
  },
  get background() {
    return BACKGROUND_DETAIL_MAX;
  },
};
/** The longest condition, ongoing goal and end of a schedule. */
export const FINISH_DETAIL_MAX = {
  get condition() {
    return UNTIL_DETAIL_MAX;
  },
  get goal() {
    return ONGOING_DETAIL_MAX;
  },
  get schedule() {
    return UNTIL_DETAIL_MAX;
  },
};
/** The longest purpose: one line. */
export const PURPOSE_MAX = 120;

/** Starts that take a line of their own. */
export const startTakesDetail = (on: AgentStart): boolean => on !== "asked";
/** "How many at once?" is asked only when it starts on a schedule, an event or a script. */
export const asksAtOnce = (starts: readonly StartEntry[]): boolean => starts.some((entry) => entry.on === "schedule" || entry.on === "event" || entry.on === "script");

/** AG-09: "When does the schedule end?" is asked only of one that starts on a schedule or runs all the time. */
export const asksScheduleEnd = (starts: readonly StartEntry[]): boolean => starts.some((entry) => entry.on === "schedule" || entry.on === "background");
/** AG-09: it starts on its own, so what it keeps between runs matters. */
export const startsOnItsOwn = (starts: readonly StartEntry[]): boolean => starts.some((entry) => entry.on !== "asked");

const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const line = (value: unknown, max: number): string | undefined => {
  const said = typeof value === "string" ? value.trim().replace(/\s*\n\s*/g, " ") : "";
  return said ? said.slice(0, max) : undefined;
};
const whole = (value: unknown, min: number, max: number): number | null => (typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null);

/** The stored list of starts, each known once, in the order of `AGENT_STARTS`. */
export function startsOf(value: unknown): StartEntry[] {
  if (!Array.isArray(value)) return [];
  const out: StartEntry[] = [];
  for (const on of AGENT_STARTS) {
    const entry = value.find((candidate) => isRecord(candidate) && candidate.on === on) as Raw | undefined;
    if (!entry) continue;
    const detail = startTakesDetail(on) ? line(entry.detail, START_DETAIL_MAX[on]) : undefined;
    out.push({ on, ...(detail ? { detail } : null) });
  }
  return out;
}

/** A finish with its ends in order and only what those ends take; null when nothing ends it. A limit given is an end of its own. */
function finishOf({ ends, condition, goal, limits }: { ends: readonly unknown[]; condition?: unknown; goal?: unknown; limits?: unknown }): AgentFinish | null {
  const held = runLimitsOf(limits);
  const said = RUN_ENDS.filter((end) => ends.includes(end) || (end === "limit" && held.length > 0));
  if (said.length === 0) return null;
  const until = said.includes("condition") ? line(condition, FINISH_DETAIL_MAX.condition) : undefined;
  const keeps = said.includes("ongoing") ? line(goal, FINISH_DETAIL_MAX.goal) : undefined;
  return { ends: said, ...(until ? { condition: until } : null), ...(keeps ? { goal: keeps } : null), ...(held.length > 0 ? { limits: held } : null) };
}

/** The stored finish, or null: the shape it has now, or the one it had before AG-09. */
export function finishesOf(value: unknown): AgentFinish | null {
  if (!isRecord(value)) return null;
  if (Array.isArray(value.ends)) return finishOf({ ends: value.ends, condition: value.condition, goal: value.goal, limits: value.limits });
  const limits = [{ n: value.at_most, of: "times" }];
  switch (value.how) {
    case "once":
      return { ends: ["returns"] };
    case "condition":
      return finishOf({ ends: ["condition"], condition: value.detail, limits });
    case "goal":
      return finishOf({ ends: ["condition"], condition: A_GOAL, limits });
    case "ongoing":
      return finishOf({ ends: ["ongoing"], goal: value.detail });
    default:
      return null;
  }
}

/** The stored end of a schedule, or null. */
export function scheduleEndOf(value: unknown): ScheduleEnd | null {
  if (!isRecord(value) || !SCHEDULE_ENDS.includes(value.how as ScheduleEndHow)) return null;
  const how = value.how as ScheduleEndHow;
  const detail = how === "date" || how === "condition" ? line(value.detail, FINISH_DETAIL_MAX.schedule) : undefined;
  const runs = how === "runs" ? whole(value.runs, 1, Number.MAX_SAFE_INTEGER) : null;
  return { how, ...(detail ? { detail } : null), ...(runs !== null ? { runs } : null) };
}

/** How many ran at once, when more than one: any whole number (AG-08 took the cap of 20 off). */
export const atOnceOf = (value: unknown): number | null => whole(value, 2, Number.MAX_SAFE_INTEGER);
/** AG-08: how many were allowed to run at once (`at_once_limit`), kept apart from how many did; "run" is "Chosen during the run". */
export const atOnceLimitOf = (value: unknown): number | "run" | null => (value === "run" ? "run" : whole(value, 1, Number.MAX_SAFE_INTEGER));

/** The one-line purpose: "Writes the weekly menu from stock"; null when there is none. */
export const purposeOf = (payload: unknown): string | null => (isRecord(payload) ? (line(payload.purpose, PURPOSE_MAX) ?? null) : null);

/** Whether an agent holds any of the new keys. */
export const hasBehaviourKeys = (payload: unknown): boolean => isRecord(payload) && (payload.starts !== undefined || payload.finishes !== undefined || payload.at_once !== undefined);

/**
 * The old `runs` as the new answers. once → asked and returns its output; schedule, event, script → that start and returns its
 * output; until → asked and a condition; goal → asked and a goal; parallel → asked, returns its output and its count; background →
 * all the time and keeps running; ongoing → asked and keeps running. AG-09: no `runs` is "When I asked", and nobody said what ends it.
 */
export function behaviourFromRuns(runs: Runs | null | undefined): AgentBehaviour {
  const asked: StartEntry[] = [{ on: "asked" }];
  const once: AgentFinish = { ends: ["returns"] };
  const detail = runs?.detail?.trim() || undefined;
  switch (runs?.how) {
    case "schedule":
    case "event":
    case "script":
      return { starts: [{ on: runs.how, ...(detail ? { detail } : null) }], finishes: once, atOnce: null };
    case "until": {
      const { condition, atMost } = untilParts(detail);
      return { starts: asked, finishes: finishesOf({ how: "condition", detail: condition, at_most: atMost }), atOnce: null };
    }
    case "goal":
      return { starts: asked, finishes: finishesOf({ how: "goal" }), atOnce: null };
    case "parallel":
      return { starts: asked, finishes: once, atOnce: typeof runs.count === "number" ? runs.count : null };
    case "background":
      return { starts: [{ on: "background", ...(detail ? { detail } : null) }], finishes: { ends: ["ongoing"] }, atOnce: null };
    case "ongoing":
      return { starts: asked, finishes: finishesOf({ how: "ongoing", detail }), atOnce: null };
    case "once":
      return { starts: asked, finishes: once, atOnce: null };
    default:
      return { starts: asked, finishes: null, atOnce: null };
  }
}

/**
 * SW-07a P1: which of the three answers an agent makes its own. An agent inside a team follows each answer it has not changed, so
 * each is stored under its own key, as a session's approvals are (`approval_mode`): a stored key is its own answer, a missing key
 * follows the team. `at_once` has two more stored values, as no key already says "follow": 1 is its own "One", and 0
 * (`AT_ONCE_FOLLOWS`) follows the team while both other keys are its own. An agent SW-07 saved after Change holds `starts` and
 * `finishes` with no `at_once` (one at a time was no key): it made all three its own, and still reads so. An agent with only the
 * old `runs` made all three its own; one with nothing follows all three.
 */
export interface BehaviourOwned {
  starts: boolean;
  finishes: boolean;
  atOnce: boolean;
}
export const AT_ONCE_FOLLOWS = 0;
export const AT_ONCE_ONE = 1;
export const ALL_OWNED: BehaviourOwned = { starts: true, finishes: true, atOnce: true };
export const NONE_OWNED: BehaviourOwned = { starts: false, finishes: false, atOnce: false };

export function ownedOf(payload: unknown): BehaviourOwned {
  const raw = isRecord(payload) ? payload : {};
  if (!hasBehaviourKeys(raw)) return raw.runs !== undefined ? ALL_OWNED : NONE_OWNED;
  const starts = raw.starts !== undefined && raw.starts !== null;
  const finishes = raw.finishes !== undefined && raw.finishes !== null;
  const atOnce = raw.at_once === undefined || raw.at_once === null ? starts && finishes : raw.at_once !== AT_ONCE_FOLLOWS;
  return { starts, finishes, atOnce };
}

/**
 * An agent's (or a team's) behaviour from its payload: the new keys when any is stored, else the old `runs` mapped. SW-07a P1: with
 * its team's payload, an agent inside a team reads each answer it has not made its own from the team.
 */
export function agentBehaviourOf(payload: unknown, team?: unknown): AgentBehaviour {
  const raw = isRecord(payload) ? payload : {};
  if (!hasBehaviourKeys(raw)) return team !== undefined && raw.runs === undefined ? agentBehaviourOf(team) : behaviourFromRuns(parseRuns(raw.runs));
  const starts = startsOf(raw.starts);
  const ends = asksScheduleEnd(starts) ? scheduleEndOf(raw.schedule_ends) : null;
  const own: AgentBehaviour = { starts, finishes: finishesOf(raw.finishes), atOnce: atOnceOf(raw.at_once), ...(ends ? { scheduleEnds: ends } : null) };
  if (team === undefined) return own;
  return mergeBehaviour(own, agentBehaviourOf(team), ownedOf(raw));
}

/** SW-07a P1: each answer from `own` where it is owned, else from the team's. AG-09: a schedule's end follows its start. */
export const mergeBehaviour = (own: AgentBehaviour, team: AgentBehaviour, owned: BehaviourOwned): AgentBehaviour => {
  const { starts, scheduleEnds } = owned.starts ? own : team;
  return { starts, finishes: owned.finishes ? own.finishes : team.finishes, atOnce: owned.atOnce ? own.atOnce : team.atOnce, ...(scheduleEnds ? { scheduleEnds } : null) };
};

/**
 * The nearest old `Runs` of a behaviour, for the readers that switch on `runs.how`: all the time, then keeps going, then several at
 * once, then a condition, a goal, then the first of a schedule, an event or a script. Null for "When I asked", once. The Channel
 * tiles of the stored `runs` are kept when the way it starts still takes them.
 */
/**
 * SW-07 P4: the `runs` an old reader reads from a payload. A payload with the new keys gives its nearest `runs`
 * (`runsFromBehaviour`, keeping the stored channels); any other gives `payload.runs` as stored. Null when it says nothing.
 */
export function runsOfPayload(payload: unknown): Raw | null {
  if (!isRecord(payload)) return null;
  if (hasBehaviourKeys(payload)) return (runsFromBehaviour(agentBehaviourOf(payload), parseRuns(payload.runs)) as unknown as Raw | null) ?? null;
  return isRecord(payload.runs) ? payload.runs : null;
}

export function runsFromBehaviour(behaviour: AgentBehaviour, stored?: Runs | null): Runs | null {
  const { starts, finishes, atOnce } = behaviour;
  const startOf = (on: StartEntry["on"]) => starts.find((entry) => entry.on === on);
  const withDetail = (how: Runs["how"], detail?: string): Runs => {
    const runs: Runs = { how, ...(detail ? { detail } : null) };
    if (runsTakeChannels(how) && stored?.channels?.length) runs.channels = stored.channels;
    return runs;
  };
  const background = startOf("background");
  if (background) return withDetail("background", background.detail);
  if (finishes?.ends.includes("ongoing")) return withDetail("ongoing", finishes.goal);
  if (atOnce !== null) return { how: "parallel", count: atOnce };
  if (finishes?.ends.includes("condition")) {
    if (finishes.condition === A_GOAL) return { how: "goal" };
    return withDetail("until", untilDetail(finishes.condition ?? "", finishes.limits?.find((limit) => limit.of === "times")?.n ?? null) || undefined);
  }
  for (const on of ["schedule", "event", "script"] as const) {
    const entry = startOf(on);
    if (entry) return withDetail(on, entry.detail);
  }
  return null;
}

/** "On a schedule · Weekdays 07:30". */
/** SW-07 P4: each new key's label, for the export and the Δ lines. */
export const BEHAVIOUR_COPY = {
  purpose: "What it is for",
  starts: "When it starts",
  finishes: "What ends each run",
  scheduleEnds: "When the schedule ends",
  /** AG-08: how many ran at once and how many could, each its own count. */
  ranAtOnce: countLabel("ran"),
  atOnceLimit: countLabel("limit"),
  startedThisTime: (said: string) => `Started this time: ${said}`,
  finishedThisTime: (said: string) => `Ended this time: ${said}`,
} as const;

export const startLabel = (entry: StartEntry): string => [STARTS_LABEL[entry.on], entry.detail].filter(Boolean).join(" · ");

/** "A person" inside a line: "a person". A name in capitals keeps them. */
const inLine = (said: string): string => (/^[A-Z]([a-z]| )/.test(said) ? said.charAt(0).toLowerCase() + said.slice(1) : said);
const upper = (said: string): string => said.charAt(0).toUpperCase() + said.slice(1);

/** "Until the tests pass, at most 3 times"; "At most 20 minutes"; "It returns its output or a person or caller stops it". */
export function finishLabel(finish: AgentFinish): string {
  const limits = (finish.limits ?? []).map(limitLabel);
  const said = finish.ends.flatMap((end): string[] => {
    if (end === "limit" && limits.length > 0) return [];
    if (end === "condition" && finish.condition) return [upper(untilClause(finish.condition === A_GOAL ? inLine(A_GOAL) : finish.condition))];
    if (end === "ongoing" && finish.goal) return [`${RUN_END_LABEL.ongoing} · ${finish.goal}`];
    return [RUN_END_LABEL[end]];
  });
  const ends = said.map((one, at) => (at === 0 ? one : inLine(one))).join(" or ");
  return [ends, ...limits].filter(Boolean).map((one, at) => (at === 0 ? one : inLine(one))).join(", ");
}

/** What ends a run, only where it says more than the normal case: returning its output, or running on for one that runs all the time. */
export function finishBeyondNormal(behaviour: Pick<AgentBehaviour, "starts" | "finishes"> | null | undefined): string | null {
  const finish = behaviour?.finishes;
  if (!finish) return null;
  const only = finish.ends.length === 1 ? finish.ends[0] : null;
  if (only === "returns" || (only === "ongoing" && !finish.goal && behaviour.starts.some((entry) => entry.on === "background"))) return null;
  return finishLabel(finish);
}

/** "On 31 December 2026"; "After 10 runs"; "When the sale closes". */
export function scheduleEndLabel(end: ScheduleEnd): string {
  if (end.how === "date" && end.detail) return `On ${end.detail.replace(/^on\s+/i, "")}`;
  if (end.how === "runs" && end.runs) return `After ${end.runs.toLocaleString("en-GB")} ${end.runs === 1 ? "run" : "runs"}`;
  if (end.how === "condition" && end.detail) return `When ${end.detail.replace(/^when\s+/i, "")}`;
  return SCHEDULE_END_LABEL[end.how];
}

/** LP-01: "4 ran at once". */
export const atOnceLabel = (count: number): string => countSaid("ran", count) as string;

/**
 * The line a tile, a window and the export say for a behaviour. "When I asked", returning its output, one at a time is the normal
 * case and says nothing: an empty string. Starts read in order ("On a schedule · Mondays or when something happened · a new
 * order"); "It keeps running" is left out after "All the time, in the background", which already says it.
 */
export function behaviourLabel(behaviour: AgentBehaviour): string {
  const { starts, atOnce } = behaviour;
  const onlyAsked = starts.length === 0 || (starts.length === 1 && starts[0].on === "asked");
  const said = onlyAsked ? "" : starts.map((entry, at) => (at === 0 ? startLabel(entry) : startLabel(entry).charAt(0).toLowerCase() + startLabel(entry).slice(1))).join(" or ");
  return [said, finishBeyondNormal(behaviour), atOnce !== null ? atOnceLabel(atOnce) : ""].filter(Boolean).join(" · ");
}

/**
 * The answers as a stored patch, for `setExtras`. An empty list of starts and no finish take the keys off. SW-07a P1: with
 * `owned`, for an agent inside a team, each answer it follows takes its key off and each it owns is always stored (an empty list
 * of starts is "When I asked", no finish is "It returns its output", one at a time is 1); `at_once` is 0 when it follows the team's count while both
 * other answers are its own (see `ownedOf`).
 */
export function behaviourPatch(behaviour: AgentBehaviour, owned?: BehaviourOwned): { starts: Json | null; schedule_ends: Json | null; finishes: Json | null; at_once: number | null } {
  const ends = (behaviour.scheduleEnds as unknown as Json) ?? null;
  if (owned) {
    return {
      starts: owned.starts ? ((behaviour.starts.length > 0 ? behaviour.starts : [{ on: "asked" }]) as unknown as Json) : null,
      schedule_ends: owned.starts ? ends : null,
      finishes: owned.finishes ? ((behaviour.finishes ?? { ends: ["returns"] }) as unknown as Json) : null,
      at_once: owned.atOnce ? (behaviour.atOnce ?? AT_ONCE_ONE) : owned.starts && owned.finishes ? AT_ONCE_FOLLOWS : null,
    };
  }
  return {
    starts: behaviour.starts.length > 0 ? (behaviour.starts as unknown as Json) : null,
    schedule_ends: ends,
    finishes: behaviour.finishes ? (behaviour.finishes as unknown as Json) : null,
    at_once: behaviour.atOnce,
  };
}

/** Whether two behaviours say the same, read as stored (so the order of keys and spaces at the ends do not count). */
export const sameBehaviour = (a: AgentBehaviour, b: AgentBehaviour): boolean => {
  const said = (x: AgentBehaviour) => JSON.stringify([startsOf(x.starts), scheduleEndOf(x.scheduleEnds), finishesOf(x.finishes), atOnceOf(x.atOnce)]);
  return said(a) === said(b);
};

/**
 * AG-09: the keys that say how an agent behaves, each only where its answer changed: a stored answer keeps the shape it was written
 * in until it is answered again. An agent with none of the new keys writes them all, since one of them stands in place of its `runs`.
 */
export function behaviourChanges(payload: unknown, next: AgentBehaviour): Partial<ReturnType<typeof behaviourPatch>> {
  const patch = behaviourPatch(next);
  if (!hasBehaviourKeys(payload)) return patch;
  const was = behaviourPatch(agentBehaviourOf(payload));
  return Object.fromEntries(Object.entries(patch).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(was[key as keyof typeof was])));
}

/**
 * AG-02: a run recorded of an agent that is there, beside what the agent says of itself: a run is not its setup. An answer the
 * agent did not have is filled in, one the run does not give or gives the same is left, and one that differs is for the builder
 * to say: the agent changed, or just this run. `behaviour` is the agent's own, with what was filled in.
 */
export type RunAnswer = "starts" | "finishes" | "scheduleEnds";
export function runBeside(agent: AgentBehaviour, run: AgentBehaviour): { behaviour: AgentBehaviour; filled: RunAnswer[]; differs: RunAnswer[] } {
  const filled: RunAnswer[] = [];
  const differs: RunAnswer[] = [];
  const kept: AgentBehaviour = { starts: startsOf(agent.starts), finishes: finishesOf(agent.finishes), atOnce: run.atOnce };
  const said: AgentBehaviour = { starts: startsOf(run.starts), finishes: finishesOf(run.finishes), atOnce: run.atOnce };
  if (said.starts.length > 0) {
    if (kept.starts.length === 0) filled.push("starts");
    else if (JSON.stringify(said.starts) !== JSON.stringify(kept.starts)) differs.push("starts");
  }
  if (said.finishes) {
    if (!kept.finishes) filled.push("finishes");
    else if (JSON.stringify(said.finishes) !== JSON.stringify(kept.finishes)) differs.push("finishes");
  }
  // When its schedule ends is the agent's own answer: a run can only fill it in, where both start the same way.
  const end = scheduleEndOf(agent.scheduleEnds);
  const theirs = scheduleEndOf(run.scheduleEnds);
  if (!end && theirs && !differs.includes("starts")) filled.push("scheduleEnds");
  const ends = end ?? (filled.includes("scheduleEnds") ? theirs : null);
  if (ends) kept.scheduleEnds = ends;
  return { behaviour: { ...kept, ...(filled.includes("starts") ? { starts: said.starts } : null), ...(filled.includes("finishes") ? { finishes: said.finishes } : null) }, filled, differs };
}

/** What one run did differently, in words for its step's note: "Started this time: On a schedule · Fridays". */
export const thisTimeLine = (run: AgentBehaviour, differs: readonly RunAnswer[]): string =>
  [
    differs.includes("starts") ? BEHAVIOUR_COPY.startedThisTime(run.starts.map(startLabel).join(", ")) : null,
    differs.includes("finishes") && run.finishes ? BEHAVIOUR_COPY.finishedThisTime(finishLabel(run.finishes)) : null,
  ].filter(Boolean).join("\n");

const cleaners = {
  starts: (value: unknown): Json | null => {
    const list = startsOf(value);
    return list.length > 0 ? (list as unknown as Json) : null;
  },
  finishes: (value: unknown): Json | null => {
    const kept = finishesOf(value);
    if (!kept) return null;
    return { ...kept, ...(kept.condition ? { condition: redactSecrets(kept.condition) } : null), ...(kept.goal ? { goal: redactSecrets(kept.goal) } : null) } as unknown as Json;
  },
  schedule_ends: (value: unknown): Json | null => {
    const kept = scheduleEndOf(value);
    return kept ? ({ ...kept, ...(kept.detail ? { detail: redactSecrets(kept.detail) } : null) } as unknown as Json) : null;
  },
  // SW-07a P1: 0 and 1 are kept, for an agent inside a team (`ownedOf`).
  at_once: (value: unknown): Json | null => (value === AT_ONCE_FOLLOWS || value === AT_ONCE_ONE ? value : atOnceOf(value)),
  at_once_limit: (value: unknown): Json | null => atOnceLimitOf(value),
  purpose: (value: unknown): Json | null => line(value, PURPOSE_MAX) ?? null,
};

registerCleaners("agent_config", cleaners);
registerCleaners("team", cleaners);
