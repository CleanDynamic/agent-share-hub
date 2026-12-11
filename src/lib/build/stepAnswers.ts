/* SW-08: the keys the Team, Manual step and Check progressions add, each with its labels, its one reader and its cleaner.

   PURE. Each key is stored in the node's payload beside the keys it already had, and read defensively: a payload without it
   reads as nothing said.

   - `on_finish` (team): what happens when the team finishes: the lead merges the work, each agent's work is kept as it is, or
     the builder chooses, with one optional line.
   - `who` (manual step): the builder, or someone else with a name or a role.
   - `outcome` (manual step): as planned, or needed changes with one optional line on what changed.
   - `tests` (check): what it tested: another piece's node id, or `session:<key>` for a session (a session is not a node). */

import type { Json } from "@/integrations/supabase/types";

import { registerCleaners } from "./tileExtras";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const fail = (message: string): never => {
  throw new Error(message);
};

/** The one optional line each answer can carry. */
export const ANSWER_LINE_MAX = 140;
/** A name or a role. */
export const WHO_NAME_MAX = 60;

export const STEP_ANSWERS_COPY = {
  onFinish: "When it finishes",
  who: "Who did it",
  outcome: "What came of it",
  tests: "Tests",
  /** The place line's words: "Tests Step 2". */
  testsLine: (label: string) => `Tests ${label}`,
  session: (n: number) => `Session ${n}`,
  /** The export's line for a check that tested a session. */
  aSession: "A session of this build",
  /** The export's label for `made_by`: the session step that made a piece. */
  builtIn: "Built in",
} as const;

/* ── on_finish ── */

export const ON_FINISHES = ["lead_merges", "kept", "builder"] as const;
export type OnFinishHow = (typeof ON_FINISHES)[number];
export interface OnFinish {
  how: OnFinishHow;
  detail?: string;
}
export const ON_FINISH_LABEL: Record<OnFinishHow, string> = {
  lead_merges: "The lead merges the work",
  kept: "Each agent's work is kept as it is",
  builder: "The builder chooses",
};

export function onFinishOf(payload: unknown): OnFinish | null {
  const raw = isRecord(payload) ? payload.on_finish : null;
  if (!isRecord(raw) || !ON_FINISHES.includes(raw.how as OnFinishHow)) return null;
  const detail = str(raw.detail);
  return { how: raw.how as OnFinishHow, ...(detail ? { detail } : null) };
}

/* ── who ── */

export const WHO_BY = ["builder", "other"] as const;
export type WhoBy = (typeof WHO_BY)[number];
export interface Who {
  by: WhoBy;
  name?: string;
}
export const WHO_LABEL: Record<WhoBy, string> = { builder: "The builder", other: "Someone else" };

export function whoOf(payload: unknown): Who | null {
  const raw = isRecord(payload) ? payload.who : null;
  if (!isRecord(raw) || !WHO_BY.includes(raw.by as WhoBy)) return null;
  const name = raw.by === "other" ? str(raw.name) : "";
  return { by: raw.by as WhoBy, ...(name ? { name } : null) };
}

/* ── outcome ── */

export const OUTCOMES = ["as_planned", "changed"] as const;
export type OutcomeHow = (typeof OUTCOMES)[number];
export interface Outcome {
  how: OutcomeHow;
  detail?: string;
}
export const OUTCOME_LABEL: Record<OutcomeHow, string> = { as_planned: "As planned", changed: "Needed changes" };

export function outcomeOf(payload: unknown): Outcome | null {
  const raw = isRecord(payload) ? payload.outcome : null;
  if (!isRecord(raw) || !OUTCOMES.includes(raw.how as OutcomeHow)) return null;
  const detail = raw.how === "changed" ? str(raw.detail) : "";
  return { how: raw.how as OutcomeHow, ...(detail ? { detail } : null) };
}

/** One line for an answer and its optional line: "Needed changes · the logo was too small". */
export const withDetail = (label: string, detail?: string | null): string => [label, detail?.trim() || null].filter(Boolean).join(" · ");

export const onFinishLabel = (value: OnFinish): string => withDetail(ON_FINISH_LABEL[value.how], value.detail);
export const whoLabel = (value: Who): string => (value.by === "other" && value.name ? value.name : WHO_LABEL[value.by]);
export const outcomeLabel = (value: Outcome): string => withDetail(OUTCOME_LABEL[value.how], value.detail);

/* ── tests ── */

/** The prefix of a session's stored value: a session is a key, not a node. */
export const SESSION_TESTED = "session:";
const SESSION = SESSION_TESTED;
/** What a check tested, as stored: a piece, or a session. */
export type Tested = { node: string } | { session: string };

export function testsOf(payload: unknown): Tested | null {
  const raw = str(isRecord(payload) ? payload.tests : null);
  if (!raw) return null;
  if (raw.startsWith(SESSION)) return raw.length > SESSION.length ? { session: raw.slice(SESSION.length) } : null;
  return { node: raw };
}

/** The stored value of a piece or a session. */
export const testsValue = (tested: Tested): string => ("node" in tested ? tested.node : `${SESSION}${tested.session}`);

/**
 * "Step 2", "Ticket router · Built in Session 2" or "Session 2": what a check tested, named as the site names it. `pieceName`
 * is `pieceLabel` (placement.ts) for a piece, bound to the build; `sessionNumber` gives a session's number. Null when it names
 * nothing the build still holds.
 */
export function testsLabel(tested: Tested | null, pieceName: (nodeId: string) => string | null, sessionNumber: (key: string) => number | null): string | null {
  if (!tested) return null;
  if ("node" in tested) return pieceName(tested.node);
  const n = sessionNumber(tested.session);
  return n === null ? null : STEP_ANSWERS_COPY.session(n);
}

/* ── the cleaners (the existing extras writer) ── */

const lineOf = (value: unknown, label: string, max = ANSWER_LINE_MAX): string => {
  const said = str(value);
  if (said.length > max) fail(`${label}: ${max} characters max`);
  return said;
};

registerCleaners("team", {
  on_finish: (value) => {
    if (value === null || value === undefined) return null;
    if (!isRecord(value) || !ON_FINISHES.includes(value.how as OnFinishHow)) return fail("That is not what happens when a team finishes.");
    lineOf(value.detail, STEP_ANSWERS_COPY.onFinish);
    return onFinishOf({ on_finish: value }) as unknown as Json;
  },
});

registerCleaners("manual_step", {
  who: (value) => {
    if (value === null || value === undefined) return null;
    if (!isRecord(value) || !WHO_BY.includes(value.by as WhoBy)) return fail("That is not who did a step.");
    lineOf(value.name, STEP_ANSWERS_COPY.who, WHO_NAME_MAX);
    return whoOf({ who: value }) as unknown as Json;
  },
  outcome: (value) => {
    if (value === null || value === undefined) return null;
    if (!isRecord(value) || !OUTCOMES.includes(value.how as OutcomeHow)) return fail("That is not what came of a step.");
    lineOf(value.detail, STEP_ANSWERS_COPY.outcome);
    return outcomeOf({ outcome: value }) as unknown as Json;
  },
});

registerCleaners("eval_run", {
  tests: (value) => {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value !== "string" || !testsOf({ tests: value })) return fail("That is not a piece of this build.");
    return value.trim();
  },
});
