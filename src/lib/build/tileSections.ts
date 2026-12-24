// CA-18 P1: one list of sections for each kind of tile.
//
// A tile's modal (to change it) and the Details panel (to read it) show the same sections, with the same names, in the same
// order. Both take them from here: the label, the grey line under it, whether the modal needs it, and `read`, which says what
// the tile holds for that section in a form Details can draw, or null when the section is empty (Details leaves it out and
// names it once at the foot).
//
// PURE. No React, no I/O. `read` takes the view the Details panel is given (`DetailsView`, type only) and a `BuildFacts`
// for naming other tiles. Nothing here writes anything.
//
// SW-10: a list window opens on its main input, so Details does too: a system prompt's Text before its Name, a decision's
// Questions before its model, a dataset's Source first, and a result's URL before its output type.

import { ANSWER_COPY, answerStatesOf, hidesValue, type AgentStated, type TeamStated } from "@/lib/agents/answerSource";
import { agentFileOf, builtInToolsOf } from "@/lib/agents/agentSource";
import { TOOL_OF_FORMAT } from "@/lib/agents/builtInTools";
import { VERSION_COPY } from "./agentVersions";
import { COMMAND_COPY } from "./commandFacts";
import { TEXT_COPY } from "./textFacts";
import { customEntryOf, labelOf } from "./customEntry";
import { DATASET_READER_COPY, datasetReaderOf } from "./datasetReader";
import { REPLY_KIND_COPY, replyKindOf, replyLabelOf } from "./replyKind";
import { countSaid } from "./agentCounts";
import { agentBehaviourOf, atOnceLimitOf, behaviourFromRuns, behaviourLabel, hasBehaviourKeys, mergeBehaviour, ownedOf } from "./agentBehaviour";
import { toolAccessLine, toolAccessOf } from "./toolAccess";
import { HARNESS_COPY } from "./harnessWords";
import type { DetailsView } from "@/pages/site/compose/DetailsPanel";
import { asksHowRun, modelRunLine } from "@/lib/build/modelRun";
import { goalLine } from "@/lib/build/making";
import { HELPERS_LABEL, HELPER_JOB_LABEL } from "@/lib/build/helpers";
import { QUESTION_TYPE_LABEL } from "@/lib/build/decision";
import { SHAPE_HOW_LABEL } from "@/lib/build/answerShape";
import { isolationOf } from "@/lib/build/sessionAccess";
import { SESSION_READER_COPY } from "@/lib/build/sessionReader";
import { ROUTE_VIEW_COPY, type RouteRow } from "@/lib/build/routeView";
import { modelLabel } from "@/lib/models/registry";
import { categoriesOf } from "@/lib/tools/builtInTools";
import { toolFor, toolName } from "@/lib/tools/registry";
import { CALLED_AS_LABEL, PARTS_COPY, RAN_AT_LABEL, SIGNED_IN_LABEL, partsOf, storedPartsOf, throughLabel, type PART_KEYS } from "./connectionParts";
import { TOOLS_USED_COPY, toolUsesOf } from "./toolsUsed";
import { CONNECTION_LABEL, metLine, wordCount } from "@/lib/build/graph";
import {
  AGENT_PATTERN_LABEL,
  CHECK_METHOD_LABEL,
  checkReviewerText,
  EFFORT_LABEL,
  SCORING_LABEL,
  TOGETHER_LABEL,
  TOOL_PERMISSION_LABEL,
  agentExtrasOf,
  checkExtrasOf,
  patternOf,
  settingsOf,
  toolExtrasOf,
  variableNamesIn,
  variablesOf,
} from "@/lib/build/tileExtras";
import { RETRIEVAL_COPY, corpusText, recallSource, recallText, retrievalOf } from "@/lib/build/retrieval";
import { DATASET_USE_LABEL, REPO_OWNERSHIP_LABEL, REPO_PIN_LABEL, REPO_USAGE_LABEL, datasetOf, datasetSampleShown, repoOf, scopeOf, systemPromptOf } from "@/lib/build/sourceTiles";
import { EVIDENCE_KIND_LABEL, STATED_NO_ARTEFACT, measurementLine } from "@/lib/build/evidenceKinds";

export type TileKind = DetailsView["kind"];

/* ── what a section holds, for reading ── */

/** One tile named in a list: its number, its name, its kind and its session. */
export interface TileRef {
  id: string;
  number: string | null;
  name: string;
  /** "Result", "Prompt", "File"...; null when it is not known. */
  kind: string | null;
  /** "Session 1". */
  session: string | null;
}

export interface BuildFacts {
  /** The tile with this id, or null when the build does not hold it. */
  ref: (id: string) => TileRef | null;
}

export interface ListItem {
  id?: string;
  /** The tile's number in a badge ("3", "3.1"), or a mark ("1", "2") for a plain list. */
  badge: string | null;
  /** A tool's name, drawn as its mark in place of the badge. */
  tool?: string;
  name: string;
  /** "Result": drawn as "· Result". */
  kind?: string | null;
  /** Grey detail after the name. */
  detail?: string | null;
  /** At the right ("Session 1", "Read and write"). */
  value?: string | null;
}

export type SectionValue =
  | { type: "prose"; text: string; count: string | null; muted?: boolean; copy?: boolean; code?: boolean; /** The words a reader changes, as ranges of `text`. */ changes?: readonly { start: number; end: number }[] }
  | { type: "rows"; rows: { label: string; value: string }[]; count: string | null }
  | { type: "list"; items: ListItem[]; count: string | null }
  /** RT-08: the step's route, a logo with each name and how a tool was connected. */
  | { type: "route"; rows: RouteRow[]; count: string | null }
  | { type: "chips"; chips: string[]; count: string | null }
  | { type: "links"; items: ListItem[]; count: string | null };

export interface SectionDef {
  key: string;
  label: string;
  /** The modal's grey line under the label. */
  hint: string;
  required: boolean;
  /** WD-05: a label that depends on the tile ("Response summary" for a summary); absent: `label`. */
  labelOf?: (tile: DetailsView) => string;
  /** What the tile holds for this section, or null when it holds nothing. */
  read: (tile: DetailsView, build: BuildFacts) => SectionValue | null;
}

export interface ReadSection {
  key: string;
  label: string;
  value: SectionValue;
}

/* ── small readers ── */

type Raw = Record<string, unknown>;
const str = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const payloadOf = (tile: DetailsView): Raw => (tile.payload ?? {}) as Raw;
const noun = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
export const wordsCount = (n: number): string => noun(n, "word");

const nothing = (value: string | null | undefined): boolean => !value || !value.trim();

