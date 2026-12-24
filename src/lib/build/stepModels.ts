/* RT-06: the models on one step and what each did there, and what a subagent records.

   MODELS. A prompt can store `payload.models: [{ model, role }]`, as an agent does. The first is `main` and always equals the
   prompt's own model (`settings.model`, else `model`), so every reader of `model` keeps working. A prompt that reads its session's
   model stores its other models alone: the main one stays the session's.

   SUBAGENTS. An agent node nested in a step with `payload.subagent: true`: its own conversation, started by the step. It records
   what it returned and how many messages it held. A teammate is a session of its own, never a subagent (AG-01).

   The stored shapes and their cleaners only. Pure: no I/O. */

import type { Json } from "@/integrations/supabase/types";
import { DEFAULT_ROLES } from "@/lib/tools/modelRules";

import type { AgentModel } from "./graph";
import { registerCleaners, settingsOf } from "./tileExtras";

export const MAIN_ROLE = "main";
export const SUBAGENT_ROLE = "subagent";

/** What a stored role reads as. A role that is not here is read as it was saved. */
export const MODEL_ROLE_COPY: Readonly<Record<string, string>> = {
  main: "Primary",
  plans: "Plans",
  acts: "Acts",
  reviews: "Reviews",
  subagent: "Subagent",
  generator: "Generator",
  encoder: "Encoder",
  adapter: "Adapter",
  upscaler: "Upscaler",
  other: "Other",
};

/** The roles a step's later models can take, "other" last. */
export const STEP_ROLES: readonly string[] = [...DEFAULT_ROLES.filter((role) => role !== MAIN_ROLE && role !== "other"), SUBAGENT_ROLE, "generator", "encoder", "adapter", "upscaler", "other"];

/** The most models one prompt stores. */
export const STEP_MODELS_MAX = 8;
const NAME_MAX = 80;
const ROLE_LENGTH_MAX = 40;

export const stepRoleLabel = (role: string): string => MODEL_ROLE_COPY[role] ?? role;

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Stored rows, read defensively: a row with no model is skipped, and only the first can be `main`. */
function rowsOf(raw: unknown): AgentModel[] {
  if (!Array.isArray(raw)) return [];
  const rows = raw.flatMap((entry) => {
    const model = isRecord(entry) ? said(entry.model, NAME_MAX) : "";
    return model ? [{ model, role: said((entry as Raw).role, ROLE_LENGTH_MAX) || "other" }] : [];
  });
  return rows.map((row, at) => (at > 0 && row.role === MAIN_ROLE ? { ...row, role: "other" } : row)).slice(0, STEP_MODELS_MAX);
}

/** A prompt's models: its own model as `main`, when it names one, then the others. Empty when it stores no others. */
export function promptModelsOf(payload: Raw): AgentModel[] {
  const others = rowsOf(payload.models).filter((row) => row.role !== MAIN_ROLE);
  if (others.length === 0) return [];
  const own = settingsOf(payload.settings)?.model || said(payload.model, NAME_MAX);
  return own ? [{ model: own, role: MAIN_ROLE }, ...others] : others;
}

/**
 * A prompt's payload with its `models` and its own model in step. `main`: a main model just written with the list, which becomes the
 * prompt's own. Without it the prompt's own model is the main one. The same payload when it stores no models.
 */
export function withMainModel<T extends object>(payload: T, main?: string | null): T {
  const next = { ...payload } as Raw;
  if (!("models" in next)) return payload;
  if (main) {
    next.model = main;
    const settings = settingsOf(next.settings);
    if (settings?.model && settings.model !== main) next.settings = { model: main, effort: settings.effort, instructions: settings.instructions };
  }
  const models = promptModelsOf(next);
  if (models.length > 0) next.models = models;
  else delete next.models;
  return next as T;
}

/** The main model a list names, or null. */
export const mainOf = (rows: unknown): string | null => rowsOf(rows).find((row) => row.role === MAIN_ROLE)?.model ?? null;

registerCleaners("prompt", {
  models: (value) => {
    const rows = rowsOf(value);
    return rows.some((row) => row.role !== MAIN_ROLE) ? (rows as unknown as Json) : null;
  },
});

/* ── subagents ── */

export const RETURNED_MAX = 300;
export const SUBAGENT_MESSAGES_MAX = 1_000_000;

export interface SubagentFacts {
  /** What it returned, in a line. */
  returned?: string;
  /** The messages in its own conversation. */
  messages?: number;
  /** LP-01: the tokens its own conversation recorded. Its parent's are never in it, nor it in theirs. */
  tokens?: number;
  /** AG-01: what it was asked, in a line. */
  sent?: string;
  /** AG-01: the session of this build it had as its own, by key: a teammate's. */
  teammate?: string;
  /** AG-01: a remote agent whose own steps can't be seen. */
  notShared?: true;
}

/** AG-01: how a subagent says its insides can't be seen (`payload.internals`). */
export const INTERNALS_NOT_SHARED = "not_shared";
/** Said on its tile and beside its box. A state of the record, not a failure. */
export const INTERNALS_COPY = { notShared: "Internals not shared" } as const;

