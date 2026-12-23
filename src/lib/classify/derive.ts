/* CA-16 P3: what a build says about itself, read from its tiles.

   PURE. `deriveClassification(steps, build)` takes the `Step[]` the composer already builds and, in `build`, the node
   tree the steps came from (results, files and tool tiles at the top level are not steps, so only the tree has them)
   and the few build columns that count as evidence. It never writes anything and never reads a secret: a code tile's
   text is only tested for its length and for the words "api key", never stored.

   Each derived facet is `{ values, from }`: list ids, and the ids of the tiles they came from. A name the lists do not
   know becomes `custom:<text>`. The gap questions are questions, never errors; the ones whose id is in
   `questions_dismissed` are left out.

   WHERE A RULE'S EVIDENCE IS NOT BUILT YET (CA-15's Required plan on a Tool tile, a dataset's use), it is read from the
   payload key it will use and counts as absent until it is there.

   CL-02: MISSING IS NEVER NO. A rule that cannot tell gives no value, and the answer reads Not recorded. No rule guesses
   what the result is from one tile (an agent, a Decision, a link), what it needs when used, Fully autonomous, No review,
   Writing code from a repository, No coding, a paid plan a reader needs, or a month from a day or hour rate.

   CL-10: a technique needs the steps to show it. Two prompts are linked only when one takes the other's output or both are
   in one conversation; agents work together only when something joins them; a tool tile alone is a tool someone opened;
   an agent's limits are not checks on what it does. Models, training and compute are read from the registry's facts and
   the records of `mlRecords.ts`, and an imported file's text (`mlFiles.ts`) only names tools, never uses them. */

import { labelOf } from "@/lib/build/customEntry";
import { runsOfPayload } from "@/lib/build/agentBehaviour";
import { engineAndFramework } from "@/lib/build/agentFields";
import { deploymentStack } from "@/lib/build/deployment";
import { factsInFile } from "@/lib/build/mlFiles";
import { benchmarkOf, computeOf, isBenchmarkRun, trainingOf, trainingTechniques } from "@/lib/build/mlRecords";
import { modelRunOf } from "@/lib/build/modelRun";
import { gateOf, handoffsOf } from "@/lib/build/teamFields";
import { ARCHITECTURE_LISTS, listedModel, modelFacts, sizeLine, weightsOf } from "@/lib/models/facts";
import type { ModelVersion } from "@/lib/models/registry";
import { toolFor, toolName } from "@/lib/tools/registry";
import type { Making } from "@/lib/build/making";
import {
  AGENT_TYPE,
  CHECK_TYPE,
  CODE_TYPE,
  FILE_TYPE,
  MANUAL_STEP_TYPE,
  RESULT_TYPE,
  TEAM_TYPE,
  TOOL_TYPE,
  fileKindOf,
  isTrainedModel,
  resultFactsOf,
  type Step,
} from "@/lib/build/graph";
import { PROMPT_TYPE } from "@/lib/build/composePrompts";
import { DECISION_TYPE } from "@/lib/build/decision";
import { RETRIEVAL_TYPE, retrievalOf } from "@/lib/build/retrieval";
import type { NodeTree } from "@/lib/build/types";

import { readActions } from "./actions";
import { CUSTOM_PREFIX } from "./facets";
import { readReviews } from "./review";
import type { DerivedFacet, DerivedMap } from "./types";
import { scopeOf } from "./record";
import { isAnswered, mainResultOf, resultKindOf, resultMarksOf } from "./results";
import { isKnown, stackFor, valueByLabel, type List } from "./taxonomy";

/** What the derivation reads of the build, beside its steps. */
export interface DeriveBuild {
  /** The placed nodes, nested: the source of results, files and tool tiles. Absent: only the steps are read. */
  tree?: readonly NodeTree[];
  making?: Partial<Making> | null;
  title?: string | null;
  outcome?: string | null;
  repo_url?: string | null;
  live_url?: string | null;
  cost_monthly?: number | null;
  cost_setup?: number | null;
  /** Media id to its kind, so a result's pictures can be told from its videos. A result with media and no entry here reads as an image. */
  mediaKinds?: ReadonlyMap<string, "image" | "video" | "audio" | "file">;
  /** `classification.questions_dismissed`. */
  dismissed?: readonly string[];
}

export type QuestionAction = "add-code" | "add-run" | "add-cost" | "add-tool";

/** A gap question: asked, never a refusal. `id` is what `questions_dismissed` stores. */
export interface GapQuestion {
  id: string;
  text: string;
  action: QuestionAction;
  actionLabel: string;
  /** The tile the question is about, when it is about one: the agent that never ran, the tool with a paid plan. */
  tileId?: string;
}

export interface Derivation {
  derived: DerivedMap;
  /** CL-02: what the tiles suggest and never set, with the tiles behind it: a deployed result whose link opens a page suggests Web app. */
  suggested: DerivedMap;
  questions: GapQuestion[];
}

/** CL-02 Part 4: the gap questions' words. */
export const GAP_QUESTION_COPY = {
  deployed: "How can a reader open or rebuild this result?",
  scheduled: "Is this a plan, a set-up workflow, or an example that ran?",
  paidPlan: "Does a reader need this plan, or is it the one you used?",
  code: (language: string) => `A step asks for ${language} code, and no file is linked. Add the code?`,
  addCode: "Add code",
  addResult: "Add a result",
  addCost: "Add a cost",
} as const;

/** The longest a Code tile may be and still count as short. */
export const SHORT_CODE_LINES = 30;

type TileKind = "prompt" | "agent" | "team" | "manual" | "code" | "check" | "file" | "tool" | "decision" | "result" | "retrieval";

interface Tile {
  id: string;
  kind: TileKind;
  payload: Record<string, unknown>;
  node: NodeTree | null;
  step: Step | null;
  topLevel: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown): string => (typeof value === "string" ? value : "");

const KIND_OF_TYPE: Record<string, TileKind> = {
  [PROMPT_TYPE]: "prompt",
  [AGENT_TYPE]: "agent",
  [TEAM_TYPE]: "team",
  [MANUAL_STEP_TYPE]: "manual",
  [CODE_TYPE]: "code",
  [CHECK_TYPE]: "check",
  [FILE_TYPE]: "file",
  [TOOL_TYPE]: "tool",
  [DECISION_TYPE]: "decision",
  [RESULT_TYPE]: "result",
  [RETRIEVAL_TYPE]: "retrieval",
};