const prose = (text: string, count: string | null = null, extra: Partial<Extract<SectionValue, { type: "prose" }>> = {}): SectionValue | null => (nothing(text) ? null : { type: "prose", text: text.trim(), count, ...extra });
const rows = (pairs: readonly (readonly [string, string | null | undefined])[], count: string | null = null): SectionValue | null => {
  const kept = pairs.flatMap(([label, value]) => (nothing(value) ? [] : [{ label, value: (value as string).trim() }]));
  return kept.length === 0 ? null : { type: "rows", rows: kept, count };
};
const routeRows = (route: readonly RouteRow[]): SectionValue | null => (route.length === 0 ? null : { type: "route", rows: [...route], count: null });
const one = (label: string, value: string | null | undefined): SectionValue | null => rows([[label, value]]);
const chips = (items: readonly string[], count: string | null = null): SectionValue | null => {
  const kept = items.map((item) => item.trim()).filter(Boolean);
  return kept.length === 0 ? null : { type: "chips", chips: kept, count: count ?? noun(kept.length, "item") };
};

/** A line per entry, as a plain numbered list. */
const numbered = (lines: readonly string[], one_: string): SectionValue | null => {
  const kept = lines.map((line) => line.trim()).filter(Boolean);
  return kept.length === 0 ? null : { type: "list", items: kept.map((name, at) => ({ badge: String(at + 1), name })), count: noun(kept.length, one_) };
};

const refItem = (build: BuildFacts, id: string, fallback: string): ListItem => {
  const ref = build.ref(id);
  if (!ref) return { id, badge: null, name: fallback };
  // A tool is drawn as its mark in place of a number.
  return { id, badge: ref.number, name: ref.name, kind: ref.kind, value: ref.session, ...(ref.kind === "Tool" ? { tool: ref.name, kind: null } : null) };
};

/** The "Uses" rows: what the tile takes in. */
function usesOf(tile: DetailsView, build: BuildFacts): SectionValue | null {
  if (!("uses" in tile) || tile.uses.length === 0) return null;
  const items = tile.uses.map((row) => ({ ...refItem(build, row.use.node_id, row.label), ...(build.ref(row.use.node_id) ? (row.version ? { detail: row.version } : null) : { detail: [row.sub, row.version].filter(Boolean).join(" · ") }) }));
  return { type: "links", items, count: noun(items.length, "input") };
}

function outputsOf(tile: DetailsView, build: BuildFacts): SectionValue | null {
  const makes = "makes" in tile ? tile.makes : [];
  const rows = "goesInto" in tile ? tile.goesInto : "usedBy" in tile ? tile.usedBy : [];
  if (makes.length === 0 && rows.length === 0) return null;
  const goes = rows.map((row) => (row.id === "result" ? { badge: null, name: "Result" } : refItem(build, row.id, row.label)));
  // A file it makes has no tile behind it: its row is plain, as the Result's is.
  const made = makes.map((row, at) => ({ badge: build.ref(row.id)?.number ?? String(at + 1), name: row.name, kind: build.ref(row.id)?.kind ?? "File" }));
  return { type: "links", items: [...made, ...goes], count: noun(made.length + goes.length, "output") };
}

function modelRunOf(tile: DetailsView): SectionValue | null {
  if (tile.kind === "prompt") return tile.modelRun?.run ? one("How the model was set up", modelRunLine(tile.model ?? "", tile.modelRun.run)) : null;
  if (tile.kind === "agent" || tile.kind === "team") return tile.modelRun ? one("How the model was set up", modelRunLine(tile.model ?? "", tile.modelRun)) : null;
  return null;
}

/** Every tile that can run: its answer shape, helpers and so on come from `tile.runtime`. */
const runtimeReaders = {
  runsWhen: (tile: DetailsView): SectionValue | null => one("Only when", tile.runtime?.runsWhen?.currentLabel ?? null),
  helpers: (tile: DetailsView): SectionValue | null => {
    const helpers = tile.runtime?.agent?.helpers ?? [];
    return helpers.length === 0 ? null : { type: "list", items: helpers.map((helper, at) => ({ badge: String(at + 1), name: HELPER_JOB_LABEL[helper.job] ?? helper.job, detail: [helper.provider, helper.model].filter(Boolean).join(" · ") || null })), count: noun(helpers.length, "helper") };
  },
  definedIn: (tile: DetailsView): SectionValue | null => {
    const agent = tile.runtime?.agent;
    if (!agent) return null;
    return chips(agent.codeTiles.filter((entry) => agent.definedIn.includes(entry.id)).map((entry) => entry.label), "");
  },
  trace: (tile: DetailsView): SectionValue | null => one("Trace link", tile.runtime?.agent?.traceUrl),
  install: (tile: DetailsView): SectionValue | null => {
    const install = tile.runtime?.agent?.install ?? tile.runtime?.install;
    return nothing(install) ? null : { type: "prose", text: (install as string).trim(), count: null, code: true, copy: true };
  },
  shape: (tile: DetailsView): SectionValue | null => {
    const shape = tile.runtime?.shape?.shape;
    return shape ? rows([["How", SHAPE_HOW_LABEL[shape.how]], ["Where", shape.where], ["Schema", shape.schema ? "Written out" : null], ["Sample", shape.sample ? "Given" : null]]) : null;
  },
  buildCost: (tile: DetailsView): SectionValue | null => costRows(tile.runtime?.costs?.build ?? null),
  runCost: (tile: DetailsView): SectionValue | null => costRows(tile.runtime?.costs?.run ?? null),
} as const;

const money = (figures: { cost?: number; currency?: string }): string | null => (figures.cost === undefined ? null : `${figures.currency === "USD" ? "$" : "£"}${figures.cost.toLocaleString("en-GB")}`);

function costRows(figures: { ms?: number; tokensIn?: number; tokensOut?: number; cost?: number; currency?: string } | null): SectionValue | null {
  if (!figures) return null;
  return rows([
    ["Time", figures.ms !== undefined ? `${Math.round(figures.ms / 1000).toLocaleString("en-GB")} s` : null],
    ["Tokens in", figures.tokensIn !== undefined ? figures.tokensIn.toLocaleString("en-GB") : null],
    ["Tokens out", figures.tokensOut !== undefined ? figures.tokensOut.toLocaleString("en-GB") : null],
    ["Cost", money(figures)],
  ]);
}

/* ── the words each section uses (the modals' own) ── */

const S = (key: string, label: string, hint: string, read: SectionDef["read"], required = false): SectionDef => ({ key, label, hint, required, read });

const RUNTIME = {
  runsWhen: S("runsWhen", "Only when", "Only when a decision above it went a certain way", runtimeReaders.runsWhen),
  helpers: S("helpers", HELPERS_LABEL, "Models that summarise history or extract fields", runtimeReaders.helpers),
  definedIn: S("definedIn", "Defined in", "", runtimeReaders.definedIn),
  trace: S("trace", "Trace link", "https only", runtimeReaders.trace),
  install: S("install", "How to install", "As typed", runtimeReaders.install),
  shape: S("shape", "Answer shape", "How the answer was constrained, and the schema", runtimeReaders.shape),
  buildCost: S("buildCost", "Build cost", "Time, tokens and cost of making it", runtimeReaders.buildCost),
  runCost: S("runCost", "Ongoing cost", "Time, tokens and cost of each use", runtimeReaders.runCost),
} as const;

/* WD-04: Details reads the same two sections as the window: Inputs (the tile's top tabs) and Outputs (its bottom tabs), where a
   file it makes and a step that takes it in are both outputs. No "Uses", "Makes" or "Used by". */
