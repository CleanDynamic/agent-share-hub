// CA-05 — what a session carries beyond its steps, kept in `builds.making.sessions_meta[key]` beside CA-04's goal.
//
// PURE. No table, column or policy is added: these are keys of one json entry. Everything is optional and read
// defensively, so a build that never sets one reads exactly as it did.
//
//   P2  cost, currency, tokens, cached, showCost, background, words
//   P3  startedWith
//   P5  parallelWith, ownCopy
//
// Costs are always said as "about". A cost read from a Claude Code result file is in the file's own currency (US
// dollars) and is shown in it; it is never converted, because no rate is known here.

import { importedFactsOf, type ImportedFacts } from "./importedFacts";
import { modelChangesOf, type ModelChange } from "./modelChanges";
import { ACCESS_SYSTEMS, ENVIRONMENTS, ISOLATIONS, accessLine, accessOf, environmentLine, type AccessEntry, type Environment, type Isolation } from "./sessionAccess";
import { reviewLine, reviewOf, reviewRefusal, type SessionReview } from "./sessionReview";
import { outputsCountLine, outputsOf, outputsRefusal, type OutputLink } from "./sessionOutputs";
import { traceUrlOf } from "./trace";
import { APPROVAL_MODES, type ApprovalMode } from "./agentFields";
import { SESSION_EFFORTS as EFFORTS, SESSION_EFFORT_LABEL as EFFORT_LABEL, type SessionEffort as Effort } from "./tileExtras";

export type Currency = "GBP" | "USD";

export interface SessionExtras {
  /** What it cost, two decimals at most. */
  cost?: number;
  currency?: Currency;
  /** Tokens used, from a result file. */
  tokens?: number;
  /** CA-13 P8: how long the session ran, in milliseconds, as the maker gave it or a result file said. */
  ms?: number;
  /** CA-13 P5: a trace link for the session (https only). */
  traceUrl?: string;
  /** Tokens read from the cache, from a result file only. */
  cached?: number;
  /** Words in the whole session, when the intake knew them. */
  words?: number;
  /** Readers see the cost line only when the maker says so. */
  showCost?: boolean;
  /** Ran with nobody watching. */
  background?: boolean;
  /** CA-05 P3: the command that opened the session, as pasted. */
  startedWith?: string;
  /** CA-05 P5: the keys of the sessions it ran at the same time as. */
  parallelWith?: string[];
  /** CA-05 P5: the branch or folder it worked in. */
  ownCopy?: string;
  /** SV-30 P1: the provider's exact model ID, with its version or date ("claude-opus-4-5-20251101"). `model` stays the display name. */
  model_id?: string;
  /** SV-30 P1: the harness's reasoning effort for the session. */
  effort?: Effort;
  /** SV-30 P4: where the harness ran, how its changes were kept apart, whether it could install packages, and what it could reach. */
  environment?: Environment;
  isolation?: Isolation;
  can_install?: boolean;
  access?: AccessEntry[];
  /** SW-01 P1: when the harness asked before acting, for the whole session, by the agent's own modes (`APPROVAL_MODES`). */
  approval_mode?: ApprovalMode;
  /** SV-30 P6: how many turns the session had, and how many times it was compacted. */
  messages?: number;
  compactions?: number;
  /** SV-30 P6: which of these figures were read from the run when the session was added; any other is the maker's figure. */
  from_run?: RunKey[];
  /** SV-30 P7: what the session produced, as the maker gave it, and whether readers see it. */
  outputs?: OutputLink[];
  showOutputs?: boolean;
  /** SV-30 P8: how much of its changes a human reviewed. */
  review?: SessionReview;
  /** SV-30: the outputs (and the review) came with a copy of the original: they are the original's evidence, not this build's. */
  from_original?: boolean;
  /** SW-09: the builder's own words about the session (Describe it's description), as a step's note is a node's `note`. */
  note?: string;
  /** RT-06: the steps from which the session ran on another model. */
  model_changes?: ModelChange[];
  /** RT-10: how an imported session was got. For the importer; never shown to readers. */
  captured?: Captured;
  /** LP-07: when an import ran and which copy of the project it worked in, for proposing groups. For the importer, as `captured` is. */
  imported?: ImportedFacts;
  /** LP-07: the links its import or the tool that composed the draft found, not yet confirmed. Read by `linkProposals.ts` alone. */
  proposed_links?: unknown[];
  /** LP-07: a composed session's key in the document it came from, which the proposed links name it by. */
  composed_key?: string;
}

