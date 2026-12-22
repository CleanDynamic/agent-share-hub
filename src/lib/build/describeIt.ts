// SW-09: Describe it, the optional first screen of a progression. PURE (the call to the function is `describeCall.ts`).
//
// A builder types what they did; `describe-step` asks a language model to fill the progression's answers from it. This module
// holds the flag (off unless the site is built with VITE_DESCRIBE_IT=on), the words, the keys each kind may be filled with (built
// from the client's own option lists, so they are the progression's), and the check every found answer passes before a window
// shows it. The function checks the same lists (`supabase/functions/describe-step/keys.ts`); `src/test/describeStep.test.ts`
// proves the two are equal. Nothing here is stored: a found answer becomes the builder's own answer when they press Save.

import { APPROVAL_MODES } from "./agentFields";
import { AGENT_FINISHES, AGENT_STARTS, PURPOSE_MAX } from "./agentBehaviour";
import { pairCheck } from "@/lib/tools/modelRules";

import { removeKeys } from "./decisionImport";
import { CHECK_FAIL_MAX, CHECK_RUNS_MAX, CHECK_TEXT_MAX, MANUAL_LINES_MAX, MANUAL_TEXT_MAX, MANUAL_TOOL_MAX, TITLE_MAX, TOOL_CONNECTIONS, TOOL_RUNS_AT, TOOL_SCOPES_MAX, WHERE_KINDS } from "./graph";
import { GOAL_CONDITION_MAX } from "./making";
import { ENVIRONMENTS, ISOLATIONS } from "./sessionAccess";
import { ANSWER_LINE_MAX, OUTCOMES, WHO_BY, WHO_NAME_MAX } from "./stepAnswers";
import { WORKSPACE_KINDS } from "./teamFields";
import { LINK_TEXT_MAX, OUTPUT_WAYS, TEAM_LAYOUTS } from "./teamLinks";
import { CHECK_METHODS, OUTPUT_MAX, SESSION_EFFORTS, TOOL_PLAN_MAX } from "./tileExtras";
import { TOOL_ACCESSES, TOOL_ACCOUNTS } from "./toolAccess";

export const DESCRIBE_KINDS = ["session", "tool", "agent", "team", "manual", "check"] as const;
export type DescribeKind = (typeof DESCRIBE_KINDS)[number];

/** The longest description sent. */
export const DESCRIBE_TEXT_MAX = 2_000;
/** A harness, app or model as named. */
export const NAMED_MAX = 80;
/** A website address. */
export const URL_MAX = 300;

/** Whether Describe it is on: only when the site is built with VITE_DESCRIBE_IT=on. Off everywhere else. */
export function describeItOn(env: Record<string, unknown> = import.meta.env): boolean {
  return env.VITE_DESCRIBE_IT === "on";
}

export const DESCRIBE_IT_COPY = {
  /** The eyebrow: "Session 2 · Describe it". */
  eyebrow: (where: string) => `${where} · Describe it`,
  title: "Describe it in your own words",
  /** The text box's name, for a screen reader. */
  box: "Your description",
  privacy: "What you type is sent to a language model to fill in the answers, and saved as this step's note. Leave out keys and passwords.",
  instead: "Answer the questions instead",
  fill: "Fill in from this",
  /** The screen after: what was found, then what is still to answer. */
  foundTitle: "Found in your description",
  foundLive: "Found in your description, every answer with Edit",
  stillToAnswer: "Still to answer",
  nothingFound: "Nothing in it answered a question. Say more, or answer the questions instead.",
  /** Under the text box when the call failed. */
  notSetUp: "Describe it is not set up yet. Answer the questions instead.",
  failed: "The answers could not be filled in. Answer the questions instead.",
  tooLong: (max: number) => `${max.toLocaleString("en-GB")} characters max`,
} as const;

export type FieldSpec =
  | { type: "enum"; question: string; options: readonly string[] }
  | { type: "enums"; question: string; options: readonly string[] }
  | { type: "text"; question: string; max: number }
  | { type: "lines"; question: string; max: number; each: number }
  | { type: "count"; question: string; min: number; max: number };