const USES = S("uses", "Inputs", "", usesOf);
const OUTPUTS = S("outputs", "Outputs", "", outputsOf);
const MODEL_RUN = S("modelRun", "How the model was set up", "Where the model was hosted, and its size", (tile) => modelRunOf(tile));

const textOf = (tile: DetailsView): string => ("text" in tile ? tile.text : "");

const PROMPT: readonly SectionDef[] = [
  USES,
  S("prompt", "Prompt", "What you sent to the model", (tile) => (tile.kind === "prompt" ? prose(tile.text, wordsCount(tile.words), { copy: true, ...(tile.changes?.length ? { changes: tile.changes } : null) }) : null), true),
  {
    ...S("response", REPLY_KIND_COPY.response, "What came back", (tile) => {
      const reply = str(payloadOf(tile).reply);
      return prose(reply, wordsCount(wordCount(reply)), { muted: true });
    }),
    /* WD-05: a summary is named for what it is, so no reader takes it for the model's words. */
    labelOf: (tile) => replyLabelOf(replyKindOf(payloadOf(tile).reply_kind)),
  },
  OUTPUTS,
  S("model", ROUTE_VIEW_COPY.label, "The harness, the tools and the models it went through", (tile) => (tile.kind !== "prompt" ? null : tile.route ? routeRows(tile.route) : tile.typed ? one("Model", tile.model) : null)),
  MODEL_RUN,
  S("settings", "Model settings", "", (tile) => {
    const settings = settingsOf(payloadOf(tile).settings);
    return settings ? rows([["Model", settings.model ? modelLabel(settings.model) : null], ["Reasoning effort", settings.effort !== "default" ? EFFORT_LABEL[settings.effort] : null], ["Custom instructions", settings.instructions]]) : null;
  }),
  S("variables", "Variables", "Format: {company name}", (tile) => {
    const names = variableNamesIn(textOf(tile));
    if (names.length === 0) return null;
    const saved = variablesOf(payloadOf(tile).variables);
    return { type: "rows", rows: names.map((name) => ({ label: `{${name}}`, value: saved.find((entry) => entry.name === name)?.description || "No description" })), count: `${noun(names.length, "word")} a copier replaces` };
  }),
  RUNTIME.shape,
  RUNTIME.buildCost,
];

const MANUAL: readonly SectionDef[] = [
  S("where", "Where", "App or website, terminal, phone, in person, other website", (tile) => (tile.kind === "manual" ? one("Tool", tile.tool) : null), true),
  S("done", "What was done", "Up to twelve lines", (tile) => {
    if (tile.kind !== "manual") return null;
    const lines = tile.text.split(/\r?\n/).filter((line) => line.trim());
    return numbered(lines, "line");
  }, true),
  S("picture", "Picture", "", (tile) => (tile.kind === "manual" && tile.picture ? { type: "list", items: [{ badge: "1", name: tile.picture.name }], count: noun(1, "picture") } : null)),
  USES,
  OUTPUTS,
  RUNTIME.buildCost,
];

const CODE: readonly SectionDef[] = [
  S("code", "Code", "Source code as used", (tile) => (tile.kind === "code" ? prose(tile.source, noun(tile.lines, "line"), { copy: true, code: true }) : null), true),
  S("filename", "File path", "", (tile) => (tile.kind === "code" ? one("File path", tile.filename) : null)),
  // WD-14 (Decision 21): harness, model and prompt come from where the code sits, so "Generated with" is gone; Made by and Versions come in.
  S("madeBy", "Came back from", "The step that made this code", (tile) => (tile.kind === "code" && tile.inside?.role === "made" && tile.inside.ownerNumber ? rows([["Came back from", `Step ${tile.inside.ownerNumber}`]]) : null)),
  S("versions", "Versions", "This file in earlier steps", (tile) => {
    if (tile.kind !== "code" || !tile.inside?.earlier) return null;
    const { earlier, version, name } = tile.inside;
    return { type: "list", items: [{ badge: String(earlier.version), name: earlier.name, detail: earlier.stepNumber ? `From Step ${earlier.stepNumber}` : null }, { badge: String(version), name, detail: "This one" }], count: noun(2, "version") };
  }),
  USES,
  OUTPUTS,
  RUNTIME.runsWhen,
  RUNTIME.install,
  RUNTIME.buildCost,
  RUNTIME.runCost,
];

const CHECK: readonly SectionDef[] = [
  S("tested", "Test description", "What the check tests", (tile) => (tile.kind === "check" ? prose(tile.check.tested) : null), true),
  S("passing", "Pass criteria", "What counts as passing", (tile) => (tile.kind === "check" ? prose(tile.check.passing) : null)),
  S("runs", "Met and total", "", (tile) => {
    if (tile.kind !== "check") return null;
    const runs = tile.check.runs ?? [];
    if (runs.length > 0) return { type: "list", items: runs.map((run, at) => ({ badge: String(at + 1), name: metLine(run.passed, run.total), detail: run.at ?? null })), count: noun(runs.length, "round") };
    return tile.check.passed !== null && tile.check.total !== null ? rows([["Met", `${tile.check.passed} of ${tile.check.total}`]]) : null;
  }),
  S("cases", "Test cases", "Input, expected output, actual output", (tile) => {
    if (tile.kind !== "check") return null;
    const cases = tile.check.caseList ?? [];
    return cases.length === 0 ? null : { type: "list", items: cases.map((entry, at) => ({ badge: String(at + 1), name: entry.input || `Case ${at + 1}`, detail: entry.expected || null, value: entry.passed === true ? "Met" : entry.passed === false ? "Not met" : null })), count: noun(cases.length, "test case") };
  }),
  S("failed", "Failure notes", "What failed and what changed", (tile) => (tile.kind === "check" ? prose(tile.check.onFail ?? "") : null)),
  S("lastRun", "Date tested", "", (tile) => (tile.kind === "check" ? one("Date tested", tile.check.runAt) : null)),
  S("method", "Test method", "Manual, automated, test suite, peer review, comparison", (tile) => {
    const method = checkExtrasOf(payloadOf(tile)).method;
    return method ? one("Test method", CHECK_METHOD_LABEL[method]) : null;
  }),
  S("reviewer", "Reviewer", "Builder, user, client or a model", (tile) => {
    const reviewer = checkReviewerText(checkExtrasOf(payloadOf(tile)));
    return reviewer ? one("Reviewer", reviewer) : null;
  }),
  S("scoring", "Scoring method", "Pass or fail, metric vs target, rating, A/B", (tile) => {
    const scoring = checkExtrasOf(payloadOf(tile)).scoring;
    return scoring ? rows([["Scoring", SCORING_LABEL[scoring.how]], ["Target", scoring.how === "metric" ? scoring.target : null]]) : null;
  }),
  S("modelTested", "Model tested", "", (tile) => {
    const tested = checkExtrasOf(payloadOf(tile)).modelTested;
    return tested ? rows([["Model", tested.model ? modelLabel(tested.model) : null], ["Version", tested.version]]) : null;
  }),
  S("evidence", "Where to see it", "Log, screenshot or link", (tile) => {
    const evidence = checkExtrasOf(payloadOf(tile)).evidence;
    if (!evidence) return rows([["Output", STATED_NO_ARTEFACT]]);
    return rows([["Kind", evidence.kind ? EVIDENCE_KIND_LABEL[evidence.kind] : null], ["File", evidence.mediaId ? (evidence.name ?? "A file") : null], ["Link", evidence.url], ["Measured", evidence.measurement ? `${evidence.measurement.metric} · ${measurementLine(evidence.measurement)}` : null], ["Output", evidence.text ? "Pasted output" : null]]);
  }),
  USES,
  OUTPUTS,
];