/** RT-10, Decision 10: where an import came from, and which version of the export it read. */
export interface Captured {
  how: "export_file" | "session_log" | "paste" | "share_page";
  format: string;
  version?: string;
}

const CAPTURED_HOW = ["export_file", "session_log", "paste", "share_page"] as const;
const CAPTURED_MAX = 60;

function capturedOf(value: unknown): Captured | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const how = CAPTURED_HOW.find((known) => known === raw.how);
  const format = typeof raw.format === "string" ? raw.format.trim().slice(0, CAPTURED_MAX) : "";
  const version = typeof raw.version === "string" ? raw.version.trim().slice(0, CAPTURED_MAX) : "";
  return how && format ? { how, format, ...(version ? { version } : null) } : undefined;
}

export const RUN_KEYS = ["messages", "compactions"] as const;
export type RunKey = (typeof RUN_KEYS)[number];

/** SV-30 P6: what the run itself showed, per session: the import's turn count, and the compaction summaries among its turns. Never stored. */
export interface RunFacts {
  messages?: number;
  compactions?: number;
}

/** The count to show and whether it was read from the run: the maker's own figure wins, then the run's. */
export function figureOf(maker: number | undefined, run: number | undefined): { value: number; from: "maker" | "run" } | null {
  if (maker !== undefined) return { value: maker, from: "maker" };
  return run !== undefined && run > 0 ? { value: run, from: "run" } : null;
}

/** Where a stored count came from: the run it was read from when the session was added, or the maker. */
export const sourceOfCount = (extras: SessionExtras, key: RunKey): "run" | "maker" => (extras.from_run?.includes(key) ? "run" : "maker");

export const countWords = {
  messages: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "message" : "messages"}`,
  compactions: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "compaction" : "compactions"}`,
};

export const COST_MAX = 100_000;
export const TOKENS_MAX = 1_000_000_000_000;
export const STARTED_WITH_MAX = 2000;
export const OWN_COPY_MAX = 80;
/** SW-09: the longest session note, the longest description Describe it sends. */
export const SESSION_NOTE_MAX = 2000;
export const PARALLEL_MAX = 20;
/** SV-30 P1: the longest model ID. */
export const MODEL_ID_MAX = 80;
/** A session over this many words is "long". */
export const LONG_SESSION_WORDS = 100_000;