/** AG-08: the most lines a description of a team is read into. */
export const HAPPENS_MAX = 12;

/** The keys each kind may be filled with, and the question each answers, from the client's own lists and maxima. */
export const DESCRIBE_FIELDS: Record<DescribeKind, Record<string, FieldSpec>> = {
  session: {
    harness: { type: "text", question: "harness", max: NAMED_MAX },
    model: { type: "text", question: "model", max: NAMED_MAX },
    effort: { type: "enum", question: "model", options: SESSION_EFFORTS },
    environment: { type: "enum", question: "where", options: ENVIRONMENTS },
    isolation: { type: "enum", question: "where", options: ISOLATIONS },
    approval_mode: { type: "enum", question: "approvals", options: APPROVAL_MODES },
    goal: { type: "text", question: "goal", max: GOAL_CONDITION_MAX },
  },
  tool: {
    service: { type: "text", question: "app", max: NAMED_MAX },
    connection: { type: "enum", question: "connection", options: TOOL_CONNECTIONS },
    runs_at: { type: "enum", question: "connection", options: TOOL_RUNS_AT },
    scopes: { type: "text", question: "did", max: TOOL_SCOPES_MAX },
    permissions: { type: "enum", question: "did", options: TOOL_ACCESSES },
    account: { type: "enum", question: "account", options: TOOL_ACCOUNTS },
    plan: { type: "text", question: "needs", max: TOOL_PLAN_MAX },
  },
  agent: {
    name: { type: "text", question: "name", max: TITLE_MAX },
    purpose: { type: "text", question: "name", max: PURPOSE_MAX },
    starts: { type: "enums", question: "starts", options: AGENT_STARTS },
    finishes: { type: "enum", question: "finishes", options: AGENT_FINISHES },
    harness: { type: "text", question: "uses", max: NAMED_MAX },
    model: { type: "text", question: "uses", max: NAMED_MAX },
    approval: { type: "enum", question: "approvals", options: APPROVAL_MODES },
    output: { type: "text", question: "produced", max: OUTPUT_MAX },
  },
  team: {
    name: { type: "text", question: "agents", max: TITLE_MAX },
    pattern: { type: "enum", question: "together", options: TEAM_LAYOUTS },
    /** AG-08: how they worked together, one line per thing that happens; each is read into a sentence. */
    happens: { type: "lines", question: "together", max: HAPPENS_MAX, each: LINK_TEXT_MAX },
    workspace: { type: "enum", question: "where", options: WORKSPACE_KINDS },
    starts: { type: "enums", question: "when", options: AGENT_STARTS },
    finishes: { type: "enum", question: "when", options: AGENT_FINISHES },
    output: { type: "enum", question: "finish", options: OUTPUT_WAYS },
  },
  manual: {
    who: { type: "enum", question: "who", options: WHO_BY },
    who_name: { type: "text", question: "who", max: WHO_NAME_MAX },
    where: { type: "enum", question: "where", options: WHERE_KINDS },
    app: { type: "text", question: "where", max: MANUAL_TOOL_MAX },
    url: { type: "text", question: "where", max: URL_MAX },
    lines: { type: "lines", question: "what", max: MANUAL_LINES_MAX, each: MANUAL_TEXT_MAX },
    outcome: { type: "enum", question: "came", options: OUTCOMES },
    outcome_detail: { type: "text", question: "came", max: ANSWER_LINE_MAX },
  },
  check: {
    tested: { type: "text", question: "tests", max: CHECK_TEXT_MAX },
    passing: { type: "text", question: "tests", max: CHECK_TEXT_MAX },
    method: { type: "enum", question: "how", options: CHECK_METHODS },
    passed: { type: "count", question: "happened", min: 0, max: CHECK_RUNS_MAX },
    total: { type: "count", question: "happened", min: 1, max: CHECK_RUNS_MAX },
    on_fail: { type: "text", question: "happened", max: CHECK_FAIL_MAX },
    model_tested: { type: "text", question: "model", max: NAMED_MAX },
  },
};