const DECISION: readonly SectionDef[] = [
  S("questions", "Questions", "What the decision asks, and how it is answered", (tile) => {
    if (tile.kind !== "decision") return null;
    const questions = tile.draft.questions.filter((question) => question.id.trim());
    return questions.length === 0 ? null : { type: "list", items: questions.map((question, at) => ({ badge: String(at + 1), name: question.id, detail: QUESTION_TYPE_LABEL[question.type] ?? question.type })), count: noun(questions.length, "question") };
  }, true),
  S("provider", "Model or service", "The model or service the application asks", (tile) => (tile.kind === "decision" ? one("Model or service", tile.draft.provider ? (toolName(tile.draft.provider) ?? tile.draft.provider) : null) : null), true),
  S("version", "Version", "The version of the model or service", (tile) => (tile.kind === "decision" ? one("Version", tile.draft.model) : null)),
  S("invocation", "Invocation", "Direct, or through an adapter", (tile) => (tile.kind === "decision" && tile.draft.provider ? one("Invocation", tile.draft.via === "adapter" ? "Through an adapter" : "Direct") : null)),
  S("callingCode", "Calling code", "Code step that sends the request", (tile) => {
    if (tile.kind !== "decision") return null;
    return chips(tile.draft.calledFrom.map((id) => tile.codeTiles.find((code) => code.id === id)?.label ?? id), "");
  }),
  S("input", "Input", "Another step's output, or sample text", (tile) => {
    if (tile.kind !== "decision") return null;
    const draft = tile.draft;
    return draft.reads === "step" ? one("Another step's output", tile.stepChoices.find((step) => step.id === draft.stateFrom)?.label) : prose(draft.stateSample, null);
  }),
  S("recorded", "Recorded answer", "One real answer", (tile) => {
    if (tile.kind !== "decision") return null;
    const answers = Object.entries(tile.draft.answer).filter(([, answer]) => answer.value.trim());
    return answers.length === 0 ? null : { type: "rows", rows: answers.map(([id, answer]) => ({ label: id, value: answer.sure ? `${answer.value} · ${answer.sure}%` : answer.value })), count: null };
  }),
  S("install", "Installation command", "As typed", (tile) => (tile.kind === "decision" ? prose(tile.draft.install, null, { code: true, copy: true }) : null)),
  S("examples", "Examples", "Real inputs and their outputs", (tile) => {
    if (tile.kind !== "decision") return null;
    const examples = tile.draft.examples ?? [];
    return examples.length === 0 ? null : { type: "list", items: examples.map((example, at) => ({ badge: String(at + 1), name: example.input })), count: noun(examples.length, "example") };
  }),
  S("lowConfidence", "Low-confidence handling", "Threshold or escalation", (tile) => {
    if (tile.kind !== "decision") return null;
    const low = tile.draft.lowConfidence;
    return low.mode === "threshold" && low.threshold.trim() ? one("Confidence threshold", low.threshold) : low.mode === "escalate" ? one("Low confidence", "Escalate to a person") : null;
  }),
  RUNTIME.runsWhen,
  RUNTIME.buildCost,
  RUNTIME.runCost,
];

const FILE: readonly SectionDef[] = [
  /* UX-02 P9: a file's type, and for a File step tile where it stands: in the List, and on the published page. Read from the file,
     never asked for, so neither is named as not set. */
  /* F46: one section headed File: its type, its size and who added it. */
  S("file", "File", "", (tile) => (tile.kind === "file" ? rows([["Type", tile.type], ["Size", tile.size], ["Added by", tile.from]]) : null)),
  S("place", "In the build", "", (tile) => (tile.kind === "file" && tile.place ? rows([["Session", `Session ${tile.place.session}`], ["On the posted page", `Step ${tile.place.step} · File`]]) : null)),
  S("outputs", "Outputs", "The steps that take it in", outputsOf),
];

/** AG-06: the parts of a connection its choice does not already say. */
function partRows(payload: Record<string, unknown>): [string, string | null][] {
  const parts = storedPartsOf(payload);
  const fills = partsOf({ ...payload, called_as: null, through: null, ran_at: null, signed_in_with: null });
  const more = (key: (typeof PART_KEYS)[number]) => JSON.stringify(parts[key]) !== JSON.stringify(fills[key]);
  return [
    [PARTS_COPY.called_as, parts.called_as && more("called_as") ? CALLED_AS_LABEL[parts.called_as] : null],
    [PARTS_COPY.through, parts.through && more("through") ? throughLabel(parts.through) : null],
    [PARTS_COPY.ran_at, parts.ran_at && more("ran_at") ? RAN_AT_LABEL[parts.ran_at] : null],
    [PARTS_COPY.signed_in_with, parts.signed_in_with && more("signed_in_with") ? SIGNED_IN_LABEL[parts.signed_in_with] : null],
  ];
}

const TOOL: readonly SectionDef[] = [
  S("tool", "Tool", "External app the model used", (tile) => {
    if (tile.kind !== "tool") return null;
    // RT-03: a tool the registry doesn't list says its link, and who made it when it is a server.
    const custom = customEntryOf(payloadOf(tile).service);
    if (!custom?.link && !custom?.made_by) return one("Tool", tile.service);
    return rows([["Tool", tile.service], ["Link", custom.link ?? null], ["Made by", custom.made_by === "maker" ? "The app's maker" : custom.made_by === "other" ? "Someone else" : null]]);
  }, true),
  S("connected", "Connection method", "MCP server, native integration, custom code and 5 more", (tile) => {
    if (tile.kind !== "tool" || !tile.connection) return null;
    return rows([["Connection method", CONNECTION_LABEL[tile.connection]], ["Where it ran", tile.connection === "mcp" ? (tile.runsAt === "web" ? "Remote (HTTP)" : tile.runsAt === "local" ? "Local (stdio)" : null) : null], ...partRows(payloadOf(tile))]);
  }),
  S("did", "Actions performed", "", (tile) => (tile.kind === "tool" ? prose(tile.scopes) : null)),
  S("permissions", "Permissions", "Read only or read and write, and whose account", (tile) => {
    // SW-07 P1: through the one mapping: a stored `delegated` reads Read and write · The builder's own account.
    const line = toolAccessLine(toolAccessOf(payloadOf(tile)));
    return line ? one("Permissions", line) : null;
  }),
  S("plan", "Required plan", "Free or plan name", (tile) => one("Required plan", toolExtrasOf(payloadOf(tile)).plan)),
  S("setup", "Setup steps", "", (tile) => numbered(toolExtrasOf(payloadOf(tile)).setup ?? [], "step")),
  S("alternatives", "Alternatives", "Apps that do the same job", (tile) => chips(toolExtrasOf(payloadOf(tile)).alternatives ?? [], noun((toolExtrasOf(payloadOf(tile)).alternatives ?? []).length, "app"))),
  S("toolsUsed", "Tools it used", "The tools it was seen calling", (tile) => (tile.kind === "tool" && (tile.toolsUsed ?? []).length > 0 ? { type: "list", items: (tile.toolsUsed ?? []).map((used, at) => ({ badge: String(at + 1), name: used.name, value: String(used.count) })), count: noun(tile.toolsUsed?.length ?? 0, "tool") } : null)),
  S("outputs", "Outputs", "The steps that take it in", outputsOf),
  RUNTIME.runsWhen,
  RUNTIME.runCost,
];

