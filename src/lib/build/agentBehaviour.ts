/* SW-07 Part 2: when an agent starts, when it finishes, and how many run at once. PURE.

   `payload.runs` (`Runs`, one `RunsHow`) asked two questions in one: how an agent starts and when it finishes. The Agent
   progression asks them apart, in three new keys beside the old one on the agent's (or team's) payload:

     starts    a list, any number of `{ on, detail? }`: when I asked, on a schedule (the schedule line), when something happened
               (the event line), from a script or GitHub (the command), all the time in the background (what it listens for).
     finishes  one `{ how, detail?, at_most? }`: once, when a condition is met (the condition), when a goal is reached, or it keeps
               going (the ongoing goal). At most is a number of rounds, for the condition and the goal.
     at_once   how many ran at the same time, 2 to 20; absent for one.

   `payload.runs` stays readable and is never rewritten. Every reader goes through `agentBehaviourOf`: the new keys when any is
   stored, else `behaviourFromRuns` maps the old one. `runsFromBehaviour` gives the nearest `Runs` of an answer, so the readers
   that still switch on `runs.how` agree with the new keys. */

import { AT_MOST_MAX, AT_MOST_MIN, BACKGROUND_DETAIL_MAX, ONGOING_DETAIL_MAX, SCRIPT_DETAIL_MAX, UNTIL_DETAIL_MAX, WHEN_DETAIL_MAX, parseRuns, runsTakeChannels, untilClause, untilDetail, untilParts, type Runs } from "./graph";
import { registerCleaners } from "./tileExtras";
import type { Json } from "@/integrations/supabase/types";

type Raw = Record<string, unknown>;

export const AGENT_STARTS = ["asked", "schedule", "event", "script", "background"] as const;
export type AgentStart = (typeof AGENT_STARTS)[number];
export interface StartEntry {
  on: AgentStart;
  detail?: string;
}

export const AGENT_FINISHES = ["once", "condition", "goal", "ongoing"] as const;
export type AgentFinishHow = (typeof AGENT_FINISHES)[number];
export interface AgentFinish {
  how: AgentFinishHow;
  detail?: string;
  /** At most this many times; for the condition and the goal. */
  at_most?: number;
}

export interface AgentBehaviour {
  starts: StartEntry[];
  finishes: AgentFinish | null;
  /** How many at the same time; null for one. */
  atOnce: number | null;
}

export const STARTS_LABEL: Record<AgentStart, string> = {
  asked: "When I asked",
  schedule: "On a schedule",
  event: "When something happened",
  script: "From a script or GitHub",
  background: "All the time, in the background",
};

export const FINISHES_LABEL: Record<AgentFinishHow, string> = {
  once: "Once",
  condition: "When a condition is met",
  goal: "When a goal is reached",
  ongoing: "It keeps going",
};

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
/** The longest condition or ongoing goal. */
export const FINISH_DETAIL_MAX: Readonly<Record<AgentFinishHow, number>> = {
  once: 0,
  get condition() {
    return UNTIL_DETAIL_MAX;
  },
  goal: 0,
  get ongoing() {
    return ONGOING_DETAIL_MAX;
  },
};
/** The longest purpose: one line. */
export const PURPOSE_MAX = 120;

/** Starts that take a line of their own. */
export const startTakesDetail = (on: AgentStart): boolean => on !== "asked";
/** Finishes that take At most. */
export const finishTakesAtMost = (how: AgentFinishHow | null | undefined): boolean => how === "condition" || how === "goal";
/** "How many at once?" is asked only when it starts on a schedule, an event or a script. */
export const asksAtOnce = (starts: readonly StartEntry[]): boolean => starts.some((entry) => entry.on === "schedule" || entry.on === "event" || entry.on === "script");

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