export type FoundValue = string | number | string[];
export type Found = Record<string, FoundValue>;

const clip = (value: string, max: number): string => {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : flat.slice(0, max).trim();
};
const optionOf = (value: unknown, options: readonly string[]): string | null => (typeof value === "string" && options.includes(value) ? value : null);

function checkValue(spec: FieldSpec, value: unknown): FoundValue | null {
  switch (spec.type) {
    case "enum":
      return optionOf(value, spec.options);
    case "enums": {
      if (!Array.isArray(value)) return null;
      const kept = [...new Set(value.map((item) => optionOf(item, spec.options)).filter((item): item is string => item !== null))];
      return kept.length > 0 ? kept : null;
    }
    case "text": {
      if (typeof value !== "string") return null;
      const said = clip(value, spec.max);
      return said || null;
    }
    case "lines": {
      if (!Array.isArray(value)) return null;
      const kept = value.filter((item): item is string => typeof item === "string").map((item) => clip(item, spec.each)).filter(Boolean).slice(0, spec.max);
      return kept.length > 0 ? kept : null;
    }
    case "count":
      return typeof value === "number" && Number.isInteger(value) && value >= spec.min && value <= spec.max ? value : null;
  }
}

/**
 * What the function said, checked again here before any window shows it: only this kind's keys, an option only from its list,
 * text within its maximum. A key or value that fails is dropped, never shown.
 */
export function checkFound(kind: DescribeKind, raw: unknown): Found {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const fields = DESCRIBE_FIELDS[kind];
  const out: Found = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Object.prototype.hasOwnProperty.call(fields, key)) continue;
    const kept = checkValue(fields[key], value);
    if (kept !== null) out[key] = kept;
  }
  return out;
}

/** A found text answer, or null. */
export const foundText = (found: Found, key: string): string | null => (typeof found[key] === "string" ? (found[key] as string) : null);
/** A found option, or null when it is not one of `options`. */
export const foundOption = <T extends string>(found: Found, key: string, options: readonly T[]): T | null => {
  const value = found[key];
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : null;
};
/** A found list of options, or an empty list. */
export const foundOptions = <T extends string>(found: Found, key: string, options: readonly T[]): T[] => {
  const value = found[key];
  return Array.isArray(value) ? value.filter((item): item is T => (options as readonly string[]).includes(item)) : [];
};
/** A found list of lines, or an empty list. */
export const foundLines = (found: Found, key: string): string[] => (Array.isArray(found[key]) ? (found[key] as string[]) : []);
/** A found count, or null. */
export const foundCount = (found: Found, key: string): number | null => (typeof found[key] === "number" ? (found[key] as number) : null);

/**
 * A found model, kept only when the harness offers it. Which models a harness has is the client's registry (`pairCheck`), which
 * the function cannot read, so a model the harness does not offer, does not run or does not show is dropped here.
 */
export function describedModel(harness: string | null | undefined, model: string | null): string | null {
  if (!model) return null;
  const check = pairCheck(harness, model);
  return check === "not-offered" || check === "tool-runs-no-model" || check === "tool-hides-model" ? null : model;
}

/** The description as it is sent and saved: keys taken out (`removeKeys`), cut to the longest. `removed` says to show KEY_REMOVED_LINE. */
export function preparedDescription(text: string): { text: string; removed: boolean } {
  const { text: kept, removed } = removeKeys(text.slice(0, DESCRIBE_TEXT_MAX));
  return { text: kept.trim(), removed };
}

/** The answer of a call to `describe-step`: the found answers, or the one line to show under the text box. */
// Not a discriminated union: the app's tsconfig is not strict, and a union on `ok` does not narrow without it.
export interface DescribeOutcome {
  ok: boolean;
  /** When `ok`: the answers found, checked. */
  found?: Found;
  /** When not `ok`: the line for under the text box. */
  line?: string;
}

/** What a window calls: the kind and the prepared text in, the outcome out. `describeCall.ts` is the real one; a dev page passes a fake. */
export type DescribeCall = (kind: DescribeKind, text: string) => Promise<DescribeOutcome>;