const AGENT_SECTIONS = (team: boolean): readonly SectionDef[] => [
  {
    ...S("model", team ? "Team" : "Models", team ? "" : "The main model, and up to three more with their roles", (tile) => {
    if (tile.kind !== "agent" && tile.kind !== "team") return null;
    if (tile.route) return routeRows(tile.route);
    if (tile.kind === "agent" && tile.setup) {
      return rows([[HARNESS_COPY.label, tile.setup.harness ? (toolName(tile.setup.harness) ?? tile.setup.harness) : tile.setup.builtInCode ? HARNESS_COPY.builtInCode : HARNESS_COPY.notSaid], ...tile.setup.models.map((row, at) => [at === 0 ? "Model" : `Model ${at + 1}`, `${row.model ? modelLabel(row.model) : ""} · ${row.role}`] as const)]);
    }
    return rows([["In", tile.parent], ["Model", tile.model]]);
    }, !team),
    labelOf: (tile) => ((tile.kind === "agent" && tile.route) ? ROUTE_VIEW_COPY.label : team ? "Team" : "Models"),
  },
  S("instructions", "System instructions", "", (tile) => (tile.kind === "agent" ? prose(tile.instructions, wordsCount(tile.instructions.split(/\s+/).filter(Boolean).length)) : null)),
  S("tools", "Available tools", "Apps the agent can call", (tile) => {
    if (tile.kind !== "agent") return null;
    // AG-03: its harness's own tools first; they are no app of the build.
    // AG-06: said by their plain categories, with what it was recorded using; the native names stay in its window and its calls.
    const payload = payloadOf(tile);
    const file = agentFileOf(payload);
    const harness = toolFor(tile.setup?.harness)?.id ?? (file ? TOOL_OF_FORMAT[file.format] : null) ?? null;
    const own = categoriesOf(harness, [...builtInToolsOf(payload), ...toolUsesOf(payload.tools_used).map((use) => use.name)]);
    const apps = tile.setup?.tools ?? [];
    return chips([...own, ...apps], [own.length > 0 ? TOOLS_USED_COPY.builtIn : null, apps.length > 0 || own.length === 0 ? noun(apps.length, "app") : null].filter(Boolean).join(" · "));
  }),
  // SW-07 P4: in the Agent progression's words, read through `agentBehaviourOf`; an old agent that ran once when asked says nothing.
  S("starts", "When it starts", "", (tile) => {
    if (tile.kind !== "agent" && tile.kind !== "team") return null;
    const payload = payloadOf(tile);
    // SW-07a P1: an agent inside a team says the team's answer for each it has not made its own.
    const team = tile.kind === "agent" ? tile.teamBehaviour?.behaviour : undefined;
    const said = hasBehaviourKeys(payload)
      ? behaviourLabel(team ? mergeBehaviour(agentBehaviourOf(payload), team, ownedOf(payload)) : agentBehaviourOf(payload))
      : tile.runs && tile.runs.how !== "once" ? behaviourLabel(behaviourFromRuns(tile.runs)) : "";
    return one("When it starts", [said, countSaid("limit", atOnceLimitOf(payload.at_once_limit))].filter(Boolean).join(" · ") || null);
  }),
  S("memory", "Memory", "Kept between sessions, and where", (tile) => (tile.kind === "agent" ? rows([["What it remembers", tile.setup?.memory], ["How it tidies", tile.memoryTidy], ["Changes each round", tile.changesEachRound]]) : null)),
  MODEL_RUN,
  RUNTIME.helpers,
  S("limits", "Other limits", "What the numbered limits do not say, such as what it must not do. One per line.", (tile) => numbered(agentExtrasOf(payloadOf(tile)).limits ?? [], "limit")),
  S("output", "Output and destination", "Format and destination", (tile) => prose(agentExtrasOf(payloadOf(tile)).output ?? "")),
  S("sample", "Sample transcript", "Transcript or trace of one session", (tile) => prose(agentExtrasOf(payloadOf(tile)).sample ?? "", null, { code: true, copy: true })),
  S("pattern", TOGETHER_LABEL, "One after another, assigned by a coordinator, in parallel, reviewed or in one conversation", (tile) => {
    const pattern = patternOf(payloadOf(tile).pattern);
    return team && pattern ? one("Pattern", AGENT_PATTERN_LABEL[pattern]) : null;
  }),
  S("inside", "Inside", "The prompts or agents it holds", (tile) => {
    if (tile.kind !== "agent" && tile.kind !== "team") return null;
    return tile.insideRows.length === 0 ? null : { type: "links", items: tile.insideRows.map((row) => ({ id: row.id, badge: row.label.split(" · ")[0] ?? null, name: row.label.split(" · ").slice(1).join(" · ") || row.label })), count: tile.inside };
  }),
  USES,
  OUTPUTS,
  /* AG-02: the step's note: the builder's description, and what one run did differently from the agent's setup. */
  S("stepNote", "Note", "The builder's own words about the step", (tile) => (tile.kind === "agent" ? prose(tile.note ?? "") : null)),
  RUNTIME.runsWhen,
  ...(team ? [] : [RUNTIME.definedIn, RUNTIME.trace, RUNTIME.install, RUNTIME.shape]),
  RUNTIME.buildCost,
  RUNTIME.runCost,
];

