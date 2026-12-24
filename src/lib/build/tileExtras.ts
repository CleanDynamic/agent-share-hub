// CA-15: the optional keys a tile's modal, Details and the tile itself read, all inside the node's own `payload`.
//
// NOTHING HERE IS A MIGRATION. Every key is optional: a key that is absent means "not given", and no key that existed
// before is renamed or dropped. A reader is defensive (anything that is not the shape it expects reads as absent); a
// writer (`cleanExtras`) refuses what is out of range with a plain sentence, and a null value takes the key off.
//
// PURE: no I/O. `setExtras` in `graph.ts` writes what `cleanExtras` returns.

import type { Json } from "@/integrations/supabase/types";
import { customEntryOf, labelOf, type CustomEntry } from "./customEntry";

import { EVIDENCE_KINDS, EVIDENCE_TEXT_MAX, measurementOf, measurementRefusal, type EvidenceKind, type EvidenceMeasurement } from "./evidenceKinds";
import { ShownError } from "@/lib/auth/authMessages";

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** A trimmed string, or "" for anything else. */
export const clean = (value: unknown, max = Number.POSITIVE_INFINITY): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** A list of trimmed non-empty strings, each cut at `max`, at most `limit` of them. */
export const cleanList = (value: unknown, max: number, limit: number): string[] =>
  Array.isArray(value) ? value.flatMap((item) => (typeof item === "string" && item.trim() ? [item.trim().slice(0, max)] : [])).slice(0, limit) : [];

/** One value per line, blanks dropped. */
export const linesOf = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

/** A finite number, or null. */
export const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** How many columns a CSV or TSV's first line has, counting the delimiter that appears most (comma, tab, semicolon); null for an empty text or a single column. */
export function csvColumns(head: string): number | null {
  const first = head.split(/\r?\n/).find((line) => line.trim()) ?? "";
  if (!first) return null;
  const counts = [",", "\t", ";"].map((delimiter) => first.split(delimiter).length);
  const columns = Math.max(...counts);
  return columns > 1 ? columns : null;
}

/** An http or https address, https added when no scheme was typed; null when it is not one. */
export function cleanUrl(raw: unknown): string | null {
  const value = clean(raw);
  if (!value) return null;
  try {
    const parsed = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    return /^https?:$/.test(parsed.protocol) && parsed.hostname.includes(".") ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/* ── a prompt: model settings and variables (P2) ── */

/** The efforts the apps offer. "default" is stored for "not given", so every prompt saved before reads the same. */
export const EFFORTS = ["default", "low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORTS)[number];
export const EFFORT_LABEL: Record<Effort, string> = { default: "Not given", low: "Low", medium: "Medium", high: "High", xhigh: "Extra high", max: "Max" };

/** A session's effort keeps its own three choices and words: sessions are not part of the prompt's efforts. */
export const SESSION_EFFORTS = ["default", "low", "high"] as const satisfies readonly Effort[];
export type SessionEffort = (typeof SESSION_EFFORTS)[number];
export const SESSION_EFFORT_LABEL: Record<SessionEffort, string> = { default: "Default", low: "Low", high: "High" };

export const SETTINGS_INSTRUCTIONS_MAX = 2000;
export const SETTINGS_MODEL_MAX = 80;

/** What a prompt ran with. `payload.settings`; the older `payload.model` is left alone and read as the fallback. */
export interface PromptSettings {
  /** The model's name; a custom model (RT-03) is read by its name. */
  model: string;
  /** RT-03: the model is one the registry doesn't list, stored as a custom entry in `settings.model`. */
  modelEntry?: CustomEntry;
  effort: Effort;
  instructions: string;
}

/** The settings as saved; null when none of the three was given (an effort of "default" is "not given"). */
export function settingsOf(raw: unknown): PromptSettings | null {
  if (!isRecord(raw)) return null;
  const model = clean(labelOf(raw.model), SETTINGS_MODEL_MAX);
  // RT-03: the entry stored where the name goes; or handed in beside its name (`modelEntry`), kept only while the name is its own.
  const beside = customEntryOf(raw.modelEntry);
  const entry = customEntryOf(raw.model) ?? (beside && beside.name === model ? beside : null);
  const instructions = clean(raw.instructions, SETTINGS_INSTRUCTIONS_MAX);
  const effort = EFFORTS.includes(raw.effort as Effort) ? (raw.effort as Effort) : "default";
  return model || instructions || effort !== "default" ? { model, effort, instructions, ...(entry ? { modelEntry: entry } : null) } : null;
}

export const VARIABLE_DESCRIPTION_MAX = 140;
export const VARIABLES_MAX = 40;

/** A variable: any `{name}` written in the text, with an optional line about it. */
export interface PromptVariable {
  name: string;
  description: string;
}

/** `{name}`: letters, digits, spaces, dots, dashes and underscores, so a JSON example is not read as a variable. */
export const VARIABLE = /\{\s*([A-Za-z_][A-Za-z0-9_ .-]{0,59}?)\s*\}/g;

/** The variables a text names, once each, in the order they first appear. */
export function variableNamesIn(text: string): string[] {
  const seen: string[] = [];
  for (const match of text.matchAll(VARIABLE)) if (!seen.includes(match[1])) seen.push(match[1]);
  return seen;
}

/** The text cut into plain runs and `{variables}`, in order, so a tile can draw each variable as a chip; the braces are not in a variable's text. */
export function splitVariables(text: string): { text: string; variable: boolean }[] {
  const parts: { text: string; variable: boolean }[] = [];
  let from = 0;
  for (const match of text.matchAll(VARIABLE)) {
    const at = match.index ?? 0;
    if (at > from) parts.push({ text: text.slice(from, at), variable: false });
    parts.push({ text: match[1], variable: true });
    from = at + match[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), variable: false });
  return parts;
}

/** The variables as saved: only those with a description are kept. */
export function variablesOf(raw: unknown): PromptVariable[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const name = clean(entry.name, 60);
      return name ? [{ name, description: clean(entry.description, VARIABLE_DESCRIPTION_MAX) }] : [];
    })
    .slice(0, VARIABLES_MAX);
}