const EXTRA_KEYS = ["cost", "currency", "tokens", "ms", "traceUrl", "cached", "words", "showCost", "background", "startedWith", "parallelWith", "ownCopy", "model_id", "effort", "environment", "isolation", "can_install", "access", "approval_mode", "messages", "compactions", "from_run", "outputs", "showOutputs", "review", "from_original", "note", "model_changes", "captured", "imported", "proposed_links", "composed_key"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const whole = (value: unknown, max: number): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : undefined;

/** The extras an entry holds, read defensively. A key that does not read is left out. */
export function extrasOf(entry: unknown): SessionExtras {
  if (!isRecord(entry)) return {};
  const out: SessionExtras = {};
  if (typeof entry.cost === "number" && Number.isFinite(entry.cost) && entry.cost >= 0 && entry.cost <= COST_MAX) {
    out.cost = Math.round(entry.cost * 100) / 100;
    out.currency = entry.currency === "USD" ? "USD" : "GBP";
  }
  const tokens = whole(entry.tokens, TOKENS_MAX);
  if (tokens !== undefined && tokens > 0) out.tokens = tokens;
  const trace = traceUrlOf(entry.traceUrl);
  if (trace) out.traceUrl = trace;
  const ms = whole(entry.ms, TOKENS_MAX);
  if (ms !== undefined && ms > 0) out.ms = ms;
  const cached = whole(entry.cached, TOKENS_MAX);
  if (cached !== undefined && cached > 0) out.cached = cached;
  const words = whole(entry.words, TOKENS_MAX);
  if (words !== undefined && words > 0) out.words = words;
  if (entry.showCost === true) out.showCost = true;
  if (entry.background === true) out.background = true;
  if (typeof entry.startedWith === "string" && entry.startedWith.trim()) out.startedWith = entry.startedWith.trim().slice(0, STARTED_WITH_MAX);
  if (Array.isArray(entry.parallelWith)) {
    const keys = [...new Set(entry.parallelWith.filter((key): key is string => typeof key === "string" && key.length > 0))].slice(0, PARALLEL_MAX);
    if (keys.length > 0) out.parallelWith = keys;
  }
  if (typeof entry.ownCopy === "string" && entry.ownCopy.trim()) out.ownCopy = entry.ownCopy.trim().slice(0, OWN_COPY_MAX);
  if (typeof entry.note === "string" && entry.note.trim()) out.note = entry.note.trim().slice(0, SESSION_NOTE_MAX);
  const modelId = typeof entry.model_id === "string" ? entry.model_id.trim() : "";
  if (modelId) out.model_id = modelId.slice(0, MODEL_ID_MAX);
  if (EFFORTS.includes(entry.effort as Effort)) out.effort = entry.effort as Effort;
  if (ENVIRONMENTS.includes(entry.environment as Environment)) out.environment = entry.environment as Environment;
  if (ISOLATIONS.includes(entry.isolation as Isolation)) out.isolation = entry.isolation as Isolation;
  if (typeof entry.can_install === "boolean") out.can_install = entry.can_install;
  const access = accessOf(entry.access);
  if (access.length > 0) out.access = access;
  if (APPROVAL_MODES.includes(entry.approval_mode as ApprovalMode)) out.approval_mode = entry.approval_mode as ApprovalMode;
  const messages = whole(entry.messages, TOKENS_MAX);
  if (messages !== undefined && messages > 0) out.messages = messages;
  const compactions = whole(entry.compactions, 10_000);
  if (compactions !== undefined && compactions > 0) out.compactions = compactions;
  if (Array.isArray(entry.from_run)) {
    const kept = RUN_KEYS.filter((key) => (entry.from_run as unknown[]).includes(key) && out[key] !== undefined);
    if (kept.length > 0) out.from_run = kept;
  }
  const outputs = outputsOf(entry.outputs);
  if (outputs.length > 0) out.outputs = outputs;
  if (entry.showOutputs === true) out.showOutputs = true;
  const review = reviewOf(entry.review);
  if (review) out.review = review;
  if (entry.from_original === true) out.from_original = true;
  const changes = modelChangesOf(entry.model_changes);
  if (changes.length > 0) out.model_changes = changes;
  const captured = capturedOf(entry.captured);
  if (captured) out.captured = captured;
  const imported = importedFactsOf(entry.imported);
  if (imported) out.imported = imported;
  if (Array.isArray(entry.proposed_links) && entry.proposed_links.length > 0) out.proposed_links = entry.proposed_links;
  if (typeof entry.composed_key === "string" && entry.composed_key.trim()) out.composed_key = entry.composed_key.trim();
  return out;
}

/** An entry with its extras replaced by `next`: keys left out of `next` are taken off; every other key stays. */
export function withExtras<T extends object>(entry: T, next: SessionExtras): T {
  const out: Record<string, unknown> = { ...(entry as Record<string, unknown>) };
  for (const key of EXTRA_KEYS) delete out[key];
  return { ...out, ...extrasOf(next) } as T;
}

/** SV-30: the facts of a session that are METHOD, and travel with a copy of it. */
export const METHOD_FACT_KEYS = ["model_id", "effort", "environment", "isolation", "can_install", "access", "approval_mode"] as const;

/**
 * SV-30: the facts a copy of a session starts with. How it was run (model, effort, environment, isolation, access) is method and is
 * kept. What it cost, how long it ran, what it produced and who reviewed it belong to the run that earned them, so they stay with the
 * original (later parts add the evidence the copy keeps, labelled as the original's).
 */
export function copiedFacts(extras: unknown): SessionExtras {
  const read = extrasOf(extras);
  const out: Record<string, unknown> = {};
  for (const key of METHOD_FACT_KEYS) if (read[key] !== undefined) out[key] = read[key];
  // What it produced is the original's evidence: kept, labelled as the original's, and not shown to readers until the copier says so.
  if (read.outputs) out.outputs = read.outputs;
  if (read.review) out.review = read.review;
  if (read.outputs || read.review) out.from_original = true;
  return out as SessionExtras;
}

/** What the cost well shows and what it takes back: a number with at most two decimals, or nothing. */
export function costField(value: string): number | undefined | null {
  const said = value.trim().replace(/^[£$]/, "").replace(/,/g, "");
  if (!said) return undefined;
  if (!/^\d+(\.\d{1,2})?$/.test(said)) return null;
  const n = Number(said);
  return n >= 0 && n <= COST_MAX ? n : null;
}

/** Why extras cannot be saved, or null. */
export function extrasRefusal(extras: SessionExtras): string | null {
  if (extras.cost !== undefined && (!Number.isFinite(extras.cost) || extras.cost < 0 || extras.cost > COST_MAX)) return `What it cost is a number from 0 to ${COST_MAX.toLocaleString("en-GB")}.`;
  if (extras.startedWith !== undefined && extras.startedWith.length > STARTED_WITH_MAX) return `Command: ${STARTED_WITH_MAX} characters max`;
  if (extras.ownCopy !== undefined && extras.ownCopy.length > OWN_COPY_MAX) return `Name: ${OWN_COPY_MAX} characters max`;
  if (extras.note !== undefined && extras.note.length > SESSION_NOTE_MAX) return `Note: ${SESSION_NOTE_MAX.toLocaleString("en-GB")} characters max`;
  if (extras.model_id !== undefined && extras.model_id.trim().length > MODEL_ID_MAX) return `Model ID: ${MODEL_ID_MAX} characters max`;
  if (extras.effort !== undefined && !EFFORTS.includes(extras.effort)) return "Reasoning effort is default, low or high.";
  if (extras.environment !== undefined && !ENVIRONMENTS.includes(extras.environment)) return "Where it ran is the builder's machine, a remote environment or a cloud sandbox.";
  if (extras.isolation !== undefined && !ISOLATIONS.includes(extras.isolation)) return "Isolation is a worktree, a container, a virtual machine or none.";
  if (extras.approval_mode !== undefined && !APPROVAL_MODES.includes(extras.approval_mode)) return "Approvals is one of the modes listed.";
  if (extras.access && (extras.access.length > ACCESS_SYSTEMS.length || accessOf(extras.access).length !== extras.access.length)) return "Access is a system and read or write, once each.";
  if (extras.messages !== undefined && !(Number.isInteger(extras.messages) && extras.messages >= 0)) return "Messages is a whole number.";
  if (extras.compactions !== undefined && !(Number.isInteger(extras.compactions) && extras.compactions >= 0 && extras.compactions <= 10_000)) return "Compactions is a whole number.";
  if (extras.outputs) {
    const why = outputsRefusal(extras.outputs);
    if (why) return why;
  }
  if (extras.review) {
    const why = reviewRefusal(extras.review);
    if (why) return why;
  }
  if (extras.parallelWith && extras.parallelWith.length > PARALLEL_MAX) return `At most ${PARALLEL_MAX} sessions ran at the same time.`;
  return null;
}

/* ── the line under a session's head ── */

export const FACTS_COPY = {
  long: (words: number) => `Long session, about ${words.toLocaleString("en-GB")} words. Smaller models may not read it all at once.`,
  cost: (cost: number, currency: Currency) => `Cost about ${currency === "USD" ? "$" : "£"}${cost.toFixed(2)}`,
  tokens: (tokens: number) => (tokens >= 1_000_000 ? `${(Math.round(tokens / 100_000) / 10).toString()} million tokens` : `${tokens.toLocaleString("en-GB")} tokens`),
  cached: "Later prompts cost less, because the start is reused.",
  /** LP-01 Part 2. */
  ranBeside: "Ran beside",
  background: "In the background",
  /** RT-06: "Haiku 5.5 for 2 subagents". */
  subagents: (model: string, count: number) => `${model} for ${count.toLocaleString("en-GB")} ${count === 1 ? "subagent" : "subagents"}`,
  /** RT-08: "then Sonnet 5.5 from Step 4". */
  switched: (model: string, from: string) => `then ${model} from Step ${from}`,
  /** SV-30 P1. */
  effort: (effort: Effort) => `Reasoning effort: ${EFFORT_LABEL[effort].toLowerCase()}`,
} as const;

/** SV-30 P1: "Claude Opus 4.5 (claude-opus-4-5-20251101)"; the display name alone, or the ID alone, when only one is known. */
export function modelWithId(display: string | null | undefined, id: string | null | undefined): string | null {
  const name = display?.trim() ?? "";
  const modelId = id?.trim() ?? "";
  if (name && modelId && name !== modelId) return `${name} (${modelId})`;
  return name || modelId || null;
}

const listed = (parts: readonly string[]): string => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : (parts[0] ?? ""));