const wholeUpTo = (value: unknown, max: number): number | null => (typeof value === "number" && Number.isInteger(value) && value > 0 && value <= max ? value : null);
const messagesOf = (value: unknown): number | null => wholeUpTo(value, SUBAGENT_MESSAGES_MAX);
const tokensOf = (value: unknown): number | null => wholeUpTo(value, Number.MAX_SAFE_INTEGER);

/** Whether a node is a subagent: an agent node inside something, marked as one. */
export const isSubagentNode = (node: { type: string; parent_id?: string | null; payload?: unknown }): boolean =>
  node.type === "agent_config" && Boolean(node.parent_id) && isRecord(node.payload) && node.payload.subagent === true;

export function subagentFactsOf(payload: Raw): SubagentFacts {
  const returned = said(payload.returned, RETURNED_MAX);
  const messages = messagesOf(payload.messages);
  const tokens = tokensOf(payload.tokens);
  const sent = said(payload.sent, RETURNED_MAX);
  const teammate = said(payload.teammate_session, SESSION_KEY_MAX);
  return {
    ...(returned ? { returned } : null),
    ...(messages ? { messages } : null),
    ...(tokens ? { tokens } : null),
    ...(sent ? { sent } : null),
    ...(teammate ? { teammate } : null),
    ...(payload.internals === INTERNALS_NOT_SHARED ? { notShared: true as const } : null),
  };
}

const SESSION_KEY_MAX = 200;

/** AG-01: what a subagent's window changed, under the keys its node stores. A key left out of `facts` is left as it is. */
export function subagentPatch(facts: Partial<Record<"returned" | "sent" | "teammate", string | null>> & { messages?: number | null; notShared?: boolean }): Record<string, unknown> {
  return {
    ...("returned" in facts ? { returned: facts.returned } : null),
    ...("messages" in facts ? { messages: facts.messages } : null),
    ...("sent" in facts ? { sent: facts.sent } : null),
    ...("teammate" in facts ? { teammate_session: facts.teammate } : null),
    ...("notShared" in facts ? { internals: facts.notShared ? INTERNALS_NOT_SHARED : null } : null),
  };
}

registerCleaners("agent_config", {
  returned: (value) => said(value, RETURNED_MAX) || null,
  messages: (value) => messagesOf(value),
  tokens: (value) => tokensOf(value),
  sent: (value) => said(value, RETURNED_MAX) || null,
  teammate_session: (value) => said(value, SESSION_KEY_MAX) || null,
  internals: (value) => (value === INTERNALS_NOT_SHARED ? INTERNALS_NOT_SHARED : null),
});

/** What a step holds, in the order it is numbered: its parts as they are, then its subagents. */
export function nestOrder<T extends { type: string; parent_id?: string | null; payload?: unknown }>(children: readonly T[]): T[] {
  return [...children.filter((child) => !isSubagentNode(child)), ...children.filter(isSubagentNode)];
}

/** The part of a step these read. */
export interface ModelStep {
  model: string | null;
  kind: string;
  subagent?: SubagentFacts;
  children: readonly ModelStep[];
  sentWith?: readonly ModelStep[];
}

/** Every subagent a step started, and every one those started. */
export function subagentsIn<T extends ModelStep>(step: T): T[] {
  return ([...step.children, ...(step.sentWith ?? [])] as T[]).flatMap((inner) => [...(inner.subagent ? [inner] : []), ...subagentsIn(inner)]);
}

/** A step's models with each subagent's model after them, role `subagent`, once per model. */
export function withSubagentModels(own: readonly AgentModel[], main: string | null, subagents: readonly ModelStep[]): AgentModel[] {
  const out = [...own];
  for (const { model } of subagents) {
    if (model && !out.some((row) => row.role === SUBAGENT_ROLE && row.model.toLowerCase() === model.toLowerCase())) out.push({ model, role: SUBAGENT_ROLE });
  }
  return out.length > 0 && main && out[0].role !== MAIN_ROLE ? [{ model: main, role: MAIN_ROLE }, ...out] : out;
}

/** LP-01 Part 3: what a step with subagents says of them among its facts. */
export const SUBAGENT_FACT_COPY = {
  planner: "Planner model",
  subagent: "Subagent model",
  tokens: "Tokens",
  /** "84,000 across 3 subagents"; "57,000 across 2 of 3 subagents" when some recorded none. */
  across: (tokens: number, recorded: number, of: number) => `${tokens.toLocaleString("en-GB")} across ${recorded === of ? "" : `${recorded.toLocaleString("en-GB")} of `}${of.toLocaleString("en-GB")} ${of === 1 ? "subagent" : "subagents"}`,
} as const;

/**
 * The models the step's own subagents ran on, once each, and the tokens those that recorded any used, with how many that is. Null when
 * it started none. The tokens are the subagents' alone: the step's own are never added to them, and what a subagent started is
 * that subagent's to say, so nothing is counted twice.
 */
export function subagentFactsIn(step: ModelStep): { models: string[]; tokens: string | null } | null {
  const own = [...step.children, ...(step.sentWith ?? [])].filter((inner) => inner.subagent);
  if (own.length === 0) return null;
  const recorded = own.flatMap((inner) => inner.subagent?.tokens ?? []);
  return {
    models: [...new Set(own.flatMap((inner) => inner.model ?? []))],
    tokens: recorded.length > 0 ? SUBAGENT_FACT_COPY.across(recorded.reduce((sum, one) => sum + one, 0), recorded.length, own.length) : null,
  };
}
