// The portable build file: one record, one JSON object, nothing installation-
// specific left in it.
//
// This is what carries a build out of OpenBuilds.ai and into any AI tool. Two
// exports produce it: toPortable turns a loaded BuildRecord into the envelope,
// and toMarkdown turns that envelope into a document a language model can act
// on without being told what the shape means.
//
// FOUR RULES DECIDE WHAT SURVIVES THE EXPORT
//
// 1. Tray nodes never appear. The export walks record.tree, which is placed
//    nodes only. Unplaced work is the creator's scratch space and is not part
//    of the record.
// 2. Hidden events never appear. getEvents already excludes them at the query,
//    and this filters again — an export is the wrong place to trust a caller.
// 3. No uuid survives. Node ids become stable path indices — "1", "1.2",
//    "1.2.1" — and every reference in a payload is rewritten to the path it
//    points at. That is what makes the file portable between installations and
//    diffable between forks: two exports of the same build from two databases
//    are byte-identical apart from exported_at.
// 4. Media references become absolute public URLs, because a relative storage
//    path means nothing once the file has left this origin.
//
// THIS FORMAT IS INTERNAL. format_version starts at 1 and there is no public
// specification, no entry in the public-api function and no documentation of
// it outside this repository. Whether it becomes a published open format is an
// open product question, and publishing it now would foreclose the versioning
// choices before the first fork has ever been exported.

import { VERSION_COPY, agentVersionsOf } from "./agentVersions";
import { lineDiff, patchOf } from "./lineDiff";
import { replyKindOf, replyLabelOf } from "./replyKind";
import { SITE_URL } from "@/lib/site";
import { TEAM_WORK_COPY, countWords, outputLine, teamSentences } from "./teamLinks";
import { TOGETHER_LABEL } from "./tileExtras";
import { BEHAVIOUR_COPY, atOnceLabel, atOnceLimitOf, atOnceOf, finishLabel, finishesOf, purposeOf, scheduleEndLabel, scheduleEndOf, startLabel, startsOf } from "./agentBehaviour";
import { approvalLabel } from "./harnessMap";
import { TOOL_ACCESS_COPY, TOOL_ACCESS_LABEL, TOOL_ACCOUNT_LABEL, toolAccessOf } from "./toolAccess";
import { PARTS_COPY, connectionLine, storedPartsOf } from "./connectionParts";
import { TOOLS_USED_COPY, toolUsesOf } from "./toolsUsed";
import { effectiveSettings } from "./effectiveSettings";
import { buildSteps, groupKind, sessionGroups, shownGroups, stepLabel, stepTitle, type Step } from "./graph";
import { pieceLabel, sessionNumbersOf } from "./placement";
import { groupOutputs, groupPlaces, shownNumberOf, stepGroups } from "./stepGroups";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "./making";
import { EFFORT_LABEL } from "./tileExtras";
import { DATASET_FACT_KEYS, DATASET_STATE_LABEL, datasetOf, datasetStateOf } from "./sourceTiles";
import { SESSION_TESTED, STEP_ANSWERS_COPY, onFinishLabel, onFinishOf, outcomeLabel, outcomeOf, whoLabel, whoOf } from "./stepAnswers";
import type {
  Build,
  BuildEvent,
  BuildRecord,
  FieldDef,
  NodeTree,
  NodeType,
} from "./types";

/** Bumped only when a consumer that read version N would misread version N+1. */
export const PORTABLE_FORMAT_VERSION = 1;

// --- the envelope ------------------------------------------------------------

export interface PortableCost {
  setup: number | null;
  monthly: number | null;
  currency: string | null;
}

export interface PortableBuildHeader {
  title: string;
  outcome: string | null;
  shape: string | null;
  made_for: string[];
  made_with: string[];
  live_url: string | null;
  repo_url: string | null;
  cost: PortableCost | null;
  time_to_first_result: number | null;
}

export interface PortableNode {
  /** Position in the tree: "1", "1.2", "1.2.1". Replaces the row id. */
  path: string;
  type: string;
  title: string;
  note: string | null;
  payload: Record<string, unknown>;
  /** SW-03 P3: the number the page shows the piece by ("Step 2.3", README Decision 15), beside its path. Absent for a piece the page does not number. */
  step?: string;
  /** BP-02: what the page calls a piece its title does not name: `pieceLabel` for a piece with no number, the step's own default title for a numbered piece with no title. Absent when the title says it. */
  label?: string;
  /** SW-01 P5: a prompt in a session, the model and effort it ran on (`effectiveSettings`). Absent outside a session. */
  ran_with?: { model: string | null; effort: string | null };
  children: PortableNode[];
}

