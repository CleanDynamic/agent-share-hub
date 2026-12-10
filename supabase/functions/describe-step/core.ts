// =============================================================================
// describe-step: the handler, pure (SW-09)
// =============================================================================
// A builder's own words about one step in, the progression's answers out:
//
//   { kind: "session" | "tool" | "agent" | "team" | "manual" | "check", text }
//     -> 200 { answers, unread }
//
// In this order, and nothing else:
//   1. The body is checked: a known kind, text of 1 to 2,000 characters.
//   2. redactSecrets runs on the text. The model never sees a key.
//   3. With no provider key: 503 with missingKeyMessage. Nothing is counted.
//   4. The builder's limit (20 an hour): 429 with a plain line.
//   5. One model call, asking for JSON with only this kind's keys.
//   6. The reply is parsed with extractJson, then every key is checked against
//      keys.ts: a key not on the list, or a value not among its options, is
//      dropped; text is cut to the field's own maximum.
//
// IT WRITES NOTHING. No table is read or written; the description and the
// answers live only in this request. `unread` names the required questions the
// description did not answer, by the dialog's question id.
//
// Everything Deno-only (the token, the store, the environment) is index.ts's,
// passed in as deps, so Vitest runs this with a fake model.
// =============================================================================

import { extractJson, ModelError } from "../_shared/model/index.ts";
import { redactSecrets } from "../_shared/redact/index.ts";
import { DESCRIBE_KINDS, DESCRIBE_TEXT_MAX, KIND_FIELDS, REQUIRED, type DescribeKind, type FieldSpec } from "./keys.ts";

export type Answer = string | number | string[];
export type Answers = Record<string, Answer>;

export interface DescribeResult {
  answers: Answers;
  unread: string[];
}

export interface DescribeDeps {
  /** The model's text for a system prompt and a user message; null when no key is set. */
  call: ((system: string, user: string) => Promise<string>) | null;
  /** The sentence for 503 when `call` is null. */
  missingKey: string;
  /** Count one call for this builder: true while within 20 an hour. */
  withinLimit: () => Promise<boolean>;
}

export interface Reply {
  status: number;
  body: DescribeResult | { error: string };
}

export const DESCRIBE_LIMIT = { limit: 20, windowSeconds: 3600 } as const;

export const DESCRIBE_STEP_COPY = {
  noKind: "kind: Must be one of session, tool, agent, team, manual or check",
  noText: "text: Describe the step in a few words",
  tooLong: `text: ${DESCRIBE_TEXT_MAX.toLocaleString("en-GB")} characters max`,
  limit: "You have described 20 steps this hour. Answer the questions, or try again later.",
  unreadable: "The description could not be read. Answer the questions instead.",
} as const;

// --- the prompt --------------------------------------------------------------

const KIND_WORDS: Record<DescribeKind, string> = {
  session: "a session: one conversation in one harness",
  tool: "a tool: an external app the model used",
  agent: "an agent",
  team: "a team of agents",
  manual: "a manual step: something a person did by hand",
  check: "a check: a test of the work",
};

const shapeOf = (spec: FieldSpec): string => {
  switch (spec.type) {
    case "enum":
      return `one of ${spec.options.map((o) => `"${o}"`).join(", ")}`;
    case "enums":
      return `a list of ${spec.options.map((o) => `"${o}"`).join(", ")}`;
    case "text":
      return `text, at most ${spec.max} characters`;
    case "lines":
      return `a list of at most ${spec.max} lines, each at most ${spec.each} characters`;
    case "count":
      return `a whole number from ${spec.min} to ${spec.max}`;
  }
};

export function systemPrompt(kind: DescribeKind): string {
  const fields = Object.entries(KIND_FIELDS[kind]).map(([key, spec]) => `${key}: ${shapeOf(spec)}. ${spec.means}.`);
  return [
    `A builder describes ${KIND_WORDS[kind]} in their own words. Fill in what the description says, and nothing else.`,
    "",
    "Reply with one JSON object and nothing else. No preamble, no code fence.",
    "Use only these keys. Leave a key out when the description does not say it plainly.",
    "Never guess, never invent a value, and never use an option that is not listed.",
    "",
    ...fields,
  ].join("\n");
}

// --- checking the reply ------------------------------------------------------