/**
 * RT-06: every model a session ran on: "Opus 5.5 (claude-opus-5-5), then Sonnet 5.5 from Step 4 and Haiku 5.5 for 2 subagents", a model
 * one of its prompts named after the session's own. Null when there is no more to say than the head does.
 */
export function sessionModelsLine({ extras = {}, model = null, models = [], subagents = [], switches = [], stepModels = [] }: Pick<FactsInput, "extras" | "model" | "models" | "subagents" | "switches" | "stepModels">): string | null {
  const theirs = subagents.filter((entry) => entry.model);
  if (!extras.model_id && theirs.length === 0 && switches.length === 0 && stepModels.length === 0) return null;
  // LP-01: its subagents ran on the session's own model, which the head says: "GPT-5.5 for 6 subagents", not the name twice.
  const first = !extras.model_id && theirs.some((entry) => entry.model === model) ? null : modelWithId(model, extras.model_id);
  const later = switches.length > 0 ? switches.map((change) => FACTS_COPY.switched(change.model, change.from)) : models.filter((name) => name !== model);
  return listed([...(first ? [first] : []), ...later, ...stepModels, ...theirs.map((entry) => FACTS_COPY.subagents(entry.model as string, entry.count))]) || null;
}

/** RT-06: the model in a session's head, every one of them when it changed part way: "Opus 5.5, Sonnet 5.5". */
export const sessionModelsOf = (group: { model: string | null; models?: readonly string[] }): string | null => (group.models?.length ? group.models.join(", ") : group.model);