/** What the Variables row lists: each name found in the text, with its description when one was given. */
export function variablesFor(text: string, saved: readonly PromptVariable[]): PromptVariable[] {
  return variableNamesIn(text).map((name) => ({ name, description: saved.find((entry) => entry.name === name)?.description ?? "" }));
}

/** The text with the selected range wrapped in braces; null when the range holds nothing. */
export function markVariable(text: string, start: number, end: number): string | null {
  const from = Math.max(0, Math.min(start, end));
  const to = Math.min(text.length, Math.max(start, end));
  const picked = text.slice(from, to);
  if (!picked.trim()) return null;
  const lead = picked.length - picked.trimStart().length;
  const trail = picked.length - picked.trimEnd().length;
  return `${text.slice(0, from + lead)}{${picked.trim()}}${text.slice(to - trail)}`;
}

/* ── a prompt: its attachments and what the app added ── */

export const ATTACHMENT_NOTE_MAX = 140;
export const ATTACHMENTS_MAX = 20;
export const CONNECTORS_MAX = 8;
export const CONNECTOR_NAME_MAX = 40;
export const SENT_FROM_NAME_MAX = 40;
export const EARLIER_MAX = 10_000;

/** Where the attachments sat in the message: above the text (as chat apps put them) or after it. */
export type AttachmentsAt = "before" | "after";
export const attachmentsAtOf = (raw: unknown): AttachmentsAt => (raw === "after" ? "after" : "before");

/** An ISO day, "2026-11-27", that is a real date. */
export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
}

export const SENT_FROM = ["claude_app", "chatgpt_app", "gemini_app", "api", "harness", "other"] as const;
export type SentFrom = (typeof SENT_FROM)[number];
export const SENT_FROM_LABEL: Record<SentFrom, string> = { claude_app: "Claude app", chatgpt_app: "ChatGPT app", gemini_app: "Gemini app", api: "An API call", harness: "A harness", other: "Other" };

/** What the app added that the maker could not see: `payload.context`. Each key only when given. */
export interface PromptContext {
  from?: SentFrom;
  /** The harness's or the other app's name, for "harness" and "other". */
  fromName?: string;
  webSearch?: boolean;
  memory?: boolean;
  projectFiles?: boolean;
  /** Earlier messages in that chat. */
  earlier?: number;
  connectors?: string[];
}