/** SW-01 P5: a session's own facts, written once: what every step in it shares. */
export interface PortableSession {
  number: number;
  harness: string | null;
  model: string | null;
  effort: string | null;
  approvals: string | null;
}

export interface PortableEvent {
  ordinal: number;
  kind: string;
  payload: Record<string, unknown>;
  phase_title: string | null;
}

export interface PortableBuild {
  openbuilds_build: number;
  exported_at: string;
  /** Absolute /b2/<slug> URL, so the file says where it came from. */
  source_url: string;
  build: PortableBuildHeader;
  nodes: PortableNode[];
  /** SW-01 P5: the build's sessions, each once. Absent when it has none. */
  sessions?: PortableSession[];
  events: PortableEvent[];
}

export interface PortableOptions {
  /** Origin for source_url and for site-relative media. Defaults below. */
  origin?: string;
  /** Fixed export time. Tests pass one so output is comparable run to run. */
  exportedAt?: Date;
}

// --- origin ------------------------------------------------------------------

const SUPABASE_URL = String(import.meta.env?.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");

// --- identifiers -------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Keys that hold a node reference even when the registry does not say so. */
function isNodeRefKey(key: string): boolean {
  // SW-08 P4: what a check tests and the session step that made a piece are node references too; TR-06, TR-08: an earlier plan, a check's commands.
  return key.endsWith("_ref") || key === "node_id" || key.endsWith("_node_id") || key === "tests" || key === "made_by" || key === "changed_in" || key === "revision_of" || key === "tried_with";
}

/** Keys that hold a media reference even when the registry does not say so. */
function isMediaKey(key: string): boolean {
  return (
    key === "media_id" ||
    key === "media_url" ||
    key === "poster_url" ||
    key.endsWith("_media_id")
  );
}

/**
 * A media reference as something a reader outside this installation can open.
 *
 * A bare storage path becomes a public object URL and a site-relative path
 * becomes absolute. An opaque handle with no path cannot be resolved without a
 * lookup this module does not do, so it is left exactly as it was rather than
 * dropped — a handle a consumer can ask about beats a null.
 */
function absoluteMedia(value: string, origin: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/")) return `${origin}${value}`;
  if (value.includes("/") && SUPABASE_URL) {
    return `${SUPABASE_URL}/storage/v1/object/public/${value.replace(/^\/+/, "")}`;
  }
  return value;
}

interface Context {
  origin: string;
  pathById: Map<string, string>;
  typesByKey: Map<string, NodeType>;
  /** SW-01 P5: what each prompt in a session ran on, by node id. */
  ranWith?: Map<string, { model: string | null; effort: string | null }>;
  /** SW-03 P3: the page's number for each numbered piece, by node id. */
  stepById?: Map<string, string>;
  /** BP-02: `PortableNode.label` by node id. */
  labelById?: Map<string, string>;
}

// --- payload rewriting -------------------------------------------------------

function fieldsOf(nodeType: NodeType | undefined): FieldDef[] {
  return nodeType?.schema?.fields ?? [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * One leaf value.
 *
 * The registry's `format` hint decides first, the key name second, and an
 * exact-uuid sweep last. That last pass is what guarantees the file carries no
 * identifiers: a string that IS a uuid is a reference to a row in the source
 * database, never content. A uuid quoted inside a sentence is content and is
 * left alone, because only whole-string matches are rewritten.
 *
 * A reference that does not resolve — into the tray, or onto another build —
 * becomes null. The thing it points at is not in this file, so there is no
 * honest path to give.
 */
function rewriteString(
  value: string,
  field: FieldDef | undefined,
  key: string,
  context: Context
): string | null {
  const trimmed = value.trim();

  if (field?.format === "node_id" || isNodeRefKey(key)) {
    if (UUID.test(trimmed)) return context.pathById.get(trimmed.toLowerCase()) ?? null;
  }

  if (field?.format === "media_id" || isMediaKey(key)) {
    return trimmed ? absoluteMedia(trimmed, context.origin) : value;
  }

  if (UUID.test(trimmed)) return context.pathById.get(trimmed.toLowerCase()) ?? null;

  return value;
}

function rewriteValue(
  value: unknown,
  field: FieldDef | undefined,
  key: string,
  context: Context
): unknown {
  if (Array.isArray(value)) {
    const members = field?.of ?? [];
    return value.map((item) =>
      item && typeof item === "object" && !Array.isArray(item)
        ? rewritePayload(item, members, context)
        : rewriteValue(item, undefined, key, context)
    );
  }

  // The dialect has no nested objects, but a hand-written payload might.
  if (value && typeof value === "object") return rewritePayload(value, [], context);

  if (typeof value === "string") return rewriteString(value, field, key, context);

  return value ?? null;
}

function rewritePayload(
  payload: unknown,
  fields: FieldDef[],
  context: Context
): Record<string, unknown> {
  const source = asRecord(payload);
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const out: Record<string, unknown> = {};

  // Schema order first, so two exports of the same build agree key for key,
  // then anything the payload carries that the schema does not declare.
  const ordered = [
    ...fields.map((field) => field.key).filter((key) => key in source),
    ...Object.keys(source).filter((key) => !byKey.has(key)),
  ];

  for (const key of ordered) {
    out[key] = rewriteValue(source[key], byKey.get(key), key, context);
  }

  return out;
}

// --- the tree ----------------------------------------------------------------

/** Defensive ordering. getNodeTree already sorts; an export must not assume it. */
function ordered(nodes: NodeTree[]): NodeTree[] {
  return [...nodes].sort((a, b) => {
    const byPosition = (a.position ?? 0) - (b.position ?? 0);
    if (byPosition !== 0) return byPosition;
    return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
  });
}

/** Every node id to its path index, before any payload is rewritten. */
function indexPaths(nodes: NodeTree[], prefix: string, into: Map<string, string>): void {
  ordered(nodes).forEach((node, index) => {
    const path = prefix ? `${prefix}.${index + 1}` : String(index + 1);
    into.set(String(node.id).toLowerCase(), path);
    if (node.children.length > 0) indexPaths(node.children, path, into);
  });
}

function portableNode(node: NodeTree, path: string, context: Context): PortableNode {
  const nodeType = context.typesByKey.get(node.type);
  const ranWith = context.ranWith?.get(node.id);
  const step = context.stepById?.get(node.id);
  const label = context.labelById?.get(node.id);
  return {
    path,
    ...(step ? { step } : null),
    type: node.type,
    title: node.title,
    ...(label ? { label } : null),
    note: node.note ?? null,
    payload: rewritePayload(node.payload, fieldsOf(nodeType), context),
    ...(ranWith ? { ran_with: ranWith } : null),
    children: ordered(node.children).map((child, index) =>
      portableNode(child, `${path}.${index + 1}`, context)
    ),
  };
}

function portableHeader(build: Build): PortableBuildHeader {
  const hasCost = build.cost_setup !== null || build.cost_monthly !== null;
  return {
    title: build.title,
    outcome: build.outcome ?? null,
    shape: build.shape ?? null,
    made_for: build.made_for ?? [],
    made_with: build.made_with ?? [],
    live_url: build.live_url ?? null,
    repo_url: build.repo_url ?? null,
    cost: hasCost
      ? {
          setup: build.cost_setup ?? null,
          monthly: build.cost_monthly ?? null,
          currency: build.currency ?? null,
        }
      : null,
    time_to_first_result: build.time_to_first_result ?? null,
  };
}

function portableEvents(events: BuildEvent[], context: Context): PortableEvent[] {
  return events
    .filter((event) => event.visibility !== "hidden")
    .slice()
    .sort((a, b) => a.ordinal - b.ordinal)
    .map((event) => ({
      ordinal: event.ordinal,
      kind: event.kind,
      payload: rewritePayload(event.payload, [], context),
      phase_title: event.phase_title ?? null,
    }));
}

/**
 * SW-01 P5: the sessions' own facts, once each, and the model and effort each prompt in a session ran on, read through
 * `effectiveSettings`. A record with no making (or no session) has neither, and exports exactly as before.
 */
function sessionSettingsOf(record: BuildRecord): { sessions: PortableSession[]; ranWith: Map<string, { model: string | null; effort: string | null }> } {
  const making = (record.build as { making?: unknown }).making as Making | undefined;
  const ranWith = new Map<string, { model: string | null; effort: string | null }>();
  if (!making || typeof making !== "object") return { sessions: [], ranWith };
  const steps = buildSteps(record.tree);
  const groups = sessionGroups(steps, Array.isArray(making.sessions) ? making.sessions : [], making.session_tools ?? {}, sessionsMetaOf(making), sessionOrderOf(making), storedWorkstreamsOf(making));
  const sessions = shownGroups(groups)
    .filter((group) => groupKind(group) !== "legacy")
    .map((group) => ({
      number: group.number,
      harness: group.tool,
      model: group.model,
      effort: group.extras?.effort && group.extras.effort !== "default" ? EFFORT_LABEL[group.extras.effort] : null,
      approvals: group.extras?.approval_mode ? approvalLabel(group.extras.approval_mode, group.tool) : null,
    }));
  const walk = (list: typeof steps) => {
    for (const step of list) {
      if (step.kind === "prompt") {
        const read = effectiveSettings({ steps, groups }, step.id);
        if (read?.session) ranWith.set(step.id, { model: read.model, effort: read.effort ? EFFORT_LABEL[read.effort] : null });
      }
      walk([...step.children, ...(step.sentWith ?? [])]);
    }
  };
  walk(steps);
  return { sessions, ranWith };
}

/**
 * BP-02: what the page calls each piece its title does not name. A piece with no number is named by `pieceLabel`
 * ("Ticket router · Made in Session 2", "CLAUDE.md · Session 2 setup"); a numbered piece with no title by its step's default
 * title, as the List draws it ("iht-rules-2026-27.md"), and a piece a step made by its own name.
 */
function labelsOf(record: BuildRecord, stepById: ReadonlyMap<string, string>): Map<string, string> {
  const making = (record.build as { making?: unknown }).making as Making | undefined;
  const steps = buildSteps(record.tree);
  const defaults = new Map<string, string>();
  const walk = (list: readonly Step[]) => {
    for (const one of list) {
      defaults.set(one.id, stepTitle(one));
      walk([...one.children, ...(one.sentWith ?? [])]);
    }
  };
  walk(steps);
  const made = new Map(Object.values(groupOutputs(stepGroups(record.tree))).flatMap((list) => list.map((one): [string, string] => [one.id, one.name])));
  const sessionNumber = sessionNumbersOf(record.tree, making && typeof making === "object" ? making : null, steps);
  const out = new Map<string, string>();
  const visit = (nodes: readonly NodeTree[]) => {
    for (const node of nodes) {
      const label = stepById.has(node.id) ? (node.title?.trim() ? null : (defaults.get(node.id) ?? made.get(node.id))) : pieceLabel(record.tree, node.id, sessionNumber);
      if (label?.trim() && label !== node.title) out.set(node.id, label.trim());
      visit(node.children);
    }
  };
  visit(record.tree);
  return out;
}

/**
 * A loaded build record as the portable envelope.
 *
 * Takes the record whole rather than fetching anything: the page has already
 * loaded it, and an export that queried again could disagree with what the
 * reader is looking at.
 */
export function toPortable(record: BuildRecord, options: PortableOptions = {}): PortableBuild {
  const origin = (options.origin ?? SITE_URL).replace(/\/+$/, "");
  const pathById = new Map<string, string>();
  indexPaths(record.tree, "", pathById);

  const settings = sessionSettingsOf(record);
  const stepById = new Map([...groupPlaces(stepGroups(record.tree)).entries()].map(([id, place]) => [id, stepLabel(shownNumberOf(place))]));
  // BP-02: a piece no step group holds (a prompt inside an agent) keeps the number the List draws it by.
  const walkNumbers = (list: readonly Step[]) => {
    for (const one of list) {
      if (!stepById.has(one.id) && one.number && /^\d+(\.\d+)*$/.test(one.number) && one.id) stepById.set(one.id, stepLabel(one.number));
      walkNumbers([...one.children, ...(one.sentWith ?? [])]);
    }
  };
  walkNumbers(buildSteps(record.tree));
  const context: Context = {
    origin,
    pathById,
    typesByKey: new Map(record.nodeTypes.map((type) => [type.key, type])),
    ranWith: settings.ranWith,
    stepById,
    labelById: labelsOf(record, stepById),
  };

  return {
    openbuilds_build: PORTABLE_FORMAT_VERSION,
    exported_at: (options.exportedAt ?? new Date()).toISOString(),
    source_url: `${origin}/b2/${record.build.slug}`,
    build: portableHeader(record.build),
    nodes: ordered(record.tree).map((node, index) =>
      portableNode(node, String(index + 1), context)
    ),
    ...(settings.sessions.length > 0 ? { sessions: settings.sessions } : null),
    events: portableEvents(record.events, context),
  };
}

// --- markdown ----------------------------------------------------------------
//
// The JSON is for a program. This is for a model: the same record as a headed
// document, so pasting it into a fresh chat gives a set of instructions rather
// than a shape to be interpreted first.

/** Payload keys whose value is a block to be fenced, not a bullet. */
const BLOCK_KEYS = new Set([
  "text",
  "source",
  "system_prompt",
  "prompt",
  "definition",
  "parameters",
  "returns",
  "params",
  "memory",
]);

/** Longest string a bullet carries before it becomes a block instead. */
const INLINE_MAX = 200;

/** How much of an event's text the sequence section shows. */
const EVENT_SUMMARY_MAX = 240;

const EVENT_TEXT_KEYS = ["text", "summary", "symptom", "problem", "decision", "note"];

function humanise(key: string): string {
  const words = key.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function inline(value: string): string {
  return value.replace(/\s*\n\s*/g, " ").trim();
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

/**
 * A fence long enough for its content. Creator text containing three backticks
 * would otherwise close the block early and swallow the rest of the document.
 */
function fence(text: string): string {
  // Annotated rather than inferred. `String.match` and the `[]` fallback are
  // two different array types, and reducing over the union of them resolves
  // the accumulator to `never`, so the arithmetic below stops compiling.
  const runs: string[] = text.match(/`+/g) ?? [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  return "`".repeat(Math.max(3, longest + 1));
}

function scalarText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function isPresent(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/**
 * A rewritten node reference as something readable.
 *
 * The JSON carries "2.2" because a program wants an address. A model reading
 * the document wants to know what is at that address, so the markdown prints
 * the path and the title of the node it points at.
 */
/** SW-08 P4: each node's title and the number the page shows it by, by path. */
interface Places {
  titleByPath: Map<string, string>;
  stepByPath: Map<string, string>;
}

/** "2. Places an order (Step 2)": the path, the title, and the page's number where it has one. */
function placeOf(path: string, places: Places | undefined): string | null {
  const title = places?.titleByPath.get(path);
  if (!title) return null;
  const step = places?.stepByPath.get(path);
  return `${path}. ${inline(title)}${step ? ` (${step})` : ""}`;
}

function refLabel(key: string, value: unknown, titleByPath: Map<string, string>): string | null {
  if (!isNodeRefKey(key) || typeof value !== "string") return null;
  const title = titleByPath.get(value);
  return title ? `${value}. ${title}` : null;
}

/**
 * SW-07 P4: the keys the Tool and Agent progressions write, each under its label and read through its mapping, so a
 * stored `delegated` reads "Read and write" with "The builder's own account". Null for any other key.
 */
function labelledLine(node: PortableNode, key: string, value: unknown, places?: Places): string[] | null {
  const payload = node.payload;
  // SW-08 P4: the Team, Manual step and Check progressions' keys, each under its label.
  if (key === "tests" || key === "made_by") {
    const label = key === "tests" ? STEP_ANSWERS_COPY.tests : STEP_ANSWERS_COPY.builtIn;
    if (typeof value === "string" && value.startsWith(SESSION_TESTED)) return [`- ${label}: ${STEP_ANSWERS_COPY.aSession}`];
    const place = typeof value === "string" ? placeOf(value, places) : null;
    return place ? [`- ${label}: ${place}`] : [];
  }
  // AG-08: how a team worked together, a sentence each, written once at the first of its keys.
  if (node.type === "team" && (key === "links" || key === "decides" || key === "lead")) {
    if (key !== Object.keys(payload).find((name) => name === "links" || name === "decides" || name === "lead")) return [];
    const { output: _output, ...work } = payload;
    const lines = teamSentences(work, node.children.map((child) => child.path), (path) => node.children.find((child) => child.path === path)?.title?.trim() || node.children.find((child) => child.path === path)?.label || null);
    return lines.length > 0 ? [`- ${TOGETHER_LABEL}:`, ...lines.map((line) => `  - ${inline(line)}`)] : [];
  }
  if (node.type === "team" && key === "output") {
    const said = outputLine(payload, (path) => node.children.find((child) => child.path === path)?.title?.trim() || null);
    return said ? [`- ${TEAM_WORK_COPY.output} ${inline(said)}`] : [];
  }
  if (node.type === "team" && key === "on_finish") {
    const said = onFinishOf(payload);
    return said ? [`- ${STEP_ANSWERS_COPY.onFinish}: ${inline(onFinishLabel(said))}`] : [];
  }
  if (node.type === "manual_step" && key === "who") {
    const said = whoOf(payload);
    return said ? [`- ${STEP_ANSWERS_COPY.who}: ${inline(whoLabel(said))}`] : [];
  }
  if (node.type === "manual_step" && key === "outcome") {
    const said = outcomeOf(payload);
    return said ? [`- ${STEP_ANSWERS_COPY.outcome}: ${inline(outcomeLabel(said))}`] : [];
  }
  // AG-06: the harness's own tools a step used, by name with how many calls each.
  if (key === "tools_used" && Array.isArray(value)) {
    const uses = toolUsesOf(value);
    return uses.length > 0 ? [`- ${TOOLS_USED_COPY.label}: ${inline(uses.map((use) => (use.calls ? `${use.name} (${use.calls})` : use.name)).join(", "))}`] : [];
  }
  if (node.type === "integration") {
    // AG-06: the connection's four parts, each under its label.
    if (key === "called_as" || key === "through" || key === "ran_at" || key === "signed_in_with") {
      const parts = storedPartsOf({ [key]: value });
      const words = connectionLine(parts);
      return words ? [`- ${PARTS_COPY[key]}: ${inline(words)}`] : [];
    }
    if (key === "permissions" || key === "account") {
      // Both answers are written once, at the first of the two keys.
      const first = Object.keys(payload).find((name) => name === "permissions" || name === "account");
      if (key !== first) return [];
      const facts = toolAccessOf(payload);
      return [
        ...(facts.access ? [`- ${TOOL_ACCESS_COPY.access}: ${TOOL_ACCESS_LABEL[facts.access]}`] : []),
        ...(facts.account ? [`- ${TOOL_ACCESS_COPY.account}: ${TOOL_ACCOUNT_LABEL[facts.account]}`] : []),
      ];
    }
    if (key === "runs_at") return value === "local" || value === "web" ? [`- ${TOOL_ACCESS_COPY.transport}: ${value === "local" ? TOOL_ACCESS_COPY.local : TOOL_ACCESS_COPY.remote}`] : [];
    return null;
  }
  if (node.type !== "agent_config" && node.type !== "team") return null;
  // AG-01: an agent's version, and each earlier one with the step that changed it. The earlier setups themselves are in the JSON.
  if (key === "version" && typeof value === "number") return [`- Version: ${value}`];
  if (key === "previous" && Array.isArray(value)) {
    return agentVersionsOf(payload).previous.map((entry) => {
      const place = entry.changedIn ? placeOf(entry.changedIn, places) : null;
      return `  - ${VERSION_COPY.short(entry.version)}, ${place ? `until ${place}` : VERSION_COPY.noStep.toLowerCase()}`;
    });
  }
  if (key === "previous_more" && typeof value === "number") return [`  - ${VERSION_COPY.older(value)}`];
  if (key === "purpose") return purposeOf(payload) ? [`- ${BEHAVIOUR_COPY.purpose}: ${inline(purposeOf(payload) as string)}`] : [];
  if (key === "starts") {
    const starts = startsOf(value);
    return starts.length ? [`- ${BEHAVIOUR_COPY.starts}: ${inline(starts.map(startLabel).join(", "))}`] : [];
  }
  if (key === "finishes") {
    const finish = finishesOf(value);
    return finish ? [`- ${BEHAVIOUR_COPY.finishes}: ${inline(finishLabel(finish))}`] : [];
  }
  if (key === "schedule_ends") {
    const end = scheduleEndOf(value);
    return end ? [`- ${BEHAVIOUR_COPY.scheduleEnds}: ${inline(scheduleEndLabel(end))}`] : [];
  }
  if (key === "at_once_limit") {
    const limit = atOnceLimitOf(value);
    return limit !== null ? [`- ${BEHAVIOUR_COPY.atOnceLimit}: ${countWords(limit)}`] : [];
  }
  if (key === "at_once") {
    const count = atOnceOf(value);
    return count !== null ? [`- ${BEHAVIOUR_COPY.atOnce}: ${atOnceLabel(count)}`] : [];
  }
  return null;
}

function payloadLines(node: PortableNode, titleByPath: Map<string, string>, stepByPath: Map<string, string> = new Map()): string[] {
  const lines: string[] = [];
  const payload = node.payload;
  const language = typeof payload.language === "string" ? payload.language : "";
  /** WD-05: a prompt's `reply` is "Response", or "Response summary" when its builder said it is a summary; the rest are humanised. */
  const nameOf = (key: string): string => (key === "reply" && node.type === "prompt" ? replyLabelOf(replyKindOf(payload.reply_kind)) : humanise(key));

  for (const [key, value] of Object.entries(payload)) {
    if (!isPresent(value)) continue;
    // Folded into the fence info string on the block it describes.
    if (key === "language") continue;
    // WD-05: says which label the response takes ("Response" or "Response summary"); it is not a line of its own.
    if (key === "reply_kind") continue;
    // WD-09: a dataset's sample rows are private until the builder publishes them, and its states are written out below.
    if (node.type === "dataset" && (key === "states" || (key === "sample" && payload.sample_public === false))) continue;

    const labelled = labelledLine(node, key, value, { titleByPath, stepByPath });
    if (labelled) {
      lines.push(...labelled);
      continue;
    }

    if (Array.isArray(value)) {
      lines.push(`- ${humanise(key)}:`);
      for (const item of value) {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const entries = Object.entries(item as Record<string, unknown>).filter(([, member]) =>
            isPresent(member)
          );
          if (entries.length === 0) continue;
          const member = ([memberKey, memberValue]: [string, unknown]) =>
            refLabel(memberKey, memberValue, titleByPath) ?? inline(scalarText(memberValue));
          lines.push(
            entries.length === 1
              ? `  - ${member(entries[0])}`
              : `  - ${entries
                  .map((entry) => `${humanise(entry[0])}: ${member(entry)}`)
                  .join(" · ")}`
          );
        } else {
          lines.push(`  - ${inline(scalarText(item))}`);
        }
      }
      continue;
    }

    if (typeof value === "object") {
      lines.push(`- ${humanise(key)}: ${JSON.stringify(value)}`);
      continue;
    }

    const reference = refLabel(key, value, titleByPath);
    if (reference) {
      lines.push(`- ${humanise(key)}: ${reference}`);
      continue;
    }

    const text = scalarText(value);
    const blocked = typeof value === "string" && (BLOCK_KEYS.has(key) || text.includes("\n") || text.length > INLINE_MAX);

    if (blocked) {
      const marks = fence(text);
      lines.push("", `${nameOf(key)}:`, "", `${marks}${key === "source" ? language : ""}`, text, marks, "");
      continue;
    }

    lines.push(`- ${nameOf(key)}: ${inline(text)}`);
  }

  // WD-09: a dataset's facts that hold a state, written as "- Version: Not recorded".
  if (node.type === "dataset") {
    const facts = datasetOf(payload);
    for (const key of DATASET_FACT_KEYS) {
      const state = datasetStateOf(facts, key);
      if (state && !(key === "sample" && payload.sample_public === false && facts.sample.length > 0)) lines.push(`- ${humanise(key)}: ${DATASET_STATE_LABEL[state]}`);
    }
  }

  return lines;
}

function flattenNodes(nodes: PortableNode[]): PortableNode[] {
  return nodes.flatMap((node) => [node, ...flattenNodes(node.children)]);
}

function formatCost(cost: PortableCost): string {
  const currency = cost.currency ?? "";
  const parts: string[] = [];
  if (cost.setup !== null) parts.push(`${cost.setup} ${currency}`.trim() + " to set up");
  if (cost.monthly !== null) parts.push(`${cost.monthly} ${currency}`.trim() + " a month");
  return parts.join(", ");
}

/**
 * The portable envelope as a document.
 *
 * Order is deliberate and is the order a reader needs it in: what this build
 * achieves, what must be true before starting, then every node in tree order
 * with its payload — code and prompt text fenced so a model copies them
 * verbatim — and the build sequence last, as context rather than instruction.
 */
export function toMarkdown(portable: PortableBuild): string {
  const build = portable.build;
  const lines: string[] = [`# ${build.title}`, ""];

  if (build.outcome) lines.push(`**Outcome.** ${build.outcome}`, "");

  if (build.shape) lines.push(`- Shape: ${build.shape}`);
  if (build.made_for.length > 0) lines.push(`- Made for: ${build.made_for.join(", ")}`);
  if (build.made_with.length > 0) lines.push(`- Made with: ${build.made_with.join(", ")}`);
  // BP-02: a build with no cost writes no Cost line, never "Cost:" with nothing after it.
  const cost = build.cost ? formatCost(build.cost) : "";
  if (cost) lines.push(`- Cost: ${cost}`);
  if (build.time_to_first_result !== null) {
    lines.push(`- Time to first result: ${build.time_to_first_result} minutes`);
  }
  if (build.live_url) lines.push(`- Live at: ${build.live_url}`);
  if (build.repo_url) lines.push(`- Repository: ${build.repo_url}`);
  lines.push(`- Source: ${portable.source_url}`);
  lines.push(`- Exported: ${portable.exported_at}`);
  lines.push("");

  const flat = flattenNodes(portable.nodes);
  const titleByPath = new Map(flat.map((node) => [node.path, node.title ?? node.label ?? ""]));
  const stepByPath = new Map(flat.flatMap((node) => (node.step ? [[node.path, node.step] as const] : [])));
  const prerequisites = flat.filter((node) => node.type === "prerequisite");
  const steps = flat.filter((node) => node.type !== "prerequisite");

  lines.push("## Before you start", "");
  if (prerequisites.length === 0) {
    lines.push("Nothing is listed as a prerequisite.", "");
  } else {
    for (const node of prerequisites) {
      const requirement = node.payload.requirement;
      lines.push(
        `- [ ] **${node.title}**${
          typeof requirement === "string" && requirement.trim() ? ` — ${inline(requirement)}` : ""
        }`
      );
      const why = node.payload.why;
      if (typeof why === "string" && why.trim()) lines.push(`  - ${inline(why)}`);
    }
    lines.push("");
  }

  // SW-01 P5: each session's own facts once; each prompt below says the model and effort it ran on.
  if (portable.sessions?.length) {
    lines.push("## Sessions", "");
    for (const session of portable.sessions) {
      const facts = [session.harness, session.model, session.effort ? `${session.effort} effort` : null, session.approvals ? `Approvals: ${session.approvals}` : null].filter(Boolean);
      lines.push(`- Session ${session.number}${facts.length > 0 ? `: ${facts.join(" · ")}` : ""}`);
    }
    lines.push("");
  }

  lines.push("## Steps", "");
  if (steps.length === 0) {
    lines.push("This build has no nodes yet.", "");
  } else {
    for (const node of steps) {
      const depth = node.path.split(".").length;
      const hashes = "#".repeat(Math.min(6, 2 + depth));
      // SW-03 P3: a piece is labelled with the number the page shows ("Step 2.3"), never its storage path.
      // BP-02: a piece with no title is headed by what the page calls it, never "null".
      lines.push(`${hashes} ${node.step ? `${node.step} · ` : `${node.path}. `}${node.title ?? node.label ?? ""}`.trimEnd(), "");
      lines.push(`*${node.type}*`, "");
      if (node.note) lines.push(node.note, "");
      if (node.ran_with && (node.ran_with.model || node.ran_with.effort)) {
        lines.push(`- Ran with: ${[node.ran_with.model, node.ran_with.effort ? `${node.ran_with.effort} effort` : null].filter(Boolean).join(" · ")}`, "");
      }
      const payload = payloadLines(node, titleByPath, stepByPath);
      if (payload.length > 0) lines.push(...payload, "");
      // WD-14 (Decision 22): code that changes an earlier version also gives the changes, worked out here, as a fenced patch beside the resulting code.
      const earlier = node.type === "code" && typeof node.payload.based_on === "string" ? flat.find((other) => other.path === node.payload.based_on) : undefined;
      if (earlier && typeof earlier.payload.source === "string" && typeof node.payload.source === "string") {
        const patch = patchOf(lineDiff(earlier.payload.source, node.payload.source));
        const marks = fence(patch);
        lines.push("Changes from the earlier version:", "", `${marks}diff`, patch, marks, "");
      }
    }
  }

  if (portable.events.length > 0) {
    lines.push("## How it was built", "");
    for (const event of portable.events) {
      const text = EVENT_TEXT_KEYS.map((key) => event.payload[key]).find(
        (value) => typeof value === "string" && value.trim()
      );
      const phase = event.phase_title ? `${event.phase_title} — ` : "";
      const summary = typeof text === "string" ? `: ${truncate(inline(text), EVENT_SUMMARY_MAX)}` : "";
      lines.push(`${event.ordinal}. ${phase}${event.kind}${summary}`);
    }
    lines.push("");
  }

  // Collapse the runs of blank lines the section builders leave behind.
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}