const RESULT: readonly SectionDef[] = [
  S("summary", "Summary", "What the result is", (tile) => (tile.kind === "result" ? prose(tile.summary) : null)),
  S("url", "URL", "Where to see it", (tile) => (tile.kind === "result" ? one("URL", tile.url) : null)),
  S("outputType", "Output type", "A link, a picture, a file or a trained model", (tile) => {
    if (tile.kind !== "result") return null;
    const label = { link: "Link", picture: "Image or video", file: "File", "trained-model": "Model" } as const;
    return one("Output type", label[tile.what ?? (tile.pictures.length > 0 ? "picture" : "link")]);
  }, true),
  S("baseModel", "Base model", "The model it was trained from", (tile) => (tile.kind === "result" && tile.trained ? one("Base model", tile.trained.baseModel ? modelLabel(tile.trained.baseModel) : null) : null)),
  S("method", "Training method", "How the model was trained", (tile) => (tile.kind === "result" && tile.trained ? one("Training method", tile.trained.method) : null)),
  S("caption", "Caption", "One line", (tile) => one("Caption", str(payloadOf(tile).caption))),
  S("pictures", "Images and videos", "Pictures kept with the result", (tile) => (tile.kind === "result" && tile.pictures.length > 0 ? { type: "list", items: tile.pictures.map((picture, at) => ({ id: picture.id, badge: String(at + 1), name: picture.name })), count: noun(tile.pictures.length, "file") } : null)),
  S("trainedOn", "Trained on", "The ratings or examples it learned from", (tile) => {
    if (tile.kind !== "result" || !tile.trained?.trainedOn) return null;
    const on = tile.trained.trainedOn;
    return { type: "list", items: [{ id: on.id, badge: "1", name: on.name, value: on.rows ? `${on.rows.toLocaleString("en-GB")} rows` : null }], count: null };
  }),
];

const SYSTEM_PROMPT: readonly SectionDef[] = [
  S("text", "Text", "The instructions", (tile) => (tile.kind === "system_prompt" ? prose(systemPromptOf(tile.payload).text, wordsCount(systemPromptOf(tile.payload).text.split(/\s+/).filter(Boolean).length), { copy: true }) : null), true),
  S("name", "Name", "What this system prompt is called", (tile) => (tile.kind === "system_prompt" ? one("Name", tile.title ?? tile.defaultTitle) : null), true),
  S("appliesTo", "Applies to", "All prompts, this session or selected prompts", (tile) => {
    if (tile.kind !== "system_prompt") return null;
    const scope = scopeOf(tile.payload.scope);
    return one("Applies to", scope.kind === "all" ? "All prompts" : scope.kind === "session" ? "This session" : `Selected prompts · ${scope.ids.length}`);
  }, true),
  S("model", "Model", "", (tile) => one("Model", labelOf(payloadOf(tile).model) ? modelLabel(labelOf(payloadOf(tile).model) as string) : null)),
  S("version", "Version", "Version or date", (tile) => (tile.kind === "system_prompt" ? one("Version", systemPromptOf(tile.payload).version) : null)),
  S("variables", "Variables", "The {names} written in the text, each with a line about it", (tile) => {
    if (tile.kind !== "system_prompt") return null;
    const names = variableNamesIn(systemPromptOf(tile.payload).text);
    if (names.length === 0) return null;
    const saved = variablesOf(tile.payload.variables);
    return { type: "rows", rows: names.map((name) => ({ label: `{${name}}`, value: saved.find((entry) => entry.name === name)?.description || "No description" })), count: `${noun(names.length, "word")} a copier replaces` };
  }),
  USES,
  OUTPUTS,
];

/** SV-29 P2: a Retrieval tile's sections, with the words of its window. */
const RETRIEVAL: readonly SectionDef[] = [
  S("corpus", RETRIEVAL_COPY.corpus, "", (tile) => (tile.kind === "retrieval" ? one(RETRIEVAL_COPY.corpus, corpusText({ corpus: retrievalOf(tile.payload).corpus })) : null), true),
  S("embedding_model", RETRIEVAL_COPY.embeddingModel, "", (tile) => (tile.kind === "retrieval" ? one(RETRIEVAL_COPY.embeddingModel, retrievalOf(tile.payload).embeddingModel) : null)),
  S("index", RETRIEVAL_COPY.index, "", (tile) => (tile.kind === "retrieval" ? one(RETRIEVAL_COPY.index, toolName(retrievalOf(tile.payload).index ?? "") ?? retrievalOf(tile.payload).index) : null)),
  S("name", "Name", "What this search is called", (tile) => (tile.kind === "retrieval" ? one("Name", tile.title) : null)),
  S("corpus_size", RETRIEVAL_COPY.corpusSize, "", (tile) => {
    if (tile.kind !== "retrieval") return null;
    const size = retrievalOf(tile.payload).corpusSize;
    return size === undefined ? null : one(RETRIEVAL_COPY.corpusSize, size.toLocaleString("en-GB"));
  }),
  S("query", RETRIEVAL_COPY.query, "", (tile) => (tile.kind === "retrieval" ? one(RETRIEVAL_COPY.query, retrievalOf(tile.payload).query) : null)),
  S("k", RETRIEVAL_COPY.k, "", (tile) => {
    if (tile.kind !== "retrieval") return null;
    const k = retrievalOf(tile.payload).k;
    return k === undefined ? null : one(RETRIEVAL_COPY.k, `top ${k.toLocaleString("en-GB")}`);
  }),
  S("recall", RETRIEVAL_COPY.recall, "Share of test items whose answer is in the top k", (tile) => {
    if (tile.kind !== "retrieval") return null;
    const facts = retrievalOf(tile.payload);
    return facts.recall.length === 0 ? null : rows([[RETRIEVAL_COPY.recall, recallText(facts.recall)], ["Where it came from", recallSource(facts.recall)]]);
  }),
  S("hybrid", RETRIEVAL_COPY.hybrid, "", (tile) => (tile.kind === "retrieval" && retrievalOf(tile.payload).hybrid ? one(RETRIEVAL_COPY.hybrid, "Yes") : null)),
  USES,
  OUTPUTS,
];

/** WD-08: Details reads a dataset as the reader's window does (`datasetReaderOf`): the line, the gaps, what it is, structure, sample, rebuild rows. */
const readerOf = (tile: DetailsView) => (tile.kind === "dataset" ? datasetReaderOf(datasetOf(tile.payload)) : null);

const DATASET: readonly SectionDef[] = [
  S("summary", "Summary", "Role, size and access", (tile) => one("Summary", readerOf(tile)?.line)),
  S("gaps", "Gaps", "What a rebuilder cannot find here", (tile) => prose(readerOf(tile)?.gaps ?? "", null, { muted: true })),
  S("description", DATASET_READER_COPY.what, "What it holds", (tile) => (tile.kind === "dataset" ? prose(datasetOf(tile.payload).description) : null), true),
  S("structure", DATASET_READER_COPY.structure, "Format, size and fields", (tile) => {
    const model = readerOf(tile);
    return model ? rows([["Structure", model.summary], ...model.fields.names.map((name, at): [string, string] => [name, model.fields.types[at] ?? ""])]) : null;
  }),
  S("sample", "Sample records", "5 max, one per line", (tile) => {
    const model = readerOf(tile);
    if (!model) return null;
    return model.sample ? numbered(model.sample, "record") : model.sampleHidden ? prose(DATASET_READER_COPY.sampleHidden, null, { muted: true }) : null;
  }),
  S("rebuild", DATASET_READER_COPY.rebuild, "Version, preparation, access, terms and known gaps", (tile) => {
    const model = readerOf(tile);
    return model ? rows(model.rows.map((row): [string, string] => [row.label, row.value])) : null;
  }),
  USES,
  OUTPUTS,
];