const clip = (value: string, max: number): string => {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : flat.slice(0, max).trim();
};

const optionOf = (value: unknown, options: readonly string[]): string | null => {
  if (typeof value !== "string") return null;
  const said = value.trim().toLowerCase();
  return options.includes(said) ? said : null;
};

/** One value checked against its field: the stored form, or null to drop it. */
function cleanValue(spec: FieldSpec, value: unknown): Answer | null {
  switch (spec.type) {
    case "enum":
      return optionOf(value, spec.options);
    case "enums": {
      const list = Array.isArray(value) ? value : [value];
      const kept = [...new Set(list.map((item) => optionOf(item, spec.options)).filter((item): item is string => item !== null))];
      return kept.length > 0 ? kept : null;
    }
    case "text": {
      if (typeof value !== "string") return null;
      const said = clip(value, spec.max);
      return said ? said : null;
    }
    case "lines": {
      const list = Array.isArray(value) ? value : typeof value === "string" ? value.split("\n") : [];
      const kept = list.filter((item): item is string => typeof item === "string").map((item) => clip(item, spec.each)).filter(Boolean).slice(0, spec.max);
      return kept.length > 0 ? kept : null;
    }
    case "count": {
      const n = typeof value === "number" ? value : typeof value === "string" && /^\s*\d+\s*$/.test(value) ? Number(value) : NaN;
      return Number.isInteger(n) && n >= spec.min && n <= spec.max ? n : null;
    }
  }
}

/** The model's object, kept to this kind's keys and options. Anything else is dropped, never returned. */
export function cleanAnswers(kind: DescribeKind, parsed: unknown): Answers {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const fields = KIND_FIELDS[kind];
  const out: Answers = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!Object.prototype.hasOwnProperty.call(fields, key)) continue;
    const kept = cleanValue(fields[key], value);
    if (kept !== null) out[key] = kept;
  }
  // A detail that belongs to one option only goes when that option is not the answer.
  if (kind === "tool" && out.connection !== "mcp") delete out.runs_at;
  if (kind === "manual") {
    if (out.who !== "other") delete out.who_name;
    if (out.where !== "app") delete out.app;
    if (out.where !== "site") delete out.url;
    if (out.outcome !== "changed") delete out.outcome_detail;
  }
  if (kind === "check" && typeof out.passed === "number" && typeof out.total === "number" && out.passed > out.total) {
    delete out.passed;
    delete out.total;
  }
  return out;
}

/** The required questions the answers leave open, in the dialog's order. */
export function unreadOf(kind: DescribeKind, answers: Answers): string[] {
  return Object.entries(REQUIRED[kind]).flatMap(([question, keys]) => (keys.length > 0 && keys.every((key) => answers[key] !== undefined) ? [] : [question]));
}

// --- the handler -------------------------------------------------------------

const isKind = (value: unknown): value is DescribeKind => typeof value === "string" && (DESCRIBE_KINDS as readonly string[]).includes(value);

export async function describeStep(body: unknown, deps: DescribeDeps): Promise<Reply> {
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (!isKind(raw.kind)) return { status: 400, body: { error: DESCRIBE_STEP_COPY.noKind } };
  if (typeof raw.text !== "string" || !raw.text.trim()) return { status: 400, body: { error: DESCRIBE_STEP_COPY.noText } };
  if (raw.text.length > DESCRIBE_TEXT_MAX) return { status: 400, body: { error: DESCRIBE_STEP_COPY.tooLong } };
  const kind = raw.kind;

  // Before anything else is done with it: no key reaches the model.
  const text = redactSecrets(raw.text).text;

  if (!deps.call) return { status: 503, body: { error: deps.missingKey } };
  if (!(await deps.withinLimit())) return { status: 429, body: { error: DESCRIBE_STEP_COPY.limit } };

  let parsed: unknown;
  try {
    parsed = extractJson(await deps.call(systemPrompt(kind), text));
  } catch (error) {
    if (error instanceof ModelError) {
      const status = error.status === 429 || error.status === 504 ? error.status : 502;
      return { status, body: { error: DESCRIBE_STEP_COPY.unreadable } };
    }
    throw error;
  }
  const answers = cleanAnswers(kind, parsed);
  return { status: 200, body: { answers, unread: unreadOf(kind, answers) } };
}