/** The words of a session, to the nearest thousand: it is said as "about". */
export const roundedWords = (words: number): number => Math.round(words / 1000) * 1000;

export interface FactsInput {
  extras?: SessionExtras;
  /** The session's own text, in words, worked out from its steps. */
  words?: number;
  /** SV-30 P1: the session's display model name, so a model ID is said beside it. */
  model?: string | null;
  /** RT-06: every model it ran on when it changed part way, and what its subagents ran on (`SessionGroup`). */
  models?: readonly string[];
  subagents?: readonly { model: string | null; count: number }[];
  /** RT-08: each change with the step it began at, and the models its prompts named for themselves (`SessionGroup`). */
  switches?: readonly { model: string; from: string }[];
  stepModels?: readonly string[];
  /** SV-30 P6: what the import showed (its turns, its compaction summaries), used where the maker gave no figure. */
  run?: RunFacts;
}

/**
 * The one optional line under a session head: the parts that exist (SV-30: with the model ID, effort and where it ran; the rest are `sessionDetailLines`), joined with " · ", or null. A maker sees all of
 * it; a reader sees the cost, the tokens and the cached sentence only when the maker ticked Show readers. LP-01: the line goes on with
 * `besideOf`, whose session numbers are links.
 */
export function sessionFactsLine({ extras = {}, words = 0, model = null, models, subagents, switches, stepModels }: FactsInput, audience: "maker" | "reader"): string | null {
  const total = Math.max(words, extras.words ?? 0);
  const costShown = audience === "maker" || extras.showCost === true;
  const parts: string[] = [];
  if (total > LONG_SESSION_WORDS) parts.push(FACTS_COPY.long(roundedWords(total)));
  if (costShown) {
    const cost = [
      extras.cost !== undefined ? FACTS_COPY.cost(extras.cost, extras.currency ?? "GBP") : null,
      extras.tokens !== undefined ? FACTS_COPY.tokens(extras.tokens) : null,
    ].filter((part): part is string => part !== null);
    if (cost.length > 0) parts.push(cost.join(" and "));
    if (extras.cached) parts.push(FACTS_COPY.cached);
  }
  const ran = sessionModelsLine({ extras, model, models, subagents, switches, stepModels });
  if (ran) parts.push(ran);
  if (extras.effort) parts.push(FACTS_COPY.effort(extras.effort));
  const environment = environmentLine(extras);
  if (environment) parts.push(environment);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** TR-01: a session's length, "8 messages · 1 compaction", the maker's figure or the run's; null when neither was recorded. */
export function sessionLengthOf({ extras = {}, run = {} }: Pick<FactsInput, "extras" | "run">): string | null {
  const messages = figureOf(extras.messages, run.messages);
  const compactions = figureOf(extras.compactions, run.compactions);
  const length = [messages ? countWords.messages(messages.value) : null, compactions ? countWords.compactions(compactions.value) : null].filter((part): part is string => part !== null);
  return length.length > 0 ? length.join(" · ") : null;
}

/** SV-30: the labelled lines under an open session's head, one fact each: Access, Produced and Human review (TR-01: Length moved to the session window). Each only when it has something to say. */
export function sessionDetailLines({ extras = {}, run = {} }: Pick<FactsInput, "extras" | "run">, audience: "maker" | "reader"): string[] {
  const original = extras.from_original === true;
  const lines: string[] = [];
  const access = accessLine(extras.access);
  if (access) lines.push(access);
  // What it produced: readers get it only when the maker ticked Show readers.
  const produced = audience === "maker" || extras.showOutputs === true ? outputsCountLine(extras.outputs ?? []) : null;
  if (produced) lines.push(original ? `Produced, the original's: ${produced}` : `Produced: ${produced}`);
  // TR-01: the session's length ("8 messages") is no longer a line under its head: the session window says it (`sessionLengthOf`).
  // How much a human reviewed is a fact the maker states about their own work, so readers see it.
  if (extras.review) lines.push(original ? `The original's ${reviewLine(extras.review).replace(/^Human review/, "human review")}` : reviewLine(extras.review));
  return lines;
}

/* ── a Claude Code result file ── */

export interface ResultFileFacts {
  /** US dollars, as the file reports it. */
  cost?: number;
  tokens?: number;
  cached?: number;
}

const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : 0);