const REPO: readonly SectionDef[] = [
  S("url", "Repository URL", "The address of the repository", (tile) => (tile.kind === "repo" ? one("Repository URL", repoOf(tile.payload)?.url) : null), true),
  S("ownership", "Ownership", "Created by you, owned by you or a third party's", (tile) => {
    if (tile.kind !== "repo") return null;
    const ownership = repoOf(tile.payload)?.ownership;
    return ownership ? one("Ownership", REPO_OWNERSHIP_LABEL[ownership]) : null;
  }, true),
  S("description", "Description", "What the repository is for", (tile) => (tile.kind === "repo" ? prose(repoOf(tile.payload)?.description ?? "") : null)),
  S("thirdParty", "Third-party repository", "Who wrote it, and how it was used", (tile) => {
    if (tile.kind !== "repo") return null;
    const facts = repoOf(tile.payload);
    return facts?.ownership === "third_party" ? rows([["Author", facts.author], ["Usage", facts.usage.map((use) => REPO_USAGE_LABEL[use]).join(", ")]]) : null;
  }),
  S("own", "Yours", "Visibility, the tool that generated it, and where it is deployed", (tile) => {
    if (tile.kind !== "repo") return null;
    const facts = repoOf(tile.payload);
    return facts && (facts.ownership === "created" || facts.ownership === "owned")
      ? rows([["Visibility", facts.visibility === "public" ? "Public" : facts.visibility === "private" ? "Private" : null], ["Generated with", facts.generatedWith ? (toolName(facts.generatedWith) ?? facts.generatedWith) : null], ["Deployed URL", facts.deployedUrl]])
      : null;
  }),
  S("retrieved", "Retrieved from GitHub", "What GitHub said when the address was entered", (tile) => {
    if (tile.kind !== "repo") return null;
    const fetched = repoOf(tile.payload)?.fetched;
    return fetched?.fetchedAt ? rows([["Primary language", fetched.language], ["Licence", fetched.licenceName ?? fetched.licenceSpdx]]) : null;
  }),
  S("pinned", "Pinned version", "Branch, tag or commit", (tile) => {
    if (tile.kind !== "repo") return null;
    const pin = repoOf(tile.payload)?.pin;
    return pin ? one("Pinned version", `${REPO_PIN_LABEL[pin.kind]} ${pin.value}`) : null;
  }),
  S("path", "Path", "Folder or file, if only part was used", (tile) => (tile.kind === "repo" ? one("Path", repoOf(tile.payload)?.path) : null)),
  S("modifications", "Modifications", "Changes from the original", (tile) => (tile.kind === "repo" ? prose(repoOf(tile.payload)?.modifications ?? "") : null)),
  S("keyFiles", "Key files", "README, CLAUDE.md, agent configuration, skills folder", (tile) => (tile.kind === "repo" ? chips(repoOf(tile.payload)?.keyFiles ?? [], noun(repoOf(tile.payload)?.keyFiles.length ?? 0, "file")) : null)),
  S("run", "How to use it", "Clone, dependencies, start command, environment variable names", (tile) => (tile.kind === "repo" ? numbered(repoOf(tile.payload)?.run ?? [], "command") : null)),
  USES,
  OUTPUTS,
];

const SESSION: readonly SectionDef[] = [
  S("app", "Harness and model", "The harness the session ran in, and the model", (tile) => (tile.kind === "session" ? rows([[HARNESS_COPY.label, tile.tool], ["Model", tile.model ? modelLabel(tile.model) : null]]) : null), true),
  S("date", "Date", "The day the session ran", (tile) => (tile.kind === "session" ? one("Date", tile.date) : null)),
  S("goal", "Worked until", "A condition, and how many turns at most", (tile) => (tile.kind === "session" && tile.goal ? one("Worked until", goalLine(tile.goal).replace(/^Worked until /, "")) : null)),
  S("extras", "Cost and tokens", "What it cost, how many tokens, whether it ran in the background", (tile) => {
    if (tile.kind !== "session") return null;
    const extras = tile.extras ?? {};
    return rows([["Cost", extras.cost !== undefined ? `about ${money(extras)}` : null], ["Tokens", extras.tokens !== undefined ? extras.tokens.toLocaleString("en-GB") : null], ["Background", extras.background ? "Ran in the background" : null]]);
  }),
  S("started", "Started with", "The command that opened the session", (tile) => (tile.kind === "session" ? prose(tile.extras?.startedWith ?? "", null, { code: true, copy: true }) : null)),
  S("own", "Own copy of the code", "The branch or folder it worked in, and how it was kept apart", (tile) => (tile.kind === "session" ? rows([[SESSION_READER_COPY.ownCopy, tile.extras?.ownCopy], [SESSION_READER_COPY.isolation, isolationOf(tile.extras ?? {})]]) : null)),
  S("together", "At the same time as", "The sessions it ran beside", (tile) => {
    if (tile.kind !== "session") return null;
    const keys = tile.extras?.parallelWith ?? [];
    const names = keys.map((key) => tile.others?.find((other) => other.key === key)?.label).filter((label): label is string => Boolean(label));
    return chips(names, noun(names.length, "session"));
  }),
  S("setup", "Setup", "What the AI was given before the first prompt", (tile) => {
    if (tile.kind !== "session") return null;
    const setup = tile.setup ?? [];
    return setup.length === 0 ? null : { type: "list", items: setup.map((entry, at) => ({ id: entry.id, badge: String(at + 1), name: entry.name, kind: entry.kind, value: entry.notShared ? "Not shared" : null })), count: noun(setup.length, "application") };
  }),
  S("prompts", "Prompts shared", "The session's prompts that are in the build", (tile) => {
    if (tile.kind !== "session") return null;
    const shared = tile.checklist.filter((row) => row.stepId !== null);
    return shared.length === 0 ? null : { type: "list", items: shared.map((row) => ({ id: row.stepId ?? undefined, badge: String(row.ordinal + 1), name: row.label })), count: tile.total === null ? String(tile.inBuild) : `${tile.inBuild} of ${tile.total}` };
  }),
  /* SW-11a: the builder's own words about the session, the last section. A posted build is shared work and the Post step says anyone can read it. */
  S("note", "Note", "The builder's own words about the session", (tile) => (tile.kind === "session" ? prose(tile.extras?.note ?? "", null) : null)),
];

/** TR-10 Part 3: a command or a text a step brought back: its facts, its words, its address. What a command printed is in its window. */
const MADE_PIECE = (command: boolean): readonly SectionDef[] => [
  S("facts", COMMAND_COPY.facts, "Where it came from", (tile) => (tile.kind === "command" || tile.kind === "text" ? rows(tile.facts) : null)),
  S("words", command ? COMMAND_COPY.command : TEXT_COPY.text, command ? "What was sent to the terminal" : "What it said", (tile) => (tile.kind === "command" || tile.kind === "text" ? prose(tile.words, null, { copy: true, ...(command ? { code: true } : null) }) : null), true),
  S("address", "Address", "The id never changes. Only the number does.", (tile) => (tile.kind === "command" || tile.kind === "text" ? prose(`#node-${tile.id}`, null, { copy: true, muted: true }) : null)),
];