function flattenSteps(steps: readonly Step[], out: Step[] = []): Step[] {
  for (const step of steps) {
    out.push(step);
    flattenSteps(step.children, out);
    flattenSteps(step.sentWith ?? [], out);
  }
  return out;
}

function flattenTree(tree: readonly NodeTree[], out: NodeTree[] = []): NodeTree[] {
  for (const node of tree) {
    out.push(node);
    flattenTree(node.children ?? [], out);
  }
  return out;
}

/** Every tile of the build once: from the tree when there is one, else from the steps. */
function tilesOf(steps: readonly Step[], build: DeriveBuild): Tile[] {
  const flatSteps = flattenSteps(steps);
  const stepById = new Map(flatSteps.map((step) => [step.id, step]));
  if (build.tree) {
    const tiles: Tile[] = [];
    for (const node of flattenTree(build.tree)) {
      const kind = KIND_OF_TYPE[node.type];
      if (!kind) continue;
      const payload = isRecord(node.payload) ? node.payload : {};
      // An eval run with nothing it tested is an old run, not a check.
      if (kind === "check" && !str(payload.tested).trim()) continue;
      // SV-29 P7: a Retrieval tile is a tile only when it says so (`step: true`); a configuration saved before is not one.
      if (kind === "retrieval" && payload.step !== true) continue;
      tiles.push({ id: node.id, kind, payload, node, step: stepById.get(node.id) ?? null, topLevel: node.parent_id === null });
    }
    return tiles;
  }
  return flatSteps.map((step) => ({ id: step.id, kind: step.kind as TileKind, payload: {}, node: null, step, topLevel: !step.inside }));
}

const lines = (source: string): number => source.split(/\r?\n/).filter((line) => line.trim() !== "").length;
const promptTextOf = (tile: Tile): string => str(tile.payload.text) || tile.step?.text || "";

/** An agent's trigger: "schedule", "event", or "manual" for anything else (including none). */
const triggerOf = (tile: Tile): "schedule" | "event" | "manual" => {
  const how = tile.step?.runs?.how ?? str(runsOfPayload(tile.payload)?.how ?? "");
  // SV-27 P8: a background service and an ongoing goal start on their own too.
  return how === "schedule" ? "schedule" : how === "event" || how === "background" || how === "ongoing" ? "event" : "manual";
};

const truthy = (...values: unknown[]): boolean =>
  values.some((value) => (Array.isArray(value) ? value.length > 0 : isRecord(value) ? Object.keys(value).length > 0 : typeof value === "string" ? value.trim() !== "" : typeof value === "number" ? value > 0 : value === true));

/** CA-15's Required plan on a Tool tile: read from the key it will use. Paid when it says anything but a free plan. */
const requiredPlanOf = (tile: Tile): string => str(tile.payload.required_plan ?? tile.payload.plan).trim();
const isPaidPlan = (plan: string): boolean => plan !== "" && !/^(free|none|no)\b/i.test(plan);

const isRepositoryTool = (tile: Tile): boolean => {
  const id = toolFor(str(labelOf(tile.payload.service)) || tile.step?.tool)?.id;
  return id === "github" || id === "gitlab";
};

const hasCostEntry = (tiles: readonly Tile[], build: DeriveBuild): boolean =>
  (build.cost_monthly ?? 0) > 0 ||
  tiles.some((tile) => isRecord(tile.payload.run_cost) || isRecord(tile.payload.build_cost) || Boolean(tile.step?.runCost) || Boolean(tile.step?.buildCost));

/** A single derived value: the id with the tiles it came from. */
class Collector {
  private readonly map = new Map<List, { values: string[]; from: Set<string> }>();

  add(facet: List, value: string, from: readonly string[] = []): void {
    const entry = this.map.get(facet) ?? { values: [], from: new Set<string>() };
    if (!entry.values.includes(value)) entry.values.push(value);
    for (const id of from) entry.from.add(id);
    this.map.set(facet, entry);
  }

  has(facet: List, value: string): boolean {
    return this.map.get(facet)?.values.includes(value) ?? false;
  }

  /** CL-04: each list says what it describes (Decision 8); each tool is `used`, as a tool is read from a step, except one only a file names (CL-10). The shape is
      the one `readClassification` gives a stored list, so an unchanged build is never written again. */
  result(mentioned: ReadonlySet<string> = new Set()): DerivedMap {
    const out: DerivedMap = {};
    for (const [facet, entry] of this.map) {
      const derived: DerivedFacet = { values: entry.values, from: [...entry.from], scope: scopeOf(facet) };
      if (facet === "stack") derived.relations = Object.fromEntries(entry.values.map((value) => [value, mentioned.has(value) ? ("mentioned" as const) : ("used" as const)]));
      out[facet] = derived;
    }
    return out;
  }
}

const ids = (tiles: readonly Tile[]): string[] => tiles.map((tile) => tile.id);