/** The context as saved; null when nothing was given. */
export function contextOf(raw: unknown): PromptContext | null {
  if (!isRecord(raw)) return null;
  const from = SENT_FROM.includes(raw.from as SentFrom) ? (raw.from as SentFrom) : undefined;
  const fromName = from === "harness" || from === "other" ? clean(raw.from_name, SENT_FROM_NAME_MAX) : "";
  const earlier = finite(raw.earlier);
  const connectors = cleanList(raw.connectors, CONNECTOR_NAME_MAX, CONNECTORS_MAX);
  const out: PromptContext = {
    ...(from ? { from } : null),
    ...(fromName ? { fromName } : null),
    ...(raw.web_search === true ? { webSearch: true } : null),
    ...(raw.memory === true ? { memory: true } : null),
    ...(raw.project_files === true ? { projectFiles: true } : null),
    ...(earlier !== null && Number.isInteger(earlier) && earlier > 0 && earlier <= EARLIER_MAX ? { earlier } : null),
    ...(connectors.length > 0 ? { connectors: [...new Set(connectors)] } : null),
  };
  return Object.keys(out).length > 0 ? out : null;
}

/** The context to store, in the payload's own key names; null when nothing was given. Refuses what is out of range. */
export function cleanContextValue(value: unknown): Json | null {
  if (!isRecord(value)) return null;
  if (value.from !== undefined && value.from !== null && value.from !== "" && !SENT_FROM.includes(value.from as SentFrom)) throw new ShownError("Sent from: one of the apps listed, an API call, a harness or other");
  if (clean(value.from_name ?? value.fromName).length > SENT_FROM_NAME_MAX) throw new ShownError(`The name: ${SENT_FROM_NAME_MAX} characters max`);
  const earlierRaw = value.earlier;
  if (earlierRaw !== undefined && earlierRaw !== null && earlierRaw !== "" && (typeof earlierRaw !== "number" || !Number.isInteger(earlierRaw) || earlierRaw < 0 || earlierRaw > EARLIER_MAX)) throw new ShownError("Earlier messages: a whole number");
  const names = Array.isArray(value.connectors) ? value.connectors : [];
  if (cleanList(names, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY).length > CONNECTORS_MAX) throw new ShownError(`Connectors: ${CONNECTORS_MAX} max`);
  if (cleanList(names, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY).some((name) => name.length > CONNECTOR_NAME_MAX)) throw new ShownError(`Each connector: ${CONNECTOR_NAME_MAX} characters max`);
  const read = contextOf({ ...value, from_name: value.from_name ?? value.fromName, web_search: value.web_search ?? value.webSearch, project_files: value.project_files ?? value.projectFiles });
  if (!read) return null;
  return {
    ...(read.from ? { from: read.from } : null),
    ...(read.fromName ? { from_name: read.fromName } : null),
    ...(read.webSearch ? { web_search: true } : null),
    ...(read.memory ? { memory: true } : null),
    ...(read.projectFiles ? { project_files: true } : null),
    ...(read.earlier ? { earlier: read.earlier } : null),
    ...(read.connectors ? { connectors: read.connectors } : null),
  };
}

/* ── a tool (P4) ── */

export const TOOL_PERMISSIONS = ["read", "write", "delegated"] as const;
export type ToolPermission = (typeof TOOL_PERMISSIONS)[number];
export const TOOL_PERMISSION_LABEL: Record<ToolPermission, string> = { read: "Read only", write: "Read and write", delegated: "Acts as the builder" };

export const TOOL_PLAN_MAX = 80;
export const TOOL_SETUP_MAX = 12;
export const TOOL_SETUP_LINE_MAX = 200;
export const TOOL_ALTERNATIVES_MAX = 12;
export const TOOL_ALTERNATIVE_MAX = 40;

/** What a tool tile says beyond its connection and actions; each key only when given. */
export function toolExtrasOf(payload: Raw): { permissions?: ToolPermission; plan?: string; setup?: string[]; alternatives?: string[] } {
  const plan = clean(payload.plan, TOOL_PLAN_MAX);
  const setup = cleanList(payload.setup, TOOL_SETUP_LINE_MAX, TOOL_SETUP_MAX);
  const alternatives = cleanList(payload.alternatives, TOOL_ALTERNATIVE_MAX, TOOL_ALTERNATIVES_MAX);
  return {
    ...(TOOL_PERMISSIONS.includes(payload.permissions as ToolPermission) ? { permissions: payload.permissions as ToolPermission } : null),
    ...(plan ? { plan } : null),
    ...(setup.length > 0 ? { setup } : null),
    ...(alternatives.length > 0 ? { alternatives } : null),
  };
}

