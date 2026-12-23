/* AG-04: where each answer about an agent or a team came from, and the answers that are no value. PURE, but for registering the
   cleaners the extras writer uses.

   `payload.answer_from`: `{ harness: { from: "session", session: 8 }, model: { from: "file" } }`, one entry for each answer stored.
   It says who gave the answer. A model or a permission read from a file or a session's settings is what was configured, never what
   a run was seen to use, so no word here says a run used it.
   `payload.answer_state`: `{ instructions: "not_shared" }`. Every state but Partial stands in place of the value: none is stored.

   Neither key is an agent's setup, so changing only these makes no version. */

import type { Json } from "@/integrations/supabase/types";

import { registerCleaners } from "@/lib/build/tileExtras";
import { STATES_COPY, type AnswerState } from "@/lib/classify/states";

export const ANSWER_FROMS = ["file", "session", "you", "built_in"] as const;
export type AnswerFrom = { from: "file" | "you" | "built_in" } | { from: "session"; session: number };

/** The states a builder can choose for a question. Skip leaves it Not recorded, which is stored as nothing. */
export const CHOSEN_STATES = ["not_shared", "unknown", "not_applicable", "dynamic", "partial"] as const;
export type ChosenState = (typeof CHOSEN_STATES)[number];

export const ANSWER_COPY = {
  from: { file: "From the file", you: "You said", built_in: "Built in" },
  session: (n: number) => `Session ${n}`,
  state: {
    not_shared: STATES_COPY.not_shared,
    unknown: STATES_COPY.unknown,
    not_applicable: STATES_COPY.not_applicable,
    dynamic: "Chosen during the run",
    partial: "Some of it",
  } satisfies Record<ChosenState, string>,
  notRecorded: STATES_COPY.not_recorded satisfies (typeof STATES_COPY)[AnswerState],
  /** The link that shows the states after Not shared. */
  others: "Another answer",
  /** The states' name for a screen reader: "Instructions: other answers". */
  group: (label: string) => `${label}: other answers`,
  notEnough: "Example of use. Not enough to recreate the agent.",
} as const;

/** The answers of the Agent progression, and of the Team progression, that carry where they came from. */
export const AGENT_ANSWERS = ["name", "purpose", "instructions", "harness", "model", "tools", "approvals", "starts", "schedule_ends", "finishes", "at_once", "memory", "helpers", "limits", "output", "sample"] as const;
export const TEAM_ANSWERS = ["name", "purpose", "instructions", "pattern", "workspace", "starts", "schedule_ends", "finishes", "on_finish"] as const;
export type AgentAnswer = (typeof AGENT_ANSWERS)[number];
export type TeamAnswer = (typeof TEAM_ANSWERS)[number];

/** The questions that can take a state. An agent's harness and model are one question. */
export const AGENT_STATED = ["name", "instructions", "where", "tools", "approvals", "starts", "schedule_ends", "finishes", "at_once", "memory", "helpers", "limits", "output", "sample"] as const;
export const TEAM_STATED = ["name", "instructions", "pattern", "workspace", "starts", "schedule_ends", "finishes", "on_finish"] as const;
export type AgentStated = (typeof AGENT_STATED)[number];
export type TeamStated = (typeof TEAM_STATED)[number];

export type AnswerFroms = Partial<Record<string, AnswerFrom>>;
export type AnswerStates = Partial<Record<string, ChosenState>>;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isState = (value: unknown): value is ChosenState => (CHOSEN_STATES as readonly unknown[]).includes(value);

const fromOf = (raw: unknown): AnswerFrom | null => {
  if (!isRecord(raw)) return null;
  if (raw.from === "session") return typeof raw.session === "number" && Number.isInteger(raw.session) && raw.session > 0 ? { from: "session", session: raw.session } : null;
  return raw.from === "file" || raw.from === "you" || raw.from === "built_in" ? { from: raw.from } : null;
};
const fromsIn = (raw: unknown, keys: readonly string[]): AnswerFroms => (isRecord(raw) ? Object.fromEntries(keys.flatMap((key) => (fromOf(raw[key]) ? [[key, fromOf(raw[key]) as AnswerFrom]] : []))) : {});
const statesIn = (raw: unknown, keys: readonly string[]): AnswerStates => (isRecord(raw) ? Object.fromEntries(keys.flatMap((key) => (isState(raw[key]) ? [[key, raw[key] as ChosenState]] : []))) : {});