/** The result object of a script run's JSON output: the object itself, the last result in an array, or in JSON lines. */
function resultOf(text: string): Record<string, unknown> | null {
  const take = (value: unknown): Record<string, unknown> | null => {
    if (Array.isArray(value)) return [...value].reverse().map(take).find((found) => found !== null) ?? null;
    return isRecord(value) && value.type === "result" ? value : null;
  };
  try {
    return take(JSON.parse(text));
  } catch {
    const lines = text.split(/\r?\n/).filter((line) => line.trim().startsWith("{"));
    for (const line of lines.reverse()) {
      try {
        const found = take(JSON.parse(line));
        if (found) return found;
      } catch {
        /* a line that is not JSON */
      }
    }
    return null;
  }
}

/**
 * What a Claude Code result file reports: the estimated total cost and the tokens used, and the tokens read from the
 * cache. Null when the text is not a result. Only keys the file has are returned; nothing is guessed.
 */
export function readResultFile(text: string): ResultFileFacts | null {
  if (!text.includes('"result"')) return null;
  const result = resultOf(text);
  if (!result) return null;
  const usage = isRecord(result.usage) ? result.usage : {};
  const cached = count(usage.cache_read_input_tokens);
  const tokens = count(usage.input_tokens) + count(usage.output_tokens) + count(usage.cache_creation_input_tokens) + cached;
  const cost = typeof result.total_cost_usd === "number" && Number.isFinite(result.total_cost_usd) && result.total_cost_usd >= 0 ? result.total_cost_usd : undefined;
  if (cost === undefined && tokens === 0) return null;
  return { ...(cost !== undefined ? { cost: Math.round(cost * 100) / 100 } : null), ...(tokens > 0 ? { tokens } : null), ...(cached > 0 ? { cached } : null) };
}