/* ── a check (P5) ── */

export const CHECK_METHODS = ["manual", "automated", "suite", "review", "comparison"] as const;
export type CheckMethod = (typeof CHECK_METHODS)[number];
export const CHECK_METHOD_LABEL: Record<CheckMethod, string> = { manual: "Manual", automated: "Automated", suite: "Test suite", review: "Peer review", comparison: "Comparison with an earlier version" };

export const CHECK_REVIEWERS = ["you", "user", "client", "model"] as const;
export type CheckReviewer = (typeof CHECK_REVIEWERS)[number];
export const CHECK_REVIEWER_LABEL: Record<CheckReviewer, string> = { you: "Builder", user: "User", client: "Client", model: "A model" };
/** AG-05: the model that reviewed the work, for a reviewer of `model`. */
export const CHECK_REVIEWER_MODEL_MAX = 80;
/** "Builder", or "A model · Haiku 5.5". */
export const checkReviewerText = ({ reviewer, reviewerModel }: { reviewer?: CheckReviewer; reviewerModel?: string }): string | null =>
  reviewer ? [CHECK_REVIEWER_LABEL[reviewer], reviewerModel].filter(Boolean).join(" · ") : null;

export const SCORING_HOWS = ["pass_fail", "metric", "rating", "ab"] as const;
export type ScoringHow = (typeof SCORING_HOWS)[number];
export const SCORING_LABEL: Record<ScoringHow, string> = { pass_fail: "Pass or fail", metric: "Metric against a target", rating: "Rating", ab: "Comparison of approaches" };
export const SCORING_TARGET_MAX = 80;

export const MODEL_TESTED_MAX = 80;
export const MODEL_VERSION_MAX = 40;
export const EVIDENCE_NAME_MAX = 120;

export interface CheckScoring {
  how: ScoringHow;
  /** Only for "Metric against a target". */
  target: string;
}
export interface CheckModelTested {
  /** The model's name; a custom model (RT-03) is read by its name. */
  model: string;
  version: string;
  /** RT-03: the model is one the registry doesn't list, stored whole in `model_tested.model`. */
  entry?: CustomEntry;
}
/** Evidence: a URL, or one uploaded file. */
export interface CheckEvidence {
  url: string | null;
  mediaId: string | null;
  name: string | null;
  /** SV-30 P8: what kind of evidence it is; absent on evidence from before kinds (read as a link or a file). */
  kind?: EvidenceKind;
  measurement?: EvidenceMeasurement | null;
  /** SV-30 P8: a pasted log. */
  text?: string | null;
}

/** What a check says beyond what it tested and how it ran; each key only when given. */
export function checkExtrasOf(payload: Raw): { method?: CheckMethod; reviewer?: CheckReviewer; reviewerModel?: string; scoring?: CheckScoring; modelTested?: CheckModelTested; evidence?: CheckEvidence } {
  const scoring = isRecord(payload.scoring) && SCORING_HOWS.includes(payload.scoring.how as ScoringHow) ? { how: payload.scoring.how as ScoringHow, target: payload.scoring.how === "metric" ? clean(payload.scoring.target, SCORING_TARGET_MAX) : "" } : null;
  const testedEntry = isRecord(payload.model_tested) ? customEntryOf(payload.model_tested.model) : null;
  const tested: CheckModelTested | null = isRecord(payload.model_tested)
    ? { model: clean(labelOf(payload.model_tested.model), MODEL_TESTED_MAX), version: clean(payload.model_tested.version, MODEL_VERSION_MAX), ...(testedEntry ? { entry: testedEntry } : null) }
    : null;
  const evidence: CheckEvidence | null = isRecord(payload.evidence)
    ? {
        url: cleanUrl(payload.evidence.url),
        mediaId: clean(payload.evidence.media_id) || null,
        name: clean(payload.evidence.name, EVIDENCE_NAME_MAX) || null,
        ...(EVIDENCE_KINDS.includes(payload.evidence.kind as EvidenceKind) ? { kind: payload.evidence.kind as EvidenceKind } : null),
        ...(measurementOf(payload.evidence.measurement) ? { measurement: measurementOf(payload.evidence.measurement) } : null),
        ...(clean(payload.evidence.text, EVIDENCE_TEXT_MAX) ? { text: clean(payload.evidence.text, EVIDENCE_TEXT_MAX) } : null),
      }
    : null;
  return {
    ...(CHECK_METHODS.includes(payload.method as CheckMethod) ? { method: payload.method as CheckMethod } : null),
    ...(CHECK_REVIEWERS.includes(payload.reviewer as CheckReviewer) ? { reviewer: payload.reviewer as CheckReviewer } : null),
    ...(payload.reviewer === "model" && clean(payload.reviewer_model) ? { reviewerModel: clean(payload.reviewer_model, CHECK_REVIEWER_MODEL_MAX) } : null),
    ...(scoring ? { scoring } : null),
    ...(tested && (tested.model || tested.version) ? { modelTested: tested } : null),
    ...(evidence && (evidence.url || evidence.mediaId || evidence.measurement || evidence.text) ? { evidence } : null),
  };
}