const EVERY = [...new Set<string>([...AGENT_ANSWERS, ...TEAM_ANSWERS])];
const EVERY_STATED = [...new Set<string>([...AGENT_STATED, ...TEAM_STATED])];
export const answerFromsOf = (payload: unknown): AnswerFroms => fromsIn(isRecord(payload) ? payload.answer_from : null, EVERY);
export const answerStatesOf = (payload: unknown): AnswerStates => statesIn(isRecord(payload) ? payload.answer_state : null, EVERY_STATED);

/** "From the file", "Session 8", "You said", "Built in". */
export const fromLabel = (from: AnswerFrom): string => (from.from === "session" ? ANSWER_COPY.session(from.session) : ANSWER_COPY.from[from.from]);

/** Whether a state stands in place of the value: all but Partial. */
export const hidesValue = (state: ChosenState | undefined | null): boolean => Boolean(state) && state !== "partial";

/** An answer with its state: the state's words in place of it, or after it for Partial. */
export const statedAnswer = (answer: string | null, state: ChosenState | undefined | null): string | null =>
  !state ? answer : state === "partial" ? [answer, ANSWER_COPY.state.partial].filter(Boolean).join(" · ") : ANSWER_COPY.state[state];

/** The payload keys each question's answer is stored under, taken off an earlier version too once the answer is Not shared. */
const STORED_UNDER: Record<AgentStated, readonly string[]> = {
  name: ["purpose"],
  instructions: ["system_prompt"],
  where: ["harness", "built_in_code", "model", "models", "modelRun", "model_routing", "compatible_models", "framework", "route"],
  tools: ["tools", "built_in_tools", "tool_permissions"],
  approvals: ["approval_mode", "own_mode", "reviewer_model"],
  starts: ["starts", "runs"],
  schedule_ends: ["schedule_ends"],
  finishes: ["finishes"],
  at_once: ["at_once", "at_once_limit"],
  memory: ["memory", "memory_tidy"],
  helpers: ["helpers"],
  limits: ["limits"],
  output: ["output", "output_rules", "output_shape"],
  sample: ["sample"],
};
/** What an agent's file can say: one of these Not shared, and the file's text goes, since it says it too. */
const IN_FILE: readonly AgentStated[] = ["name", "instructions", "where", "tools", "approvals"];
export const fileSaysHidden = (states: AnswerStates): boolean => IN_FILE.some((key) => states[key] === "not_shared");

/** A payload, or an earlier version's setup, without what is Not shared: a version kept is public with a posted build. */
export function withoutNotShared(setup: Record<string, unknown>, states: AnswerStates): Record<string, unknown> {
  const hidden = AGENT_STATED.filter((key) => states[key] === "not_shared");
  if (hidden.length === 0) return setup;
  const out = { ...setup };
  for (const key of hidden) for (const stored of STORED_UNDER[key]) delete out[stored];
  if (fileSaysHidden(states) && isRecord(out.agent_file)) {
    const { text: _text, ...rest } = out.agent_file;
    out.agent_file = rest;
  }
  return out;
}

const orNull = (value: object): Json | null => (Object.keys(value).length > 0 ? (value as unknown as Json) : null);
registerCleaners("agent_config", { answer_from: (value) => orNull(fromsIn(value, AGENT_ANSWERS)), answer_state: (value) => orNull(statesIn(value, AGENT_STATED)) });
registerCleaners("team", { answer_from: (value) => orNull(fromsIn(value, TEAM_ANSWERS)), answer_state: (value) => orNull(statesIn(value, TEAM_STATED)) });