/* ── sessions at the same time (CA-05 P5) ── */

/** LP-01 Part 2: what ends a session's facts line: where its work was kept, the sessions it ran beside, and that nobody watched it. */
export interface SessionBeside {
  /** The branch or folder it worked in (`ownCopy`), as stored: nothing says which of the two it is. */
  branch?: string;
  /** The sessions it ran beside (`parallelWith`), by number, so each can be a link. */
  sessions: { key: string; number: number }[];
  background?: true;
}

/** `numberOf` gives a session's number from its key; a key that names no session of the build is left out. Null when there is nothing to say. */
export function besideOf(extras: SessionExtras | undefined, numberOf: (key: string) => number | undefined): SessionBeside | null {
  const sessions = [...new Set(extras?.parallelWith ?? [])]
    .flatMap((key) => {
      const number = numberOf(key);
      return number === undefined ? [] : [{ key, number }];
    })
    .sort((a, b) => a.number - b.number);
  if (!extras?.ownCopy && sessions.length === 0 && !extras?.background) return null;
  return { ...(extras.ownCopy ? { branch: extras.ownCopy } : null), sessions, ...(extras.background ? { background: true as const } : null) };
}

/**
 * Sessions that ran at the same time are a pair both ways: marking 2 against 3 marks 3 against 2. Given what is stored
 * and the new list for one session, the lists that change: this session's own, and every other session whose list
 * gains or loses it. Pure; a session whose list does not change is not in the result.
 */
export function togetherChanges(stored: Readonly<Record<string, readonly string[] | undefined>>, key: string, next: readonly string[]): Record<string, string[]> {
  const wanted = [...new Set(next.filter((other) => other !== key))].slice(0, PARALLEL_MAX);
  const out: Record<string, string[]> = {};
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value) => b.includes(value));
  if (!same(stored[key] ?? [], wanted)) out[key] = wanted;
  const others = new Set([...Object.keys(stored), ...wanted]);
  others.delete(key);
  for (const other of others) {
    const has = stored[other] ?? [];
    const should = wanted.includes(other);
    if (should === has.includes(key)) continue;
    out[other] = should ? [...has, key].slice(0, PARALLEL_MAX) : has.filter((value) => value !== key);
  }
  return out;
}