/** CL-10: a precision that says the weights were quantised: 8-bit, 4-bit, or a quant type typed by hand. */
const QUANTISED = /^(8|4)-?bit$|\bi?q\d|\bint[48]\b|\b(gptq|awq|nf4)\b/i;
/** CL-10: a check of code, not of what a model wrote. */
const CHECKS_CODE = /\b(lint|linter|linting|eslint|prettier|type-?check(s|ing)?|tsc|unit tests?|compiles?)\b/i;
/** CL-11: the heading of the services that serve models. */
const MODEL_APIS = "model-apis-gateways-and-inference-providers";
/** CL-10: braces inside code are code. */
const withoutCode = (text: string): string => text.replace(/```[\s\S]*?(```|$)/g, "").replace(/`[^`\n]*`/g, "");
/** CL-10: attached files that are read as something other than a document. */
const NOT_A_DOCUMENT = /\.(png|jpe?g|gif|webp|svg|heic|bmp|mp3|wav|m4a|ogg|flac|aac|mp4|mov|webm|mkv|zip|tar|gz)$/i;

/** The languages in the Languages list that a prompt's text names. Ambiguous words must be capitalised, and Go, R and C must follow "in", "using" or "with". */
const OPEN_LANGUAGES: readonly [RegExp, string][] = [
  [/\bpython\b/i, "Python"],
  [/\btypescript\b/i, "TypeScript"],
  [/\bjavascript\b/i, "JavaScript"],
  [/\bsql\b/i, "SQL"],
  [/\bkotlin\b/i, "Kotlin"],
  [/\bsolidity\b/i, "Solidity"],
  [/(?<![\w])c\+\+(?![\w+])/i, "C++"],
  [/(?<![\w])c#(?![\w])/i, "C#"],
  [/\bRust\b/, "Rust"],
  [/\bSwift\b/, "Swift"],
  [/\bJava\b/, "Java"],
  [/\bJulia\b/, "Julia"],
  [/\b(?:in|using|with|written in)\s+Go\b/, "Go"],
  [/\b(?:in|using|with|written in)\s+R\b(?![\w.])/, "R"],
  [/\b(?:in|using|with|written in)\s+C\b(?![\w+#])/, "C"],
];

/** CL-02: a step asks for code to be made or run: a verb of making or running before code, a script, a program or a function. */
const ASKS_FOR_CODE = /\b(write|make|create|generate|build|code|implement|run|execute|give me)\b[^.?!\n]{0,60}?\b(code|script|program|function|class|module|snippet|notebook|app|cli)\b/i;
export const asksForCode = (text: string): boolean => ASKS_FOR_CODE.test(text);

/** The first language a text names, or null. */
export function languageNamedIn(text: string): string | null {
  for (const [pattern, name] of OPEN_LANGUAGES) if (pattern.test(text)) return name;
  return null;
}

const AUDIO_EXT = /\.(mp3|wav|m4a|ogg|flac|aac)$/i;

/** What a result holds, as the facts the derivation needs. */
interface ResultRead {
  tile: Tile;
  link: boolean;
  deployed: boolean;
  media: string[];
  file: ReturnType<typeof resultFactsOf>["file"];
  model: boolean;
  textOnly: boolean;
  metric: boolean;
  /** CL-02: a step that runs a model (a prompt, an agent, a team or a Decision) made it. */
  fromModel: boolean;
  /** CL-02: a deployed result whose link opens a page, not a file, a video or a repository. */
  page: boolean;
}

/** Links that open a file, not a page. */
const FILE_LINK = /\.(pdf|docx?|xlsx?|pptx?|csv|zip|tar|gz|mp4|mov|webm|mkv|mp3|wav|m4a|png|jpe?g|gif|webp|svg|json|txt|md|ipynb)$/i;
/** Hosts whose links open a repository or a video, not the result itself. */
const NOT_A_PAGE_HOST = /^(github\.com|gitlab\.com|bitbucket\.org|youtube\.com|youtu\.be|vimeo\.com|loom\.com|drive\.google\.com|dropbox\.com)$/i;
const opensAPage = (link: ReturnType<typeof resultFactsOf>["link"]): boolean => Boolean(link) && !NOT_A_PAGE_HOST.test(link!.host) && !FILE_LINK.test(new URL(link!.url).pathname);

function readResult(tile: Tile, modelStepIds: ReadonlySet<string>): ResultRead {
  const facts = resultFactsOf({ payload: tile.payload as never });
  const deployed = str(tile.payload.kind) === "deployed";
  const uses = Array.isArray(tile.payload.uses) ? tile.payload.uses : [];
  const link = Boolean(facts.link) || deployed;
  const metric = isRecord(tile.payload.metrics) || typeof tile.payload.metric === "string" || str(tile.payload.kind) === "metric";
  return {
    tile,
    link,
    deployed,
    media: facts.mediaIds,
    file: facts.file,
    model: Boolean(facts.model) || isTrainedModel({ type: RESULT_TYPE, payload: tile.payload as never }),
    textOnly: !link && facts.mediaIds.length === 0 && !facts.file && !facts.model && !metric && str(tile.payload.summary).trim() !== "",
    metric,
    fromModel: uses.some((use) => isRecord(use) && use.kind === "output" && typeof use.node_id === "string" && modelStepIds.has(use.node_id)),
    page: deployed && opensAPage(facts.link),
  };
}

export function deriveClassification(steps: readonly Step[], build: DeriveBuild = {}): Derivation {
  const tiles = tilesOf(steps, build);
  const of = (...kinds: TileKind[]) => tiles.filter((tile) => kinds.includes(tile.kind));

  const prompts = of("prompt");
  const agents = of("agent");
  const teams = of("team");
  const codes = of("code");
  const checks = of("check");
  const decisions = of("decision");
  const files = of("file");
  const toolTiles = of("tool");
  const resultTiles = of("result");

  const modelStepIds = new Set([...prompts, ...agents, ...teams, ...decisions].map((tile) => tile.id));
  const results = resultTiles.map((tile) => readResult(tile, modelStepIds));
  const mediaKind = (id: string) => build.mediaKinds?.get(id) ?? "image";

  const hasLive = Boolean(build.live_url?.trim());
  const deployed = results.filter((result) => result.link);
  const hasDeployed = deployed.length > 0 || hasLive;
  const scheduled = [...agents, ...teams].filter((tile) => triggerOf(tile) !== "manual");

  const out = new Collector();
  const suggest = new Collector();

  /* ── What was built ── */
  // CL-05: once the builder has said which results count, only those give What was built, by their kind, the main result
  // first; a result not yet answered gives a suggestion, and one made along the way gives nothing. A build where no result
  // is answered (every old build) reads as today: the rules below, with each result's kind suggested beside them.
  const answered = isAnswered(resultTiles.map((tile) => ({ payload: tile.payload })));
  const builtOut = answered ? null : out;
  const kindOf = (tile: Tile) => resultKindOf({ payload: tile.payload }, mediaKind);
  if (answered) {
    const main = mainResultOf(resultTiles.map((tile) => ({ id: tile.id, payload: tile.payload })));
    const ordered = [...resultTiles.filter((tile) => tile.id === main), ...resultTiles.filter((tile) => tile.id !== main)];
    for (const tile of ordered) {
      const counts = resultMarksOf({ payload: tile.payload }).counts;
      const kind = counts === false ? null : kindOf(tile);
      if (kind && counts === true) out.add("built", kind, [tile.id]);
      else if (kind) suggest.add("built", kind, [tile.id]);
    }
  }
  // CL-02: a link alone is not a Web app. A deployed result whose link opens a page suggests one.
  const pages = results.filter((result) => result.page);
  if (pages.length > 0 && !answered) suggest.add("built", "web-app", ids(pages.map((result) => result.tile)));
  const imageResults = results.filter((result) => result.media.some((id) => mediaKind(id) === "image"));
  const videoResults = results.filter((result) => result.media.some((id) => mediaKind(id) === "video"));
  const audioResults = results.filter((result) => result.media.some((id) => mediaKind(id) === "audio"));
  if (imageResults.length > 0) builtOut?.add("built", "image-set", ids(imageResults.map((result) => result.tile)));
  if (videoResults.length > 0) builtOut?.add("built", "video", ids(videoResults.map((result) => result.tile)));
  if (audioResults.length > 0) builtOut?.add("built", "audio", ids(audioResults.map((result) => result.tile)));
  const documentResults = results.filter((result) => result.textOnly || (result.file && ["pdf", "text"].includes(result.file.kind)));
  if (documentResults.length > 0) builtOut?.add("built", "document-or-report", ids(documentResults.map((result) => result.tile)));
  const tableResults = results.filter((result) => result.metric || result.file?.kind === "spreadsheet");
  if (tableResults.length > 0) builtOut?.add("built", "spreadsheet-or-data-model", ids(tableResults.map((result) => result.tile)));
  const modelResults = results.filter((result) => result.model);
  if (modelResults.length > 0) builtOut?.add("built", "fine-tuned-model", ids(modelResults.map((result) => result.tile)));

  const isDataset = (tile: Tile): boolean => {
    const name = tile.step?.fileFacts?.name ?? str(tile.payload.title);
    return str(tile.payload.role) === "dataset" || str(tile.payload.kind) === "dataset" || /\.(csv|tsv|parquet|jsonl|ndjson)$/i.test(name);
  };
  const datasets = files.filter(isDataset);
  if (datasets.length > 0) builtOut?.add("built", "dataset", ids(datasets));

  // CL-02: agents and Decisions are how the work was made, not the result. Autonomous agent, Multi-agent system, AI feature
  // in a product and MCP server are results the builder marks (CL-05); a repository is never required.
  const repository = toolTiles.filter(isRepositoryTool);
  const mcpTools = toolTiles.filter((tile) => (tile.step?.app?.connection ?? str(tile.payload.connection)) === "mcp");

  const workflowTriggers = scheduled.length > 0 && toolTiles.length > 0;
  if (workflowTriggers) builtOut?.add("built", "automation-workflow", ids([...scheduled, ...toolTiles]));

  const onlyPrompts = tiles.length > 0 && prompts.length > 0 && tiles.every((tile) => tile.kind === "prompt" || tile.kind === "result");
  const hasSystemPrompt = agents.some((tile) => str(tile.payload.system_prompt).trim() !== "" || (tile.step?.text ?? "") !== "") || prompts.some((tile) => str(tile.payload.role) === "system");
  const variableTiles = prompts.filter((tile) => truthy(tile.payload.variables) || /\{\{\s*[\w.-]+\s*\}\}/.test(withoutCode(promptTextOf(tile))));
  const systemTiles = prompts.filter((tile) => str(tile.payload.role) === "system");
  if (onlyPrompts && (systemTiles.length > 0 || variableTiles.length > 0)) builtOut?.add("built", "prompt-library", ids([...systemTiles, ...variableTiles]));

  if (codes.length > 0 && !hasDeployed) builtOut?.add("built", "script-or-tool", ids(codes));

  if (!answered) {
    for (const tile of resultTiles) {
      const kind = kindOf(tile);
      if (kind && !out.has("built", kind)) suggest.add("built", kind, [tile.id]);
    }
  }

  /* ── Role of AI ── */
  // CL-02: no value for AI when used. AI to make it says Used only when a step made the result with a model.
  const madeResults = results.filter((result) => result.fromModel);
  if (madeResults.length > 0) {
    const makers = new Set(madeResults.flatMap((result) => (Array.isArray(result.tile.payload.uses) ? result.tile.payload.uses : []).flatMap((use) => (isRecord(use) && use.kind === "output" && typeof use.node_id === "string" && modelStepIds.has(use.node_id) ? [use.node_id] : []))));
    const from = [...makers, ...ids(madeResults.map((result) => result.tile))];
    out.add("role", "made-with-ai", from);
    // CL-07: the same evidence in the register's list, AI to make it.
    out.add("ai-making", "ai-used-in-making-this", from);
  }

  /* ── Techniques ── */
  const usesOfTile = (tile: Tile): string[] => {
    const raw = Array.isArray(tile.payload.uses) ? tile.payload.uses : [];
    return [...(tile.step?.uses ?? []).map((use) => use.node_id), ...raw.flatMap((use) => (isRecord(use) && typeof use.node_id === "string" ? [use.node_id] : []))];
  };
  /** The model steps behind a step: named by it, or behind a result it names. */
  const madeBy = new Map(resultTiles.map((tile) => [tile.id, usesOfTile(tile).filter((id) => modelStepIds.has(id))]));
  const feeds = (tile: Tile): string[] => usesOfTile(tile).flatMap((id) => (modelStepIds.has(id) ? [id] : (madeBy.get(id) ?? []))).filter((id) => id !== tile.id);
  const linked = new Set([...prompts, ...agents, ...teams, ...decisions].flatMap((tile) => (feeds(tile).length > 0 ? [tile.id, ...feeds(tile)] : [])));
  // In one conversation a later prompt is sent with the replies before it.
  const conversations = new Map<string, string[]>();
  for (const tile of prompts) {
    const key = tile.step?.sessionId ?? tile.step?.session ?? null;
    if (key) conversations.set(key, [...(conversations.get(key) ?? []), tile.id]);
  }
  for (const together of conversations.values()) if (together.length >= 2) for (const id of together) linked.add(id);
  if (linked.size > 0) out.add("technique", "prompt-chain", [...linked]);
  const withSystemInstructions = [...agents.filter((tile) => (tile.step?.text ?? str(tile.payload.system_prompt)).trim() !== ""), ...systemTiles];
  if (withSystemInstructions.length > 0) out.add("technique", "system-prompt", ids(withSystemInstructions));
  // SV-29 P7: a Decision that says how it was adapted is read by that; one that does not keeps the older reading of its examples.
  // CL-10: Few-shot also needs the examples, or the word that they are in the prompt: the field alone describes a model.
  const adaptationOf = (tile: Tile): string => (isRecord(tile.payload.adaptation) ? str(tile.payload.adaptation.kind) : str(tile.payload.adaptation));
  const fewShot = decisions.filter((tile) => (!adaptationOf(tile) || adaptationOf(tile) === "few_shot") && (truthy(tile.payload.examples) || (isRecord(tile.payload.adaptation) && tile.payload.adaptation.examples_in_prompt === true)));
  if (fewShot.length > 0) out.add("technique", "few-shot-examples", ids(fewShot));
  const zeroShot = decisions.filter((tile) => adaptationOf(tile) === "zero_shot");
  if (zeroShot.length > 0) out.add("technique", "zero-shot", ids(zeroShot));
  if (variableTiles.length > 0) out.add("technique", "prompt-variables", ids(variableTiles));
  // CL-10: only when what is found reaches a step that writes: a dataset beside a classifier is not search-backed answers.
  const writers = [...prompts, ...agents, ...teams];
  const writerIds = new Set(ids(writers));
  const parentOf = (tile: Tile): string | null => tile.node?.parent_id ?? tile.step?.inside?.id ?? null;
  const reachesWriter = (tile: Tile): boolean => writerIds.has(parentOf(tile) ?? "") || writers.some((writer) => usesOfTile(writer).includes(tile.id));
  const retrieval = datasets.filter((tile) => (["retrieval", "rag"].includes(str(tile.payload.use).toLowerCase()) || truthy(tile.payload.chunking, tile.payload.chunk_size)) && reachesWriter(tile));
  if (retrieval.length > 0) out.add("technique", "retrieval-rag", ids(retrieval));
  // SV-29 P7: a Retrieval tile is Embeddings when it names an embedding model (CL-10: a keyword search names none); it is Retrieval (RAG) only when what it finds feeds a prompt or an agent that writes text.
  const retrievals = of("retrieval");
  const embedding = retrievals.filter((tile) => retrievalOf(tile.payload).embeddingModel !== undefined);
  if (embedding.length > 0) out.add("technique", "embeddings", ids(embedding));
  const retrievalIds = new Set(retrievals.map((tile) => tile.id));
  const generating = flattenSteps(steps).filter((step) => (step.kind === "prompt" || step.kind === "agent" || step.kind === "team") && step.uses.some((use) => retrievalIds.has(use.node_id)));
  if (generating.length > 0) out.add("technique", "retrieval-rag", [...retrievalIds, ...generating.map((step) => step.id)]);
  const reranking = decisions.filter((tile) => isRecord(tile.payload.candidates_from));
  if (reranking.length > 0) out.add("technique", "reranking", ids(reranking));
  const attached = flattenSteps(steps).flatMap((step) => (step.kind === "prompt" ? (step.sentWith ?? []).filter((child) => child.kind === "file" && !NOT_A_DOCUMENT.test(child.fileFacts?.name ?? "")) : []));
  if (attached.length > 0) out.add("technique", "long-documents", attached.map((step) => step.id));
  const remembering = agents.filter((tile) => Boolean(tile.step?.memory) || (tile.payload.memory !== true && truthy(tile.payload.memory)));
  if (remembering.length > 0) out.add("technique", "memory", ids(remembering));
  // CL-10: a tool a model can call: given to an agent, inside or used by a model step, connected over MCP, or in the tools a step used.
  const agentsWithTools = agents.filter((tile) => (tile.step?.toolRefs?.length ?? 0) > 0 || truthy(tile.payload.tools));
  const usedTools = [...prompts, ...agents, ...codes].filter((tile) => Array.isArray(tile.payload.tools_used) && tile.payload.tools_used.length > 0);
  const calledTools = toolTiles.filter((tile) => mcpTools.includes(tile) || modelStepIds.has(parentOf(tile) ?? "") || [...writers, ...decisions].some((step) => usesOfTile(step).includes(tile.id)));
  const callers = new Set(ids([...calledTools, ...agentsWithTools, ...usedTools]));
  if (callers.size > 0) out.add("technique", "tool-use", [...callers]);
  if (mcpTools.length > 0) out.add("technique", "mcp", ids(mcpTools));
  // CL-10: two agents and something that joins them: a team, one inside the other, a handoff, or one taking the other's output.
  const agentIds = new Set(ids(agents));
  const joined = new Set<string>();
  for (const team of teams) {
    const members = agents.filter((tile) => parentOf(tile) === team.id);
    if (members.length >= 2) for (const id of [team.id, ...ids(members)]) joined.add(id);
  }
  for (const tile of agents) {
    const others = [parentOf(tile) ?? "", ...usesOfTile(tile), ...handoffsOf(tile.payload).map((handoff) => handoff.to)].filter((id) => id !== tile.id && agentIds.has(id));
    if (others.length > 0) for (const id of [tile.id, ...others]) joined.add(id);
  }
  if (joined.size > 0) out.add("technique", "multi-agent-orchestration", [...joined]);
  // CL-06: a person approving, and steps that wait for it. Starting an agent by hand approves nothing it does.
  const approvals = tiles.filter((tile) => {
    const gate = tile.kind === "manual" ? gateOf(tile.payload) : null;
    return gate !== null && gate.by !== "reviewer" && gate.blocks.length > 0;
  });
  if (approvals.length > 0) out.add("technique", "human-approval-steps", ids(approvals));
  const shaped = [...decisions, ...[...prompts, ...agents].filter((tile) => Boolean(tile.step?.outputShape) || isRecord(tile.payload.output_shape))];
  if (shaped.length > 0) out.add("technique", "structured-output", ids(shaped));
  // CL-10: Classify and Extract are tasks the builder names. A Decision's questions may only illustrate a choice.
  // CL-10: weights changed here. A model tuned elsewhere, or downloaded, is a model this build uses.
  const trainedHere = modelResults.filter((result) => !/\bdownload/i.test(str(result.tile.payload.method)));
  if (trainedHere.length > 0) out.add("technique", "fine-tuning", ids(trainedHere.map((result) => result.tile)));
  for (const tile of tiles) {
    const training = trainingOf(tile.payload.training);
    if (!training) continue;
    for (const technique of trainingTechniques(training)) out.add("technique", technique, [tile.id]);
    if (training.lifecycle && isKnown("lifecycle", training.lifecycle)) out.add("lifecycle", training.lifecycle, [tile.id]);
  }
  // CL-10: what a model wrote, tested against something said in advance. A linter or a plan with no criteria is neither.
  const judged = checks.filter((tile) => {
    const p = tile.payload;
    const aboutModels = truthy(p.graders, p.rows, p.benchmark, p.judge_model, p.gate) || p.reviewer === "model" || truthy(p.model_tested);
    const criteria = truthy(p.passing, p.scoring, p.cases, p.runs, p.total, p.metric, p.test_set) || aboutModels;
    return criteria && (aboutModels || (modelStepIds.size > 0 && !CHECKS_CODE.test(`${str(p.tested)} ${str(p.passing)}`)));
  });
  if (judged.length > 0) out.add("technique", "evaluations", ids(judged));
  const benchmarks = checks.filter((tile) => {
    const benchmark = benchmarkOf(tile.payload.benchmark);
    return benchmark !== null && isBenchmarkRun(benchmark);
  });
  if (benchmarks.length > 0) out.add("technique", "benchmark-evaluation", ids(benchmarks));
  // CL-06: a Check by a model is AI-graded evaluation, never a person's review.
  const modelReviewed = checks.filter((tile) => tile.payload.reviewer === "model");
  if (modelReviewed.length > 0) out.add("technique", "ai-graded-evaluation", ids(modelReviewed));
  // CL-10: a tool an agent may only read with is a rule about its actions; a budget or a number of turns is not.
  const guarded = agents.filter((tile) => isRecord(tile.payload.tool_permissions) && Object.values(tile.payload.tool_permissions).includes("read"));
  if (guarded.length > 0) out.add("technique", "guardrails", ids(guarded));

  /* ── CL-10: models, where they ran, and compute ── */
  const calls = [...prompts, ...agents, ...decisions, ...codes].flatMap((tile) => {
    const setting = isRecord(tile.payload.settings) ? tile.payload.settings.model : undefined;
    const names = [...(tile.step?.models ?? []).map((model) => model.model), tile.step?.model, tile.step?.decision?.model, str(labelOf(setting))].filter((name): name is string => Boolean(name));
    const run = tile.step?.modelRun ?? modelRunOf(tile.payload.modelRun);
    // Code that names no model and no run calls none that is known of.
    if (tile.kind === "code" && names.length === 0 && !run) return [];
    return [{ tile, run, models: names.map(listedModel) }];
  });
  const quantised = calls.filter((call) => QUANTISED.test(call.run?.precision ?? ""));
  if (quantised.length > 0) out.add("technique", "quantised-inference", ids(quantised.map((call) => call.tile)));
  const drafted = calls.filter((call) => call.run?.draft_model);
  if (drafted.length > 0) out.add("technique", "speculative-decoding", ids(drafted.map((call) => call.tile)));

  const usedModels = new Map<ModelVersion, string[]>();
  for (const call of calls) for (const model of call.models) if (model) usedModels.set(model, [...(usedModels.get(model) ?? []), call.tile.id]);
  for (const [model, from] of usedModels) {
    const architecture = modelFacts(model.id)?.architecture ?? {};
    for (const list of ARCHITECTURE_LISTS) if (architecture[list]) out.add(list, architecture[list] as string, from);
  }
  /** One value for every call, or Mixed as soon as two differ. A call that is not known leaves the rest unsaid. */
  const together = (list: List, mixed: string, known: readonly { value: string | null; from: string }[]) => {
    const values = new Set(known.flatMap((one) => one.value ?? []));
    if (values.size > 1) out.add(list, mixed, known.flatMap((one) => (one.value ? [one.from] : [])));
    else if (values.size === 1 && known.every((one) => one.value)) out.add(list, [...values][0], known.map((one) => one.from));
  };
  const perModel = calls.flatMap((call) => (call.models.length > 0 ? call.models : [null]).map((model) => ({ call, model })));
  together("model-access", "mixed-model-access", perModel.map(({ call, model }) => {
    const weights = model ? weightsOf(model) : null;
    return { value: weights === "hosted" ? "hosted-access-only" : weights === "downloadable" ? "weights-downloadable" : null, from: call.tile.id };
  }));
  // An app on the builder's computer that calls a hosted model is hosted, so the model is asked first.
  const placed = perModel.map(({ call, model }) => {
    const said = computeOf(call.tile.payload.compute).find((entry) => entry.stage !== "training" && entry.stage !== "evaluation" && entry.where)?.where;
    const value = model && weightsOf(model) === "hosted" ? "external-hosted-services" : (said ?? (call.run?.where === "computer" ? "on-your-device" : null));
    return { value, from: call.tile.id };
  });
  if (placed.some((one) => one.value === "mixed-local-and-hosted")) out.add("where-it-ran", "mixed-local-and-hosted", placed.flatMap((one) => (one.value ? [one.from] : [])));
  else together("where-it-ran", "mixed-local-and-hosted", placed);
  for (const tile of tiles) for (const entry of computeOf(tile.payload.compute)) if (entry.device_family) out.add("compute", entry.device_family, [tile.id]);

  /* ── CL-10: imported files, read as text ── */
  const imported = files.map((tile) => ({ tile, facts: factsInFile(str(tile.payload.filename) || tile.step?.fileFacts?.name || str(tile.payload.title), str(tile.payload.text)) }));
  const adapters = imported.filter((one) => one.facts.loadsAdapter);
  if (adapters.length > 0) out.add("technique", "lora-application", ids(adapters.map((one) => one.tile)));

  /* ── Modality ── */
  // CL-11: read from one model step at a time: what was sent with it, and what came back from it. A picture elsewhere in the
  // build, a prompt with no reply, and a result nobody linked to a step say nothing. Audio that was sent may be music, so
  // only the builder says a build transcribes.
  const usersOf = (id: string) => (tile: Tile): boolean => parentOf(tile) === id || str(tile.payload.made_by) === id || usesOfTile(tile).includes(id);
  for (const step of [...prompts, ...agents, ...decisions]) {
    const from = usersOf(step.id);
    const sent = new Set([...(step.step?.sentWith ?? []).map((child) => child.id), ...usesOfTile(step)]);
    const given = files.filter((tile) => sent.has(tile.id) || parentOf(tile) === step.id);
    const kindOfFile = (tile: Tile) => tile.step?.fileFacts?.kind ?? fileKindOf(str(tile.payload.filename) || str(tile.payload.title), str(tile.payload.mime));
    const pictures = given.filter((tile) => kindOfFile(tile) === "picture");
    const audio = given.filter((tile) => AUDIO_EXT.test(tile.step?.fileFacts?.name ?? str(tile.payload.title)));
    const tables = given.filter(isDataset);
    const documents = given.filter((tile) => !tables.includes(tile) && ["pdf", "text"].includes(kindOfFile(tile)));
    const made = (list: readonly ResultRead[]) => list.filter((result) => from(result.tile)).map((result) => result.tile);
    const [images, videos, sounds, reports] = [imageResults, videoResults, audioResults, documentResults].map(made);
    const data = made(results.filter((result) => result.file?.kind === "spreadsheet"));
    const wrote = [...(step.step?.reply ? [step] : []), ...reports];
    const code = codes.filter(from);
    const say = (value: string, ...tilesOf: readonly Tile[][]) => {
      if (tilesOf.every((list) => list.length > 0)) out.add("modality", value, ids([step, ...tilesOf.flat()]));
    };
    const onlyText = given.length === 0;
    if (onlyText) for (const [value, list] of [["text-to-text", wrote], ["text-to-code", code], ["text-to-image", images], ["text-to-video", videos], ["text-to-speech", sounds]] as const) say(value, list);
    say("image-to-text", pictures, wrote);
    say("document-to-data", documents, data);
    say("data-to-report", tables, reports);
    if ([[...pictures, ...images], videos, [...audio, ...sounds], documents].filter((list) => list.length > 0).length >= 2) out.add("modality", "multimodal", ids([step, ...pictures, ...images, ...videos, ...audio, ...sounds, ...documents]));
  }

  /* ── Build method ── */
  const sessionApps = new Map<string, string[]>();
  const noteApp = (name: string | null | undefined, from: string[]) => {
    const tool = toolFor(name);
    const method = tool?.buildMethod;
    // CL-10: an app that can run models on a computer is where the app ran, not the model: Where it ran says that.
    // CL-11: an app that can write code can also just chat, so its steps have to show code, a command or a tool.
    if (method && method !== "local-models" && (method !== "ai-coding-agent" || coded(from))) out.add("method", method, from);
    if (name) sessionApps.set(name, from);
  };
  const flat = flattenSteps(steps);
  const didCode = (step: Step): boolean => step.kind === "agent" || step.kind === "code" || Boolean(step.command) || codes.some((tile) => usersOf(step.id)(tile)) || usedTools.some((tile) => tile.id === step.id) || flattenSteps(step.children).some((child) => child.kind === "code");
  const coded = (from: readonly string[]): boolean => (from.length === 0 ? codes.length > 0 || usedTools.length > 0 : flat.some((step) => from.includes(step.id) && didCode(step)));
  const making = build.making ?? {};
  const fromSession = (key: string | undefined): string[] => (key ? flattenSteps(steps).filter((step) => step.sessionId === key || step.session === key).map((step) => step.id) : []);
  for (const session of making.sessions ?? []) noteApp(session.client, fromSession(session.id));
  for (const [key, tool] of Object.entries(making.session_tools ?? {})) noteApp(tool, fromSession(key));
  for (const [key, meta] of Object.entries(making.sessions_meta ?? {})) noteApp(meta?.tool, fromSession(key));
  for (const step of flattenSteps(steps)) {
    if (step.kind === "prompt" && step.tool) noteApp(step.tool, [step.id]);
    if (step.kind === "agent" && step.harness) noteApp(step.harness, [step.id]);
  }
  // SV-27: only an agent the maker said is built in code; Not said says nothing about a harness.
  const ownCode = [...agents.filter((tile) => !tile.step?.harness && !str(tile.payload.harness).trim() && (tile.step?.builtInCode === true || tile.payload.built_in_code === true)), ...toolTiles.filter((tile) => (tile.step?.app?.connection ?? str(tile.payload.connection)) === "code")];
  // CL-11: a tool called from code is the model's API only when the service is one: a weather API is not.
  const modelApis = ownCode.filter((tile) => tile.kind !== "tool" || [MODEL_APIS, "model-families"].includes(stackFor(str(labelOf(tile.payload.service)), "app")?.parent ?? ""));
  if (modelApis.length > 0) out.add("method", "direct-api", ids(modelApis));

  /* ── Actions without approval, and Review (CL-06) ── */
  // Read from the tree only: the steps alone don't say what a tool can do or who approves it.
  const nodes = tiles.flatMap((tile) => (tile.node ? [tile.node] : []));
  const counted = resultTiles.filter((tile) => resultMarksOf({ payload: tile.payload }).counts === true);
  const actions = readActions({ nodes, countedKinds: answered ? counted.map(kindOf) : null });
  for (const said of readReviews({ manual: tiles.filter((tile) => tile.kind === "manual"), results: answered ? counted : resultTiles, isStatic: actions.state === "not_applicable" })) out.add("review", said.value, said.ids);

  /* ── Skill needed ── */
  const longCode = codes.filter((tile) => lines(str(tile.payload.source) || tile.step?.text || "") > SHORT_CODE_LINES);
  const shortCode = codes.filter((tile) => !longCode.includes(tile));
  const commandLine = toolTiles.filter((tile) => /^(cli|command-line|command line)/i.test(str(tile.payload.connection)) || /command.line|\bcli\b/i.test(str(labelOf(tile.payload.service))));
  // CL-02: a repository, its link or owning it, never means Writing code; and no code seen never means No coding.
  // CL-11: running a command someone gives you is setup, not writing code, and a platform that is set up already asks for nothing.
  const writing = longCode;
  const hasRepoUrl = Boolean(build.repo_url?.trim());
  if (writing.length > 0) out.add("skill", "writing-code", ids(writing));
  else {
    const apiKeys = tiles.filter((tile) => tile.payload.api_key_needed === true || tile.step?.decision?.via === "api" || (tile.kind === "code" && /api[_ -]?key/i.test(str(tile.payload.source))));
    const setup = [...apiKeys, ...mcpTools, ...shortCode, ...commandLine, ...ownCode.filter((tile) => tile.kind === "tool")];
    if (setup.length > 0) out.add("skill", "some-setup", ids(setup));
  }

  /* ── Cost to run ── */
  // CL-02: only a stated monthly cost has a monthly band; a day or hour rate is never multiplied into a month. A paid plan
  // named may be the one the builder used, so it never says a reader needs one: it asks (the gap questions).
  const monthly = build.cost_monthly ?? 0;
  const paid = toolTiles.filter((tile) => isPaidPlan(requiredPlanOf(tile)));
  if (monthly > 0) out.add("cost", monthly < 10 ? "extra-usage-under-10-a-month" : monthly <= 50 ? "extra-usage-10-to-50-a-month" : "extra-usage-over-50-a-month");
  // CL-11: no monthly cost says nothing: some of it may be known and the rest left out. It reads Not recorded.

  /* ── Tools and stack ── */
  const stackFrom = new Map<string, { value: string; from: Set<string> }>();
  const noteStack = (name: string | null | undefined, prefer: "app" | "model" | "language", from: string[]) => {
    const clean = (name ?? "").trim();
    if (!clean) return;
    const match = stackFor(clean, prefer);
    const value = match ? match.id : `${CUSTOM_PREFIX}${clean.slice(0, 60)}`;
    const entry = stackFrom.get(value) ?? { value, from: new Set<string>() };
    for (const id of from) entry.from.add(id);
    stackFrom.set(value, entry);
  };
  for (const [name, from] of sessionApps) noteStack(name, "app", from);
  for (const tile of toolTiles) noteStack(str(labelOf(tile.payload.service)) || tile.step?.tool, "app", [tile.id]);
  for (const tile of agents) {
    for (const model of tile.step?.models ?? []) noteStack(model.model, "model", [tile.id]);
    if (tile.step?.model) noteStack(tile.step.model, "model", [tile.id]);
  }
  for (const tile of codes) noteStack(tile.step?.language ?? str(tile.payload.language), "language", [tile.id]);
  // SV-27 P8: deployment providers, inference engines and agent frameworks, each from its tiles.
  for (const entry of deploymentStack(build.tree ?? [])) noteStack(entry.name, "app", [entry.id]);
  for (const tile of [...agents, ...teams, ...prompts, ...codes]) for (const name of engineAndFramework(tile.payload, tile.step?.modelRun?.engine)) noteStack(toolName(name) ?? name, "app", [tile.id]);
  for (const [value, entry] of stackFrom) out.add("stack", value, [...entry.from]);
  // CL-10: a tool only a file names is mentioned until a step shows it used; a package the lists don't know is left out.
  const mentioned = new Set<string>();
  for (const { facts } of imported) {
    const names = [...facts.dependencies.map((name) => [name, "app"] as const), ...(facts.baseModel ? [[facts.baseModel.split("/").pop() as string, "model"] as const] : [])];
    for (const [name, kind] of names) {
      const value = stackFor(name, kind)?.id;
      if (!value || stackFrom.has(value)) continue;
      mentioned.add(value);
      out.add("stack", value, []);
    }
  }

  /* ── The gap questions ── */
  const dismissed = new Set(build.dismissed ?? []);
  const questions: GapQuestion[] = [];
  const ask = (question: GapQuestion) => {
    if (!dismissed.has(question.id)) questions.push(question);
  };
  // CL-02 Part 4: the ids are today's, so a question dismissed before stays dismissed.
  if (hasDeployed && codes.length === 0 && toolTiles.length === 0 && !hasRepoUrl && repository.length === 0) {
    ask({ id: "deployed-no-source", text: GAP_QUESTION_COPY.deployed, action: "add-code", actionLabel: GAP_QUESTION_COPY.addCode });
  }
  const hasRunEvidence = resultTiles.length > 0 || checks.some((tile) => (tile.step?.check?.runs?.length ?? 0) > 0 || truthy(tile.payload.runs, tile.payload.cases));
  for (const tile of scheduled) {
    if (!hasRunEvidence) ask({ id: `trigger-no-run:${tile.id}`, text: GAP_QUESTION_COPY.scheduled, action: "add-run", actionLabel: GAP_QUESTION_COPY.addResult, tileId: tile.id });
  }
  for (const tile of paid) {
    if (!hasCostEntry(tiles, build)) ask({ id: `paid-plan-no-cost:${tile.id}`, text: GAP_QUESTION_COPY.paidPlan, action: "add-cost", actionLabel: GAP_QUESTION_COPY.addCost, tileId: tile.id });
  }
  // Only when a step asks for code to be made or run, and no file is linked: a prompt about Python in prose asks nothing.
  const codeFileLinked = files.some((tile) => (tile.step?.fileFacts?.kind ?? fileKindOf(str(tile.payload.title), str(tile.payload.mime))) === "code") || results.some((result) => result.file?.kind === "code");
  if (codes.length === 0 && !codeFileLinked) {
    for (const tile of prompts) {
      const text = promptTextOf(tile);
      const named = asksForCode(text) ? languageNamedIn(text) : null;
      if (named) {
        ask({ id: `language-no-code:${valueByLabel("stack", named)?.id.split(".").pop() ?? named.toLowerCase()}`, text: GAP_QUESTION_COPY.code(named), action: "add-code", actionLabel: GAP_QUESTION_COPY.addCode });
        break;
      }
    }
  }

  const derived = out.result(mentioned);
  const sized = [...usedModels.keys()].map((model) => model.id).filter((id) => sizeLine(id) !== null);
  if (sized.length > 0 && derived.stack) derived.stack.models = sized;
  if (answered && derived.built) derived.built.marked = true;
  if (actions.value || actions.state || actions.actions.length > 0) {
    derived.autonomy = {
      values: actions.value ? [actions.value] : [],
      from: actions.from,
      scope: scopeOf("autonomy"),
      ...(actions.state ? { state: actions.state } : null),
      actions: actions.actions,
      ...(actions.sendsNothing ? { sends_nothing: true as const } : null),
    };
  }
  return { derived, suggested: suggest.result(), questions };
}