/* ── an agent and a team (P7) ── */

/** AG-08: how a team worked together, as the layout its sentences started from. `handoff` is an earlier answer: read, never offered. */
export const AGENT_PATTERNS = ["sequential", "lead", "parallel", "delegate", "review", "handoff", "group"] as const;
export type AgentPattern = (typeof AGENT_PATTERNS)[number];
/** AG-07: what a team's pattern is asked as and read as. */
export const TOGETHER_LABEL = "How they worked together";
export const AGENT_PATTERN_LABEL: Record<AgentPattern, string> = {
  sequential: "One after another",
  lead: "A coordinator assigns the work",
  parallel: "Work in parallel, then combine",
  delegate: "Delegate a task and return",
  review: "Review and improve",
  /* SV-27 P5. */
  handoff: "Agents hand off to each other",
  group: "Discuss in one conversation",
};

/** SV-27 P5: a pattern's line under its label, where it has one. */
export const AGENT_PATTERN_LINE: Partial<Record<AgentPattern, string>> = { handoff: "LangGraph calls this a swarm." };

export const LIMITS_MAX = 12;
export const LIMIT_LINE_MAX = 200;
export const OUTPUT_MAX = 280;
export const SAMPLE_MAX = 8000;

/** What an agent says beyond its models and tools: its limits, where its output goes, and a pasted sample run. */
export function agentExtrasOf(payload: Raw): { limits?: string[]; output?: string; sample?: string } {
  const limits = cleanList(payload.limits, LIMIT_LINE_MAX, LIMITS_MAX);
  const output = clean(payload.output, OUTPUT_MAX);
  const sample = clean(payload.sample, SAMPLE_MAX);
  return { ...(limits.length > 0 ? { limits } : null), ...(output ? { output } : null), ...(sample ? { sample } : null) };
}

/** A team's orchestration pattern; null when not given or not one of the four. */
export const patternOf = (raw: unknown): AgentPattern | null => (AGENT_PATTERNS.includes(raw as AgentPattern) ? (raw as AgentPattern) : null);

/** The variables to store: only those with a description; null when none has one. */
export function cleanVariablesValue(value: unknown): Json | null {
  const list = variablesOf(value).filter((entry) => entry.description);
  return list.length > 0 ? list.map((entry) => ({ name: entry.name, description: entry.description })) : null;
}

/* ── the writer ── */

export type Cleaner = (value: unknown) => Json | null;

/** A one-line text of at most `max` characters; empty takes the key off. */
/** SW-05a Part 5: the longest event a trigger names ("New ticket in Zendesk"). */
export const TRIGGER_EVENT_MAX = 80;

export const lineCleaner =
  (what: string, max: number): Cleaner =>
  (value) => {
    const said = clean(value);
    if (said.length > max) throw new ShownError(`${what}: ${max} characters max`);
    return said || null;
  };

/** The keys each node type's extras write, and how each is cleaned: a cleaner returns the value to store, or null to take the key off. */
/** LP-06: the links a piece holds the design of, by id (`definesOfPayload` reads them). None: the key comes off. */
const definesCleaner: Cleaner = (value) => {
  const ids = Array.isArray(value) ? [...new Set(value.map((id) => clean(id)).filter(Boolean))] : [];
  return ids.length > 0 ? ids : null;
};