/** The stored finish, or null. */
export function finishesOf(value: unknown): AgentFinish | null {
  if (!isRecord(value) || !AGENT_FINISHES.includes(value.how as AgentFinishHow)) return null;
  const how = value.how as AgentFinishHow;
  const detail = FINISH_DETAIL_MAX[how] > 0 ? line(value.detail, FINISH_DETAIL_MAX[how]) : undefined;
  const atMost = finishTakesAtMost(how) ? whole(value.at_most, AT_MOST_MIN, AT_MOST_MAX) : null;
  return { how, ...(detail ? { detail } : null), ...(atMost !== null ? { at_most: atMost } : null) };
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
 * The old `runs` as the new answers. once → asked and once; schedule, event, script → that start and once; until → asked and a
 * condition; goal → asked and a goal; parallel → asked, once and its count; background → all the time and keeps going; ongoing →
 * asked and keeps going. No `runs` is "When I asked", once.
 */
export function behaviourFromRuns(runs: Runs | null | undefined): AgentBehaviour {
  const asked: StartEntry[] = [{ on: "asked" }];
  const once: AgentFinish = { how: "once" };
  const detail = runs?.detail?.trim() || undefined;
  switch (runs?.how) {
    case "schedule":
    case "event":
    case "script":
      return { starts: [{ on: runs.how, ...(detail ? { detail } : null) }], finishes: once, atOnce: null };
    case "until": {
      const { condition, atMost } = untilParts(detail);
      return { starts: asked, finishes: { how: "condition", ...(condition ? { detail: condition } : null), ...(atMost !== null ? { at_most: atMost } : null) }, atOnce: null };
    }
    case "goal":
      return { starts: asked, finishes: { how: "goal" }, atOnce: null };
    case "parallel":
      return { starts: asked, finishes: once, atOnce: typeof runs.count === "number" ? runs.count : null };
    case "background":
      return { starts: [{ on: "background", ...(detail ? { detail } : null) }], finishes: { how: "ongoing" }, atOnce: null };
    case "ongoing":
      return { starts: asked, finishes: { how: "ongoing", ...(detail ? { detail } : null) }, atOnce: null };
    default:
      return { starts: asked, finishes: once, atOnce: null };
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
  const own: AgentBehaviour = { starts: startsOf(raw.starts), finishes: finishesOf(raw.finishes), atOnce: atOnceOf(raw.at_once) };
  if (team === undefined) return own;
  return mergeBehaviour(own, agentBehaviourOf(team), ownedOf(raw));
}

/** SW-07a P1: each answer from `own` where it is owned, else from the team's. */
export const mergeBehaviour = (own: AgentBehaviour, team: AgentBehaviour, owned: BehaviourOwned): AgentBehaviour => ({
  starts: owned.starts ? own.starts : team.starts,
  finishes: owned.finishes ? own.finishes : team.finishes,
  atOnce: owned.atOnce ? own.atOnce : team.atOnce,
});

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
  if (finishes?.how === "ongoing") return withDetail("ongoing", finishes.detail);
  if (atOnce !== null) return { how: "parallel", count: atOnce };
  if (finishes?.how === "condition") return withDetail("until", untilDetail(finishes.detail ?? "", finishes.at_most ?? null) || undefined);
  if (finishes?.how === "goal") return { how: "goal" };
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
  finishes: "When it finishes",
  atOnce: "How many at once",
  /** AG-08: the two counts it was split into. */
  ranAtOnce: "How many ran at once",
  atOnceLimit: "Limit at once",
  startedThisTime: (said: string) => `Started this time: ${said}`,
  finishedThisTime: (said: string) => `Finished this time: ${said}`,
} as const;

export const startLabel = (entry: StartEntry): string => [STARTS_LABEL[entry.on], entry.detail].filter(Boolean).join(" · ");

/** "Again until the tests pass · at most 3 times". */
export function finishLabel(finish: AgentFinish): string {
  const atMost = finish.at_most !== undefined ? ` · at most ${finish.at_most} ${finish.at_most === 1 ? "time" : "times"}` : "";
  switch (finish.how) {
    case "condition":
      return `${finish.detail ? `Again ${untilClause(finish.detail)}` : FINISHES_LABEL.condition}${atMost}`;
    case "goal":
      return `${FINISHES_LABEL.goal}${atMost}`;
    case "ongoing":
      return finish.detail ? `${FINISHES_LABEL.ongoing} · ${finish.detail}` : FINISHES_LABEL.ongoing;
    default:
      return FINISHES_LABEL.once;
  }
}

/** "Several at the same time · 4". */
export const atOnceLabel = (count: number): string => `Several at the same time · ${count}`;

/**
 * The line a tile, a window and the export say for a behaviour. "When I asked", once, one at a time is the normal case and says
 * nothing: an empty string. Starts read in order ("On a schedule · Mondays or when something happened · a new order"); "It keeps
 * going" is left out after "All the time, in the background", which already says it.
 */
export function behaviourLabel(behaviour: AgentBehaviour): string {
  const { starts, finishes, atOnce } = behaviour;
  const onlyAsked = starts.length === 0 || (starts.length === 1 && starts[0].on === "asked");
  const said = onlyAsked ? "" : starts.map((entry, at) => (at === 0 ? startLabel(entry) : startLabel(entry).charAt(0).toLowerCase() + startLabel(entry).slice(1))).join(" or ");
  const background = starts.some((entry) => entry.on === "background");
  const ends = !finishes || finishes.how === "once" || (finishes.how === "ongoing" && background && !finishes.detail) ? "" : finishLabel(finishes);
  return [said, ends, atOnce !== null ? atOnceLabel(atOnce) : ""].filter(Boolean).join(" · ");
}

/**
 * The three answers as a stored patch, for `setExtras`. An empty list of starts and no finish take the keys off. SW-07a P1: with
 * `owned`, for an agent inside a team, each answer it follows takes its key off and each it owns is always stored (an empty list
 * of starts is "When I asked", no finish is "Once", one at a time is 1); `at_once` is 0 when it follows the team's count while both
 * other answers are its own (see `ownedOf`).
 */
export function behaviourPatch(behaviour: AgentBehaviour, owned?: BehaviourOwned): { starts: Json | null; finishes: Json | null; at_once: number | null } {
  if (owned) {
    return {
      starts: owned.starts ? ((behaviour.starts.length > 0 ? behaviour.starts : [{ on: "asked" }]) as unknown as Json) : null,
      finishes: owned.finishes ? ((behaviour.finishes ?? { how: "once" }) as unknown as Json) : null,
      at_once: owned.atOnce ? (behaviour.atOnce ?? AT_ONCE_ONE) : owned.starts && owned.finishes ? AT_ONCE_FOLLOWS : null,
    };
  }
  return {
    starts: behaviour.starts.length > 0 ? (behaviour.starts as unknown as Json) : null,
    finishes: behaviour.finishes ? (behaviour.finishes as unknown as Json) : null,
    at_once: behaviour.atOnce,
  };
}

/** Whether two behaviours say the same, read as stored (so the order of keys and spaces at the ends do not count). */
export const sameBehaviour = (a: AgentBehaviour, b: AgentBehaviour): boolean => {
  const said = (x: AgentBehaviour) => JSON.stringify([startsOf(x.starts), finishesOf(x.finishes), atOnceOf(x.atOnce)]);
  return said(a) === said(b);
};

/**
 * AG-02: a run recorded of an agent that is there, beside what the agent says of itself: a run is not its setup. An answer the
 * agent did not have is filled in, one the run does not give or gives the same is left, and one that differs is for the builder
 * to say: the agent changed, or just this run. `behaviour` is the agent's own, with what was filled in.
 */
export type RunAnswer = "starts" | "finishes";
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
  finishes: (value: unknown): Json | null => (finishesOf(value) as unknown as Json) ?? null,
  // SW-07a P1: 0 and 1 are kept, for an agent inside a team (`ownedOf`).
  at_once: (value: unknown): Json | null => (value === AT_ONCE_FOLLOWS || value === AT_ONCE_ONE ? value : atOnceOf(value)),
  at_once_limit: (value: unknown): Json | null => atOnceLimitOf(value),
  purpose: (value: unknown): Json | null => line(value, PURPOSE_MAX) ?? null,
};

registerCleaners("agent_config", cleaners);
registerCleaners("team", cleaners);