const BY_KIND: Record<TileKind, readonly SectionDef[]> = {
  prompt: PROMPT,
  manual: MANUAL,
  code: CODE,
  check: CHECK,
  decision: DECISION,
  file: FILE,
  tool: TOOL,
  agent: AGENT_SECTIONS(false),
  team: AGENT_SECTIONS(true),
  result: RESULT,
  system_prompt: SYSTEM_PROMPT,
  dataset: DATASET,
  retrieval: RETRIEVAL,
  repo: REPO,
  session: SESSION,
  command: MADE_PIECE(true),
  text: MADE_PIECE(false),
};

export const TILE_KINDS = Object.keys(BY_KIND) as TileKind[];

/** The modal's sections for a kind of tile, in the modal's order. */
export function sectionsOf(kind: TileKind): readonly SectionDef[] {
  return BY_KIND[kind];
}

/** UX-02 P9: sections read from the tile, not asked for: never named as not set. */
const READ_ONLY = new Set(["file", "place", "stepNote"]);

/** AG-04: the section that says each of an agent's or a team's answers, for one answered with a state in place of a value. */
const STATED_SECTION: Partial<Record<string, AgentStated | TeamStated>> = { model: "where", instructions: "instructions", tools: "tools", starts: "starts", memory: "memory", output: "output", pattern: "pattern" };
const statedSection = (tile: DetailsView, key: string, label: string): SectionValue | null => {
  if (tile.kind !== "agent" && tile.kind !== "team") return null;
  const question = STATED_SECTION[key];
  // A team's first section is where it is, not its model.
  const state = question && !(tile.kind === "team" && question === "where") ? answerStatesOf(payloadOf(tile))[question] : undefined;
  return state && hidesValue(state) ? one(label, ANSWER_COPY.state[state]) : null;
};

/** What a tile holds, section by section, in order; an empty section is left out and named in `notSet`. */
export function readSections(tile: DetailsView, build: BuildFacts): { sections: ReadSection[]; notSet: string[] } {
  const sections: ReadSection[] = [];
  const notSet: string[] = [];
  for (const def of sectionsOf(tile.kind)) {
    const value = statedSection(tile, def.key, def.label) ?? def.read(tile, build);
    if (value) sections.push({ key: def.key, label: def.labelOf?.(tile) ?? def.label, value });
    else if (!READ_ONLY.has(def.key)) notSet.push(def.label);
  }
  /* RT-08: the route leads. The build format's fields stand in `sectionsOf`'s order, so only the reading moves it. */
  const route = sections.findIndex((section) => section.value.type === "route");
  if (route > 0) sections.unshift(...sections.splice(route, 1));
  return { sections, notSet };
}


/* ── the head ── */

export interface TileHead {
  /** The tile's own title, or its default while the maker has not named it. */
  title: string;
  /** True while the title is the default. */
  untitled: boolean;
  /** The modal's header line: "Session 2 · Claude Code · 8 Oct 2026 · Prompt 3, 1 of 1 in session". */
  line: string;
  /** The tool whose mark leads the head, when the tile has one. */
  tool: string | null;
  model: string | null;
}

const join = (...parts: (string | null | undefined | false)[]): string => parts.filter(Boolean).join(" · ");

/** The head Details draws: the mark's tool, the title and the line under it. */
export function headOf(tile: DetailsView): TileHead {
  const named = (title: string | null, fallback: string) => ({ title: title ?? fallback, untitled: !title });
  switch (tile.kind) {
    case "prompt":
      return { ...named(tile.title, tile.defaultTitle), line: join(tile.place, tile.sessionLine, tile.detailLine), tool: tile.sessionLine.split(" · ").pop() || null, model: tile.model };
    case "manual":
      return { ...named(tile.title, tile.defaultTitle), line: join(`Manual step ${tile.number}`, tile.tool), tool: tile.tool || null, model: null };
    case "code":
      // WD-14: where it sits, as the window says it ("Code 3.1 · Step 3"); the language and length are the mono line's.
      return { ...named(tile.title ?? tile.filename, tile.defaultTitle), line: join(`Code ${tile.number}`, (tile.inside?.role === "sent" || tile.inside?.role === "made") && tile.inside.ownerNumber ? `Step ${tile.inside.ownerNumber}` : null), tool: tile.tool, model: tile.model };
    case "check":
      return { ...named(tile.title, tile.defaultTitle), line: join(`Check ${tile.number}`, tile.check.passed !== null && tile.check.total !== null ? metLine(tile.check.passed, tile.check.total) : null, tile.usedVersion ? `Agent ${tile.usedVersion}` : null), tool: null, model: null };
    case "decision":
      return { ...named(tile.title, tile.defaultTitle), line: join(`Decision ${tile.number}`, "works in the app"), tool: null, model: null };
    case "file":
      return { title: tile.name, untitled: false, line: join(tile.number?.includes(".") ? `File ${tile.number}` : "File", tile.size), tool: null, model: null };
    case "tool":
      return { title: tile.service, untitled: false, line: join(tile.number ? `Tool ${tile.number}` : "Tool", tile.connection ? CONNECTION_LABEL[tile.connection] : null), tool: tile.service, model: null };
    case "agent":
    case "team":
      return { ...named(tile.name, tile.defaultName), line: join(`${tile.kind === "team" ? "Team" : "Agent"} ${tile.number}`, tile.version ? VERSION_COPY.short(tile.version) : null, tile.parent ?? (tile.sessionReach ? ANSWER_COPY.session(tile.sessionReach.number) : null)), tool: tile.kind === "agent" ? (tile.setup?.harness ?? null) : null, model: null };
    case "result":
      return { title: tile.summary || tile.url || "Result", untitled: !(tile.summary || tile.url), line: join(tile.number ? `Result ${tile.number}` : "Result"), tool: null, model: null };
    case "system_prompt":
      return { ...named(tile.title, tile.defaultTitle), line: join(`System prompt ${tile.number}`, `Applies to ${noun(tile.appliesTo, "prompt")}`), tool: null, model: null };
    case "dataset": {
      const use = datasetOf(tile.payload).use;
      return { ...named(tile.title, tile.defaultTitle), line: join(`Dataset ${tile.number}`, use ? DATASET_USE_LABEL[use] : null), tool: null, model: null };
    }
    case "retrieval":
      return { ...named(tile.title, tile.defaultTitle), line: join(`Retrieval ${tile.number}`, retrievalOf(tile.payload).embeddingModel), tool: null, model: null };
    case "repo": {
      const ownership = repoOf(tile.payload)?.ownership;
      return { ...named(tile.title, tile.defaultTitle), line: join(`GitHub repository ${tile.number}`, ownership ? REPO_OWNERSHIP_LABEL[ownership] : null), tool: null, model: null };
    }
    case "command":
    case "text":
      return { title: tile.name, untitled: false, line: `${tile.kind === "command" ? COMMAND_COPY.command : TEXT_COPY.text} ${tile.number}`, tool: null, model: null };
    case "session":
      return { title: `Session ${tile.number}`, untitled: false, line: join(tile.tool, tile.model ? modelLabel(tile.model) : null, tile.date), tool: tile.tool, model: tile.model || null };
  }
}