const CLEANERS: Record<string, Record<string, Cleaner>> = {
  agent_config: {
    limits: (value) => {
      const lines = Array.isArray(value) ? cleanList(value, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY) : typeof value === "string" ? linesOf(value) : [];
      if (lines.length > LIMITS_MAX) throw new ShownError(`Limits: ${LIMITS_MAX} max, one per line`);
      if (lines.some((line) => line.length > LIMIT_LINE_MAX)) throw new ShownError(`Each limit: ${LIMIT_LINE_MAX} characters max`);
      return lines.length > 0 ? lines : null;
    },
    output: (value) => {
      const said = clean(value);
      if (said.length > OUTPUT_MAX) throw new ShownError(`Output and destination: ${OUTPUT_MAX} characters max`);
      return said || null;
    },
    sample: (value) => {
      const said = clean(value);
      if (said.length > SAMPLE_MAX) throw new ShownError(`Sample transcript: ${SAMPLE_MAX.toLocaleString("en-GB")} characters max`);
      return said || null;
    },
  },
  team: {
    pattern: (value) => patternOf(value),
  },
  eval_run: {
    method: (value) => (CHECK_METHODS.includes(value as CheckMethod) ? (value as CheckMethod) : null),
    reviewer: (value) => (CHECK_REVIEWERS.includes(value as CheckReviewer) ? (value as CheckReviewer) : null),
    reviewer_model: (value) => clean(value, CHECK_REVIEWER_MODEL_MAX) || null,
    scoring: (value) => {
      if (!isRecord(value) || !SCORING_HOWS.includes(value.how as ScoringHow)) return null;
      const target = value.how === "metric" ? clean(value.target) : "";
      if (target.length > SCORING_TARGET_MAX) throw new ShownError(`Target: ${SCORING_TARGET_MAX} characters max`);
      return { how: value.how as ScoringHow, ...(target ? { target } : null) };
    },
    model_tested: (value) => {
      if (!isRecord(value)) return null;
      // RT-03: a custom model is kept whole where its name would go.
      const entry = customEntryOf(value.model);
      const model = entry ? entry.name : clean(value.model);
      const version = clean(value.version);
      if (model.length > MODEL_TESTED_MAX) throw new ShownError(`Model tested: ${MODEL_TESTED_MAX} characters max`);
      if (version.length > MODEL_VERSION_MAX) throw new ShownError(`Version: ${MODEL_VERSION_MAX} characters max`);
      return model || version ? { ...(model ? { model: entry ? (entry as unknown as Json) : model } : null), ...(version ? { version } : null) } : null;
    },
    evidence: (value) => {
      if (!isRecord(value)) return null;
      // SV-30 P8: a kind says what the evidence is; one kind, one thing attached.
      if (value.kind !== undefined && value.kind !== null && !EVIDENCE_KINDS.includes(value.kind as EvidenceKind)) throw new ShownError("Output is a recording, a video, a measurement, test output or a link.");
      const kind = value.kind as EvidenceKind | undefined | null;
      if (kind === "measurement") {
        const why = measurementRefusal(value.measurement);
        if (why) throw new ShownError(why);
        const measured = measurementOf(value.measurement) as EvidenceMeasurement;
        return { kind, measurement: { metric: measured.metric, unit: measured.unit, before: measured.before, after: measured.after, runs: measured.runs } };
      }
      if (kind === "test_output") {
        const text = clean(value.text);
        if (text.length > EVIDENCE_TEXT_MAX) throw new ShownError(`Test output: ${EVIDENCE_TEXT_MAX.toLocaleString("en-GB")} characters max`);
        const file = clean(value.media_id) || clean(value.mediaId);
        if (file) return { kind, media_id: file, ...(clean(value.name, EVIDENCE_NAME_MAX) ? { name: clean(value.name, EVIDENCE_NAME_MAX) } : null) };
        return text ? { kind, text } : null;
      }
      const url = clean(value.url) ? cleanUrl(value.url) : null;
      if (clean(value.url) && !url) throw new ShownError("Format: example.com/results");
      const mediaId = clean(value.media_id) || clean(value.mediaId);
      const name = clean(value.name, EVIDENCE_NAME_MAX);
      if (mediaId) return { ...(kind ? { kind } : null), media_id: mediaId, ...(name ? { name } : null) };
      return url ? { ...(kind ? { kind } : null), url } : null;
    },
  },
  integration: {
    permissions: (value) => (TOOL_PERMISSIONS.includes(value as ToolPermission) ? (value as ToolPermission) : null),
    plan: (value) => {
      const plan = clean(value);
      if (plan.length > TOOL_PLAN_MAX) throw new ShownError(`Required plan: ${TOOL_PLAN_MAX} characters max`);
      return plan || null;
    },
    setup: (value) => {
      const lines = Array.isArray(value) ? cleanList(value, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY) : typeof value === "string" ? linesOf(value) : [];
      if (lines.length > TOOL_SETUP_MAX) throw new ShownError(`Setup steps: ${TOOL_SETUP_MAX} max`);
      if (lines.some((line) => line.length > TOOL_SETUP_LINE_MAX)) throw new ShownError(`Setup step: ${TOOL_SETUP_LINE_MAX} characters max`);
      return lines.length > 0 ? lines : null;
    },
    alternatives: (value) => {
      const names = cleanList(value, TOOL_ALTERNATIVE_MAX, TOOL_ALTERNATIVES_MAX);
      return names.length > 0 ? [...new Set(names)] : null;
    },
  },
  code: {
    defines: definesCleaner,
    filename: lineCleaner("The file path", 200),
    tool: lineCleaner("The tool", 80),
    model: lineCleaner("The model", 80),
    /* SV-30 P9: what it belongs to, and where it runs. */
    part_of: (value) => (value === "app" || value === "eval_harness" || value === "ci" || value === "setup" ? value : null),
    runs_where: lineCleaner("Where it worked", 40),
  },
  result: {
    caption: lineCleaner("A caption", 140),
  },
  prompt: {
    defines: definesCleaner,
    settings: (value) => {
      const raw = isRecord(value) ? value : {};
      if (clean(raw.instructions).length > SETTINGS_INSTRUCTIONS_MAX) throw new ShownError(`Custom instructions: ${SETTINGS_INSTRUCTIONS_MAX} characters max`);
      const settings = settingsOf(raw);
      // RT-03: a custom model is kept whole where its name would go.
      return settings ? { model: settings.modelEntry ? (settings.modelEntry as unknown as Json) : settings.model, effort: settings.effort, instructions: settings.instructions } : null;
    },
    variables: (value) => cleanVariablesValue(value),
    /* SV-30 P3: how it was sent (the maker's own is not stored) and what it asks for. */
    sent_by: (value) => (value === "schedule" || value === "agent_wakeup" || value === "heartbeat" || value === "event" ? value : null),
    interval: lineCleaner("Interval", 20),
    event: lineCleaner("Event", 80),
    asks_for: (value) => (value === "outcome" || value === "procedure" ? value : null),
    /* SW-05a Part 5: the event that started the step (`payload.trigger.event`). Cleared, the whole `trigger` comes off. */
    trigger: (value) => {
      const event = lineCleaner("What started it", TRIGGER_EVENT_MAX)(isRecord(value) ? value.event : null);
      return event ? { event } : null;
    },
    /* Prompt attachments: where the attachments sat in the message ("before" is the default, so it is not stored), and what the app added. */
    attachments_at: (value) => (value === "after" ? "after" : null),
    context: (value) => cleanContextValue(value),
  },
  /* Prompt attachments: a File node's note and, on a picture, the day it was captured. */
  document: {
    defines: definesCleaner,
    note: lineCleaner("A note", ATTACHMENT_NOTE_MAX),
    captured_at: (value) => {
      const day = clean(value);
      if (!day) return null;
      if (!isDay(day)) throw new ShownError("Captured on: a date, like 2026-11-27");
      return day;
    },
  },
};

/** Another module's cleaners for a node type (the three tiles of `sourceTiles.ts`), added once when it loads. */
export function registerCleaners(type: string, cleaners: Record<string, Cleaner>): void {
  CLEANERS[type] = { ...CLEANERS[type], ...cleaners };
}

/** The patch as it will be stored. Throws, with a plain sentence, for a key the type does not take or a value out of range. */
export function cleanExtras(type: string, patch: Record<string, unknown>): Record<string, Json | null> {
  const known = CLEANERS[type];
  if (!known) throw new ShownError("That has no more fields to change.");
  const out: Record<string, Json | null> = {};
  for (const [key, value] of Object.entries(patch)) {
    const cleaner = known[key];
    if (!cleaner) throw new ShownError("That is not a field of this piece.");
    out[key] = cleaner(value);
  }
  return out;
}
