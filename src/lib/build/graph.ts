// The build graph (UI-P62): the steps both the composer and the build page draw,
// and the writes that change them. design/sandbox/DATA.md is the shape.
//
// A STEP IS A TOP-LEVEL NODE of type prompt, agent_config, team, manual_step or
// code (CA-02 P7), numbered by position from 1. Files, tools, results and the cover's evidence
// node are not steps and are not numbered. Inside an agent, its instructions
// are n.1 and its child prompts n.2 onward; inside a team, its agents are n.1
// onward. There is no third level of numbers.
//
// NOTHING IS STORED THAT CAN BE READ. "Goes into" is derived, a suggestion is
// never written, and a title the maker did not type is null, never filled in.
//
// EVERY WRITE refuses bad input through buildLayerError with a message made of
// identifiers and fixed words only, never the text the maker wrote (CONTRACT §9).

import { replyKindOf, type ReplyKind } from "./replyKind";
import { DEPLOYMENT_KIND_NAME, cleanDeployment, deploymentKindOf, moveMemoryNote, typeOfKind, type DeploymentKind } from "./deployment";
import { agentFieldsRefusal } from "./agentFields";
import {
  GATE_COPY,
  exampleRunOf,
  gateOf,
  handoffsOf,
  hasJob,
  jobOf,
  outputRulesOf,
  rulesFollowedOf,
  teamFieldsRefusal,
  teamInstructionsOf,
  teamWorkFixes,
  waitsForOf,
  workspaceOf,
  type ExampleEntry,
  type Gate,
  type Handoff,
  type Job,
  type RuleFollowed,
  type Workspace,
} from "./teamFields";
// SV-27 P9: the API estimate and measured speed cleaners, registered for `setExtras`.
import "./costFields";
import "./mlRecords";
import { toolAccessOf, type ToolAccount } from "./toolAccess";
import { teamWorkKeysOf } from "./teamLinks";
import { countSaid } from "./agentCounts";
import { definesOfPayload } from "./buildLinks";
import { agentBehaviourOf, atOnceLabel, atOnceLimitOf, behaviourLabel, hasBehaviourKeys, purposeOf, runsFromBehaviour, type AgentBehaviour } from "./agentBehaviour";
import type { Json } from "@/integrations/supabase/types";
import { nodeRow, placeChildNode, placeTopNode } from "./composeCover";
import { PROMPT_TYPE, REPLY_MAX, swapMoves } from "./composePrompts";
import { toolFor, toolName } from "@/lib/tools/registry";
import { goalOf, LEGACY_SESSION_PREFIX, TYPED_SESSION_PREFIX, toolLabel, type MakingSession, type SessionGoal, type SessionMeta } from "./making";
import { getNodeType } from "./nodeTypes";
import { gapProblem } from "./gaps";
import { reorderNodes, upsertNode, type NodeMove } from "./nodes";
import { buildLayerError, type BuildNode, type BuildNodeInsert, type NodeTree } from "./types";
import { modelLabel } from "@/lib/models/registry";
import { HEX_HINT, normaliseHex } from "@/lib/theme/partColour";
import { changesOf, type ChangeRange } from "./changes";
import { modelRunOf, modelRunRefusal, type ModelRun } from "./modelRun";
import { extrasOf, LONG_SESSION_WORDS, type RunFacts, type SessionExtras } from "./sessionFacts";
import { numberSessions } from "./sessionNumbers";
import { failureTypesOf } from "./evalHarness";
import { testsOf, type Tested } from "./stepAnswers";
import { runsOfCasesLine, evalHarnessOf, evalHarnessPatchRefusal, exampleCaseOf, runExtrasOf, runExtrasRefusal, stabilityCounts, STABILITIES, FLAKY_CAUSES, type EvalHarness, type FlakyCause, type RunExtras, type Stability, type StabilityCounts } from "./evalHarness";
import { comparisonOf, comparisonPatchRefusal, hasComparison, type Comparison } from "./comparison";
import { isRetrievalTile, retrievalOf, retrievalPayload, retrievalRefusal, RETRIEVAL_TYPE, type RetrievalFacts } from "./retrieval";
import { PIPELINE_KEYS, accuracyCeiling, pipelinePatchRefusal, pipelinePayload, pipelineRefusal, type PipelineFields } from "./pipelineFields";
import { buildCostOf, costRefusal, ITEM_NOUN_MAX, runCostOf, VOLUME_MAX, volumeOf, type CostFigures, type RunCost, type Volume } from "./cost";
import { helpersOf, helpersRefusal, type Helper } from "./helpers";
import { outputShapeOf, shapeRefusal, type OutputShape } from "./answerShape";
import { traceRefusal, traceUrlOf } from "./trace";
import {
  datasetOf,
  parseRepoUrl,
  repoOf,
  scopeOf,
  scopeValue,
  systemPromptOf,
  type DatasetAccess,
  type DatasetFactKey,
  type DatasetFacts,
  type DatasetReadKey,
  type DatasetSourceKind,
  type DatasetState,
  type DatasetUse,
  type RepoFacts,
  type RepoFetched,
  type RepoOwnership,
  type RepoPinKind,
  type RepoUsage,
  type RepoVisibility,
  type SystemPromptFacts,
  type SystemPromptScope,
} from "./sourceTiles";
import { attachmentsTitle, sentAgainOf, withLinks, type Attachment, type SentAgain } from "./attachments";
import { creditOf, type StepCredit } from "./credit";
import { codeRefusal } from "./codeFields";
import { withCodeViews, type CodeView } from "./codeReader";
import { agentExtrasOf, attachmentsAtOf, checkExtrasOf, cleanExtras, contextOf, patternOf, settingsOf, toolExtrasOf, variablesOf, type PromptContext, type CheckEvidence, type CheckMethod, type CheckModelTested, type CheckReviewer, type CheckScoring, type AgentPattern, type PromptSettings, type PromptVariable, type ToolPermission } from "./tileExtras";
import { canRunWhen, DECISION_TYPE, decisionOf, questionsRefusal, runsWhenOf, runsWhenRefusal, STATE_SAMPLE_MAX, takesOptions, type DecisionAnswer, type DecisionExample, type DecisionFacts, type DecisionQuestion, type DecisionRef, type LowConfidence, type RunsWhen } from "./decision";
import { isSummaryPayload, SUMMARY_COPY } from "./summaryTurn";
import { customEntryOf, labelOf, type CustomEntry } from "./customEntry";
import type { EvidencePayload } from "./evidenceKinds";
import { partOfOf, runsWhereOf, type PartOf } from "./codePart";
import { serverOf, toolModelsOf, type ToolServer } from "./toolServer";
import { PART_KEYS, connectionOfParts, partsOfConnection, runsAtOfParts, storedPartsOf, type ConnectionParts } from "./connectionParts";
import { redactEntry } from "./mcpConfig";
import { toolUsesOf, type ToolUse } from "./toolsUsed";
import { modelsAcross, switchesOf } from "./modelChanges";
import { isVersioned, keepsVersion, usedLinesOf, versionOf, withAgentVersion, withNewVersion } from "./agentVersions";
import { comesBackTogether, insideOrder, orderOf } from "./insideOrder";
import { isSubagentNode, mainOf, nestOrder, promptModelsOf, subagentFactsOf, subagentPatch, subagentsIn, withMainModel, withSubagentModels, RETURNED_MAX, SUBAGENT_ROLE, SUBAGENT_MESSAGES_MAX, type SubagentFacts } from "./stepModels";
import { ranAsOf, routeLinksOf, servedByOf, withRouteTool, withoutRouteRefs, type RouteLink, type RouteRef } from "./routeShape";
import { asksForOf, originOf, type AsksFor, type PromptOrigin } from "./promptOrigin";
import { filePayloadOf, fileRefusal, workflowFactsOf, type FileInput, type WorkflowFacts } from "./workflowFacts";
import type { ReadWorkflow } from "./workflowFile";
import { commandFactsOf, typedCommandOf, commandRefusal, manualCommandOf, type CommandFacts, type CommandInput } from "./commandFacts";
import { triedWithOf, withTried, withoutTried, type Tried } from "./triedWith";
import { approachOf, textFactsOf, textPayloadOf, textRefusal, type PlanLinks, type TextFacts, type TextInput } from "./textFacts";
import { outputEyebrowOf, outputNameOf } from "./outputKind";
import { completenessOf, isMissing, withPart, type Completeness, type PastedPart } from "./completeness";
import { writtenFromOutput } from "./promptWords";
import { valueSourceOf, withOriginal, type ValueSourceFacts } from "./valueSource";
import { ShownError } from "@/lib/auth/authMessages";

export const AGENT_TYPE = "agent_config";
export const TEAM_TYPE = "team";
export const MANUAL_STEP_TYPE = "manual_step";
export const FILE_TYPE = "document";
export const TOOL_TYPE = "integration";
export const RESULT_TYPE = "result";
/** CA-15 P9: a System prompt, a Dataset and a GitHub repository, as tiles. Existing node types; a node is a tile only when its payload says `step: true`. */
export const SYSTEM_PROMPT_TYPE = "system_prompt";
export const DATASET_TYPE = "dataset";
export const REPO_TYPE = "repo";
/** CA-02 P7: lines of code the maker wrote or ran. Never run here. */
export const CODE_TYPE = "code";
/** TR-02: what a step can bring back besides files and code. Their tiles and windows are TR-05's and TR-06's; no registry row is live yet. */
export const COMMAND_TYPE = "command";
export const TEXT_TYPE = "text";
/**
 * CA-03 P5: how the build tested itself. The `eval_run` type that already exists (category evidence); a check is one
 * whose payload says what it tested (`tested`), so an eval run saved before CA-03 reads exactly as it did, not as a step.
 */
export const CHECK_TYPE = "eval_run";

/** CA-04 P2: "file" is a file sent with a step; a file at the top level is the build's, not a step. TR-03: "command" and "text" are only ever pieces a step brought back, never a numbered step. */
export type StepKind = "prompt" | "agent" | "team" | "manual" | "code" | "check" | "file" | "tool" | "decision" | "system_prompt" | "dataset" | "repo" | "retrieval" | "command" | "text";

/** TR-04: "branch" is a session's branch, taken in by a step that joins sessions; its `node_id` is the session's key. */
export type UseKind = "output" | "file" | "tool" | "branch";

/** What a step takes in: another step's output, a file, a tool, or a session's branch. Always by id, never by number. */
export interface Use {
  kind: UseKind;
  node_id: string;
  /** AG-01, an agent's output only: the version of the agent it used. Absent: the version now. */
  agent_version?: number;
}

/** CA-04 P6: "goal" ran until a goal was reached; "script" ran from a script or GitHub, its command or workflow as the detail. */
/**
 * SV-27 P5: "background" runs all the time as a background service (its detail, what it listens for); "ongoing" keeps working on
 * an ongoing goal (its detail, the goal). `channels`: the Channel tiles that start runs, for "event" and "background".
 */
export type RunsHow = "once" | "parallel" | "until" | "schedule" | "event" | "goal" | "script" | "background" | "ongoing";

export interface Runs {
  how: RunsHow;
  count?: number;
  detail?: string;
  /** SV-27 P5: node ids of Channel tiles with `starts_runs`, for "event" and "background". */
  channels?: string[];
}

/** One of an agent's models and what it does there (CA-02 P5). The first is always "main". */
export interface AgentModel {
  model: string;
  role: string;
}

export interface Step {
  id: string;
  kind: StepKind;
  /** "3", or "3.1" inside an agent or a team. */
  number: string;
  /** The maker's title, or null while it is the default. */
  title: string | null;
  defaultTitle: string;
  text: string;
  words: number;
  model: string | null;
  /** The import session a prompt came from; null for one written by hand. */
  sessionId: string | null;
  /**
   * CA-04 P1: the session a top-level step was recorded in: `payload.session` (a session made here, or an imported one
   * a typed prompt was added to), else the import it came from. Null for a step saved before CA-04 with neither:
   * `sessionGroups` reads those into the session they sit in.
   */
  session?: string | null;
  /** The tool a prompt written by hand, or a manual step, names. */
  tool: string | null;
  /** SV-07 P7, a prompt only: Claude Code's summary of an earlier session, drawn as a Summary tile and counted as no prompt. */
  summary?: true;
  /** SW-05 Part 4, a prompt only: the event that started it ("New ticket in Zendesk", `payload.trigger.event`). */
  trigger?: string;
  runs: Runs | null;
  /** SW-07 P2, an agent or a team saved by the Agent progression: when it starts and finishes, and how many at once. */
  behaviour?: AgentBehaviour;
  /** LP-01, an agent or a team: how many could run at once (`at_once_limit`), kept apart from how many did. Absent when nobody said. */
  atOnceLimit?: number | "run";
  /** SW-07 P2, an agent or a team: what it is for, in one line (`payload.purpose`). */
  purpose?: string;
  uses: Use[];
  /** Suggestions the maker dismissed, as "<kind>:<node_id>". */
  dismissed?: string[];
  /** UX-08 P1: the maker marked the step tile still open (`is_gap`); what is missing, in their words (`payload.gap_problem`), "" when none were written. */
  stillOpen?: string;
  /** Synth 08: the step's titled text boxes, in order, read from `payload.text_boxes` (`{ title, text }`). A box with no title is left out: it shows nowhere on the page. */
  boxes?: { title: string; text: string }[];
  children: Step[];
  /** A manual step's picture (its `media_id`), when it has one. */
  mediaId?: string | null;
  /** CA-02 P7, code only: its language (the schema's enum) and its file name. */
  language?: string | null;
  filename?: string | null;
  /** WD-14, code only: what a reader is told of it (the mono line, Changes, Made by, Versions), worked out from the tree. */
  codeView?: CodeView;
  /** LP-09: every version of a file up to this one, oldest first, where it has more than one. Code says it in `codeView.chain`. */
  fileChain?: string[];
  /** CA-02 P7, code only: "start reading here". */
  entrypoint?: boolean;
  /** SV-30 P9, code only: what it belongs to, and where it runs. */
  partOf?: PartOf;
  runsWhere?: string;
  /** AG-01, an agent only: the version its setup is at, when it has had more than one (`agentVersions.ts`). Absent: 1. */
  version?: number;
  /** AG-01: the earlier version of an agent each input used, by the agent's id: "v1", or "v1, not kept". */
  usedVersions?: Readonly<Record<string, string>>;
  /** The same for the agent a prompt sits in or a check tested. */
  usedVersion?: string;
  /** CA-02 P5, an agent only: the tool it ran in, by name (or as typed); null when it names none. */
  harness?: string | null;
  /** SV-27: the agent is built in the maker's own code (no harness), as the maker said (`payload.built_in_code`). */
  builtInCode?: boolean;
  /**
   * CA-02 P5: an agent's models with their roles, when it has more than one. RT-06: a prompt's too, and each subagent's model with
   * the role `subagent`. The first is `main`, except on a step that names no model of its own: that one is its session's
   * (`modelsOnStep` puts it first).
   */
  models?: AgentModel[];
  /** RT-06: this step is a subagent, an agent node inside the step that started it: what it returned and its own messages. */
  subagent?: SubagentFacts;
  /** CA-02 P5, an agent only: the integration nodes it was allowed to call. */
  toolRefs?: string[];
  /** CA-03 P6, an agent only: what it remembers between runs (`payload.memory`), when it says. */
  memory?: string;
  /** CA-05 P9, an agent only: how it tidies its notes (`payload.memory_tidy`), when it says. */
  memoryTidy?: string;
  /** CA-05 P9, an agent only: what it changes each round of "Again until a condition was met" (`payload.changes_each_round`), when it says. */
  changesEachRound?: string;
  /** CA-05 P8: how its model was run (size, where), when the maker said; for a prompt, an agent or code. */
  modelRun?: ModelRun;
  /** CA-05 P7, a file tile only: the cases in it, when it is a test file and they were counted exactly. */
  rows?: number;
  /** CA-05 P1, a prompt only: the words a reader changes (`payload.changes`), as character ranges of `text`. Absent when none. */
  changes?: ChangeRange[];
  /** CA-03 P5, a check only: what it tested, what counts as passing, when it failed, and its runs. */
  check?: CheckFacts;
  /**
   * CA-04 P2: the tiles sent with this step, at the same time, in the same message: the nodes whose `parent_id` is
   * this step (not an agent or a team, whose children keep their meaning), in the order they are numbered. Each can hold more.
   * Absent when it holds none.
   */
  sentWith?: Step[];
  /** Its subagents are numbered among its outputs, after everything sent with it, because every one of both says its place (`insideOrder`). */
  backTogether?: true;
  /** CA-04 P2, a tile inside another: the step it is sent with, as its eyebrow names it ("prompt 2", "order-form.tsx"). */
  inside?: { id: string; label: string };
  /** TR-03: a piece a step brought back (code, a file, a command or a text): the step it sits in, with that step's number. Its own `number` is its place in it, "4.2". */
  madeIn?: { id: string; number: string };
  /** TR-09: a piece an import could not place inside a step: it stands at the end of its session. */
  makerUnknown?: true;
  /** TR-09, a piece that was imported (and a manual step that ran a command): where it came from, and what it said before the builder changed it. */
  source?: ValueSourceFacts;
  /** RE-09: a prompt still as the AI wrote it from the finished project, not one the builder sent. */
  fromOutput?: true;
  /** TR-09, code and a file: what is missing from it, when the record says something is. A command's and a text's are in their facts. */
  missing?: Completeness;
  /** TR-03: the line over a piece a step brought back ("Code · TypeScript · 84 lines", "Plan · Proposed approach"): its first words are what it is called. */
  madeLine?: string;
  /** TR-03, a command or a text that came back: what its node stores, less where it sits, so a copy of it draws the same tile. */
  kept?: Record<string, unknown>;
  /** TR-03, TR-05: how a command ran and what it printed (`commandFactsOf`): a command's own (its `text` is the command), or that of a manual step whose person ran one. */
  command?: CommandFacts;
  /** TR-06, a text only: its words, and for a plan its items and their recorded states. */
  written?: TextFacts;
  /** TR-07, a file only: the workflow it holds. */
  workflow?: WorkflowFacts;
  /** TR-06, a plan in a build: the plan it revises and the plans that revise it, by their numbers (`madePieces`). */
  planLinks?: PlanLinks;
  /** CA-06 P4: the maker's colour for this tile (`payload.colour`, "#RRGGBB"). Absent when it has none; never its parent's. */
  colour?: string;
  /** Synth 09: the tile's titled text boxes (`payload.box_titles`), in the order they were saved. Absent when none has a title. */
  boxTitles?: BoxTitle[];
  /** CS-04 P2: who the piece is credited to: a used suggestion (`payload.credit`) or the build it was copied from (`source_ref`). Absent when neither. */
  credit?: StepCredit;
  /** CA-12 P7, a tool tile only: how it was connected and what it did. Its app is `tool`. */
  app?: ToolTileFacts;
  /** SW-04a, a top-level file tile only: imported, and the reader could not tell which message it was sent with (`payload.unplaced`). */
  unplaced?: true;
  /** CA-12 P8, a file tile only: what kind of file it is, its size and a short preview. */
  fileFacts?: FileTileFacts;
  /** CA-12 P10, a manual step only: where it was done, and its lines (`text` is the same lines joined by line breaks). */
  where?: ManualWhere;
  lines?: string[];
  /** CA-12 P12, a prompt only: what came back (`payload.reply`). */
  reply?: string;
  /** WD-05, a prompt only: whether `reply` is the model's words (`verbatim`) or the builder's summary (`summary`); absent on a prompt saved before. */
  replyKind?: ReplyKind;
  /** CA-15 P2, a prompt or a system prompt: what it ran with (`payload.settings`), and the descriptions given to its `{variables}` (`payload.variables`). */
  settings?: PromptSettings;
  /** SV-30 P3, a prompt: how it was sent when not by the maker, and what the maker says it asks for. */
  origin?: PromptOrigin;
  /** A prompt: the files and pictures attached to the message, in order (File nodes used by this prompt alone). Absent when none. */
  attachments?: Attachment[];
  /** A prompt: the attachments came after the text (`payload.attachments_at`). Absent: before it, as chat apps put them. */
  attachmentsAt?: "after";
  /** A prompt: what the app added that the maker could not see (`payload.context`). Absent when not given. */
  context?: PromptContext;
  asksFor?: AsksFor;
  variables?: PromptVariable[];
  /** LP-02, a File, Code, Workflow or Prompt: the build's links it holds the design of, by id. */
  defines?: string[];
  /** CA-15 P9, a system prompt only: where it applies and its version; `appliesTo` is how many of the build's prompts that reaches. */
  systemPrompt?: SystemPromptFacts & { appliesTo: number };
  /** CA-15 P9, a dataset only: what it is, what it was used for and what it holds. */
  dataset?: DatasetFacts;
  /** CA-15 P9, a GitHub repository only: its address, ownership, what GitHub said and what the maker said. */
  repo?: RepoFacts;
  /** CA-12 P12, a check only: its cases, when it has any. */
  cases?: CheckCase[];
  /** CA-13 P2, a decision only: its questions, what it read and one real answer. */
  decision?: DecisionFacts;
  /** SV-29 P2, a Retrieval tile only: what it indexes, how many it returns and how well. */
  retrieval?: RetrievalFacts;
  /** CA-13 P3, a runtime tile only (agent, team, code, tool, decision): the decision it runs after, and the value it ran on. */
  runsWhen?: RunsWhen;
  /** CA-13 P6, an agent only: the helper models that kept it on track (at most 12). */
  helpers?: Helper[];
  /** CA-13 P5, an agent only: the Code tiles that define it (`payload.defined_in`, node ids), e.g. the file holding `create_deep_agent(...)`. */
  definedIn?: string[];
  /** CA-13 P5, an agent only: a trace link (https only). */
  traceUrl?: string;
  /** CA-13 P14, an agent only: "Installation command", as the maker gave it. A decision keeps its own in `decision`. */
  install?: string;
  /** CA-15 P7, an agent only: what it must not do (`payload.limits`, one per entry), where its output goes (`payload.output`) and a pasted sample run (`payload.sample`). Each absent when not given. */
  limits?: string[];
  output?: string;
  sample?: string;
  /** AG-08, a team only: what it stores of how it worked together, as stored (`teamLinks.ts` reads it). Absent when it says nothing. */
  teamWork?: Record<string, unknown>;
  /** CA-15 P7, a team only: how its agents work together (`payload.pattern`). */
  pattern?: AgentPattern;
  /** SV-28 P1, a team only: the rules every agent in it follows (`payload.system_prompt`). Drawn in the team's head, unnumbered. */
  teamInstructions?: string;
  /** SV-28 P5, a team only: how its agents share files and merge work, and one worked example of work passing between them. */
  workspace?: Workspace;
  exampleRun?: ExampleEntry[];
  /** SV-28 P1, an agent in a team: who it passes work to, and when; and its role (SV-27's `payload.role`), which mentions resolve first. */
  handoffs?: Handoff[];
  role?: string;
  /** SV-28 P3, an agent only: the rules it follows for everything it produces, and the published guidance it follows. */
  outputRules?: string[];
  rulesFollowed?: RuleFollowed[];
  /** SV-28 P3, a prompt inside an agent: what it delivers, where, and whether a person approves it first. */
  job?: Job;
  /** SV-28 P4, a manual step made by Add > Approval: who approves what, and the steps that wait. */
  gate?: Gate;
  /** SV-28 P4: the Approval step this step waits for: its id and its number. */
  waitsFor?: { id: string; number: string };
  /** CA-13 P7, a prompt or an agent: the shape its answer is forced into. */
  outputShape?: OutputShape;
  /** CA-13 P8: what it took to make (any tile) and what it costs to run (a runtime tile): never added together. */
  buildCost?: CostFigures;
  runCost?: RunCost;
  /** SV-29 P5, a runtime tile: how many items it processes a day (`payload.volume`). */
  volume?: Volume;
  /** RT-05, a prompt, an agent or code: its own route (`payload.route`), outermost first. Absent: `routeOf` reads one from the build. */
  route?: RouteLink[];
  /** RT-05: who served the model (`payload.served_by`), and the model that answered (`payload.ran_as`), when the maker said. */
  servedBy?: RouteRef;
  ranAs?: string;
  /** AG-06: the harness's own tools it used (`payload.tools_used`), by their native names. */
  toolsUsed?: ToolUse[];
}

/** CA-12 P7: a tool tile's facts. */
export interface ToolTileFacts {
  connection: ToolConnection | null;
  runsAt: ToolRunsAt | null;
  /** What it was allowed or used to do: "read issues, open pull requests". */
  scopes: string | null;
  /** CA-15 P4: what the connection let it do (`payload.permissions`), the plan it needed (`payload.plan`), the steps to set it up (`payload.setup`) and the tools it could have been (`payload.alternatives`). Absent when not given. */
  permissions?: ToolPermission;
  /** SW-07 P1: whose account it used (`payload.account`); a stored `delegated` reads as the builder's own (`toolAccessOf`). */
  account?: ToolAccount;
  plan?: string;
  setup?: string[];
  alternatives?: string[];
  /** RT-03: the tool is one the registry doesn't list, stored as a custom entry in `service`: its link, where it ran, who made it. */
  custom?: CustomEntry;
  /** RT-04: which MCP server it went through, and the models it ran. Absent when not said. */
  server?: ToolServer;
  models?: (string | CustomEntry)[];
  /** AG-06: the connection's four parts, when they were stored; else they are read from `connection` (`partsOf`). */
  parts?: ConnectionParts;
}

/** CA-12 P8: the kinds of file a tile draws a mark for. */
export type FileKind = "text" | "code" | "pdf" | "picture" | "spreadsheet" | "other";

export interface FileTileFacts {
  kind: FileKind;
  name: string;
  /** Bytes, when known. */
  size: number | null;
  /** The first lines of a text or code file; empty for the rest. */
  preview: string[];
  mediaId: string | null;
}

/** CA-12 P10: where a manual step was done. */
export type WhereKind = "app" | "terminal" | "phone" | "offline" | "site";
/** SW-09: every place a manual step can have been done, in the window's order. */
export const WHERE_KINDS: readonly WhereKind[] = ["app", "terminal", "phone", "offline", "site"];
export interface ManualWhere {
  kind: WhereKind;
  /** The app's name, or the site's. */
  name: string | null;
  /** The site's link, for "another website". */
  url: string | null;
}

/** CA-12 P12: one case of a check: what went in, what was expected, what came out, and whether it passed. */
export interface CheckCase {
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
  /** SV-29 P4: the rule behind the expected answer ("Returns within 30 days of purchase"), up to 160 characters. */
  rule?: string;
  /** SV-29 P4: the name of one of the Check's failure types. */
  failure_type?: string;
  /** SV-29 P4: one case can be marked as the example the build page shows in full. */
  example?: true;
  /** SV-29 P4: the case's result across its runs; with `flaky`, why. */
  stability?: Stability;
  flaky_cause?: FlakyCause;
}

/** CA-03 P5: what a check says, read from its payload. */
export interface CheckFacts {
  tested: string;
  passing: string;
  onFail: string | null;
  passed: number | null;
  total: number | null;
  /** The last run, as saved ("2026-10-12"). */
  runAt: string | null;
  /** CA-05 P7: every run it kept, newest first. Absent when it kept none. */
  runs?: CheckRun[];
  /** CA-05 P7: how many cases the test files sent with it hold, when every file could be counted exactly. */
  cases?: number;
  /** CA-12 P12: the cases the maker wrote down, in order. Absent when there are none. */
  caseList?: CheckCase[];
  /** CA-15 P5: how it was tested, who judged it, how it was scored, the model and version tested, and the evidence kept. Each absent when not given. */
  method?: CheckMethod;
  reviewer?: CheckReviewer;
  /** AG-05: the model, when a model reviewed it. */
  reviewerModel?: string;
  scoring?: CheckScoring;
  modelTested?: CheckModelTested;
  evidence?: CheckEvidence;
  /** SV-29 P3: the test set, the metric, the rows of a comparison of approaches and the design of a controlled experiment. Each only when given. */
  comparison?: Comparison;
  /** SV-29 P4: how many cases and how many runs of each make up "passed of total", when both are given. */
  casesPerRun?: number;
  runsPerCase?: number;
  /** SV-29 P4: the eval harness: failure types, graders, the judge model, the framework, the CI gate. */
  harness?: EvalHarness;
  /** SV-29 P4: how many cases always pass, always fail, are flaky or errored. */
  stability?: StabilityCounts;
  /** SV-29: this Check's measured results came from the build it was copied from: they are the original's, never the copier's. */
  fromOriginal?: true;
  /** SW-08: what it tested (`tests`), else the step whose output it uses, as older checks said it. */
  tests?: Tested;
  /** TR-08: the commands it was tried with. Absent when it says none. */
  tried?: Tried;
}

/** CA-05 P7: one run of a check: the day and how many passed of how many. */
export interface CheckRun extends RunExtras {
  at: string;
  passed: number;
  total: number;
}

export interface SessionGroup {
  /**
   * CA-04 P1: the session's key: its import id, `typed-<uuid>` for one made here, or `typed-legacy-<n>` for a run of an
   * old build's typed prompts (read, never stored). `sessionGroups` always sets it; read it through `groupKey`, which
   * gives a group written by hand (a fixture) the key it had before.
   */
  key?: string;
  /** CA-04 P1: imported, made here, or an old build's run of typed prompts. Read it through `groupKind`. */
  kind?: "import" | "typed" | "legacy";
  /**
   * CA-04 P1: an old build's steps that are not prompts and come before any session. They sit in a group so every
   * step has one, but no head, no number and no lane is drawn for it.
   */
  implicit?: boolean;
  /** null for prompts typed here. */
  sessionId: string | null;
  number: number;
  tool: string | null;
  model: string | null;
  /** RT-06: every model the session ran on, as labels, in order, when it changed part way (`model_changes`). `model` is the first. */
  models?: string[];
  /** RT-06: the models its subagents ran on, as labels, and how many subagents ran on each. Absent when it started none. */
  subagents?: { model: string | null; count: number }[];
  /** RT-08: each change of model part way, with the step it began at. Absent when it never changed. */
  switches?: { model: string; from: string }[];
  /** RT-08: the models its prompts named for themselves, as labels, that are none of the session's. Absent when there are none. */
  stepModels?: string[];
  /** SW-06a P1: an imported session whose model the builder picked (`sessions_meta[key].model`), which wins over the import's. */
  ownModel?: boolean;
  /** SW-06a P1: with `ownModel`, the model the import gave, as a label: its prompts still carry it, and it is no override of theirs. */
  importModel?: string | null;
  /** The session's date, or "typed here" for prompts with no session. */
  startedAt: string | null;
  /** CA-04 P1: every top-level step in the session, not only its prompts. */
  stepNumbers: string[];
  /** CA-04 P6: what the session worked until, when the maker said. */
  goal?: SessionGoal;
  /** CA-05: what the maker or a result file said of it: cost, tokens, background, started with, at the same time as. Absent when nothing was. */
  extras?: SessionExtras;
  /** CA-05 P2: the session's own text in words, kept only when it is long enough to say so. */
  longWords?: number;
  /** CA-06 P4: the maker's colour for the session (`sessions_meta[key].colour`). Absent when it has none. */
  colour?: string;
  /** CA-14 P1: the maker's title for the session (`sessions_meta[key].title`), 1 to 80 characters. Absent when it has none. */
  title?: string;
  /** SV-21: the maker opened the session as a request (`sessions_meta[key].open`). Absent when they did not. */
  open?: { problem: string };
  /** SV-30 P6: what the import showed of it: its turns, and the compaction summaries among them. Never stored. */
  run?: RunFacts;
  /**
   * CA-12: the session has an entry in `sessions_meta`. A session added the CA-12 way is given one, so its head is always
   * drawn; an old build's lone imported session has none and is drawn as it was, without a head.
   */
  marked?: boolean;
}

/** Where the date would be, for prompts written by hand. */
export const TYPED_HERE = "typed here";

export const TITLE_MAX = 80;
/** AG-08: how many ran at once is any whole number; a count says what it counts, so nothing caps it. */
export const RUNS_COUNT_MIN = 1;
export const RUNS_COUNT_MAX = Number.MAX_SAFE_INTEGER;
export const UNTIL_DETAIL_MAX = 80;
export const WHEN_DETAIL_MAX = 60;
export const MANUAL_TOOL_MAX = 40;
/** CA-02 P7: the longest code a step holds, and its file name. */
export const CODE_MAX = 100_000;
export const CODE_FILENAME_MAX = 120;
/** CA-02 P7: the code node type's `language` enum, as seeded in 20260823130000_node_type_registry_seed.sql. */
export const CODE_LANGUAGES = ["ts", "tsx", "js", "jsx", "python", "sql", "json", "yaml", "bash", "html", "css", "other"] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];
/** CA-02 P5: the longest harness name and role a maker can type. */
export const HARNESS_MAX = 40;
export const ROLE_MAX = 40;
/** CA-02 P5: an agent names four models at most. */
export const AGENT_MODELS_MAX = 4;
/** CA-03 P6: the longest "What it remembers". */
export const MEMORY_MAX = 200;
/** CA-05 P9: the longest "How it tidies its notes" and "What it changes each round". */
export const MEMORY_TIDY_MAX = 120;
export const CHANGES_EACH_ROUND_MAX = 120;
export const MANUAL_TEXT_MAX = 140;

const NODE_TYPE_MISSING = "That needs the Deploy queue item from UI-P61.";
/** CA-13 P1: said when Add › Decision is refused because the `decision` node type is not live yet. */
export const DECISION_TYPE_MISSING = "Decisions need the CA-13 database change. Ask Lovable to apply it.";

const USE_KINDS: readonly UseKind[] = ["output", "file", "tool", "branch"];
const RUNS_HOWS: readonly RunsHow[] = ["once", "parallel", "until", "schedule", "event", "goal", "script", "background", "ongoing"];

/** SV-27 P5: the longest a background service's detail and an ongoing goal are. */
export const BACKGROUND_DETAIL_MAX = 80;
export const ONGOING_DETAIL_MAX = 120;
/** The most Channel tiles a way of running names. */
export const RUNS_CHANNELS_MAX = 10;

/** SV-27 P5: the ways of running that a message on a channel can start. */
export const runsTakeChannels = (how: RunsHow | null | undefined): boolean => how === "event" || how === "background";

/** CA-04 P6: the longest command or workflow a step that ran from a script keeps. */
export const SCRIPT_DETAIL_MAX = 4000;

type Payload = Record<string, Json | undefined>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const payloadOf = (node: Pick<BuildNode, "payload">): Payload => (isRecord(node.payload) ? (node.payload as Payload) : {});

const stringOf = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

/** SW-05a answer 2: the event that started a step, `payload.trigger.event`, trimmed; null when there is none. */
export const triggerEventOf = (payload: Record<string, unknown>): string | null => {
  const trigger = payload.trigger;
  if (!trigger || typeof trigger !== "object" || Array.isArray(trigger)) return null;
  const event = (trigger as Record<string, unknown>).event;
  return typeof event === "string" && event.trim() ? event.trim() : null;
};

// G4: a refusal is our own sentence, so the screen may show it (screenError reads ShownError through the cause chain).
const refuse = (operation: string, message: string): Error => buildLayerError(operation, new ShownError(message));

/** Synth 08: the titled text boxes a step's payload holds; a box with no title or no text is not read. */
export function titledBoxesOf(payload: Record<string, unknown>): { title: string; text: string }[] {
  const list = payload.text_boxes;
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const { title, text } = entry as Record<string, unknown>;
    return typeof title === "string" && title.trim() && typeof text === "string" && text.trim() ? [{ title: title.trim(), text }] : [];
  });
}

/** Words in a text, split on whitespace. */
export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

// --- reading ------------------------------------------------------------------

/** The uses a node lists, in order. Entries that are not a known kind and an id are skipped, and a repeat is read once. */
export function usesOf(node: Pick<BuildNode, "payload">): Use[] {
  const raw = payloadOf(node).uses;
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Use[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const { kind, node_id: nodeId } = entry;
    if (typeof nodeId !== "string" || !nodeId || !USE_KINDS.includes(kind as UseKind)) continue;
    const key = `${kind}:${nodeId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // AG-01: the version of the agent it used stays with the input through every rewrite of the list.
    const version = entry.agent_version;
    out.push({ kind: kind as UseKind, node_id: nodeId, ...(typeof version === "number" && Number.isInteger(version) && version > 0 ? { agent_version: version } : null) });
  }
  return out;
}

/** The step that makes a file, or null for a file nobody makes. Read from the file; the step stores nothing. */
export function madeByOf(node: Pick<BuildNode, "payload">): string | null {
  return stringOf(payloadOf(node).made_by);
}

/** TR-02: what a step can bring back: files (a workflow is one), code, commands and text (a plan is one). */
export const OUTPUT_TYPES: ReadonlySet<string> = new Set([FILE_TYPE, CODE_TYPE, COMMAND_TYPE, TEXT_TYPE]);

/** What `makersOf` reads of a node: a tree's node, or a flat row a feed card holds. */
type MakerRow = Pick<BuildNode, "id" | "type" | "parent_id"> & { position?: number | null; payload?: unknown; source_ref?: unknown; children?: readonly MakerRow[] };

/** The session a node says it is in. */
export const sessionKeyOf = (node: Pick<MakerRow, "payload" | "source_ref">): string | null => (isRecord(node.payload) ? stringOf(node.payload.session) : null) ?? (isRecord(node.source_ref) ? stringOf(node.source_ref.import_session_id) : null);

/**
 * TR-02: whether what is stored on a piece says this prompt wrote it. Two records do: the transcript turn it was read from is the reply
 * to the prompt's turn, in the same transcript; or the builder's "What did you ask?" on the code is the prompt's own words.
 */
function saysWrittenBy(piece: MakerRow, prompt: MakerRow): boolean {
  const from = isRecord(piece.source_ref) ? piece.source_ref : {};
  const asked = isRecord(prompt.source_ref) ? prompt.source_ref : {};
  if (typeof from.session_id === "string" && from.session_id && from.session_id === asked.session_id && typeof asked.index === "number" && from.index === asked.index + 1) return true;
  const words = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
  const ask = isRecord(piece.payload) ? words(piece.payload.ask) : "";
  return ask !== "" && ask === words(isRecord(prompt.payload) ? prompt.payload.text : "");
}

/** Read once per tree: every reader of a build asks, and a build can hold many pieces. */
const makersByTree = new WeakMap<readonly MakerRow[], ReadonlyMap<string, string>>();

/**
 * TR-02 (tile rule Decision 3): the step that brought back each output, as output id to step id. `made_by` says it. An old build's code
 * with no `made_by` that comes directly after a prompt in the same session, and whose own record says that prompt wrote it
 * (`saysWrittenBy`), is that prompt's output. When nothing says so it is left out, and stays where it was; no other step may stand
 * between the two. Worked out when read, never stored. A command or a text nested in a step is that step's output.
 */
export function makersOf(tree: readonly MakerRow[]): ReadonlyMap<string, string> {
  const known = makersByTree.get(tree);
  if (known) return known;
  const out = new Map<string, string>();
  makersByTree.set(tree, out);
  for (const node of tree) {
    if (node.parent_id === null) continue;
    if (node.type === COMMAND_TYPE || node.type === TEXT_TYPE) out.set(node.id, node.parent_id);
  }
  for (const node of tree) for (const child of node.children ?? []) if (child.type === COMMAND_TYPE || child.type === TEXT_TYPE) out.set(child.id, node.id);
  const placed = tree.filter((node) => node.parent_id === null).sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
  let prompt: MakerRow | null = null;
  for (const node of placed) {
    if (isSetupNode(node.payload)) continue;
    const by = OUTPUT_TYPES.has(node.type) ? stringOf(isRecord(node.payload) ? node.payload.made_by : null) : null;
    if (by && by !== node.id) {
      out.set(node.id, by);
      if (by !== prompt?.id) prompt = null;
      continue;
    }
    if (node.type === CODE_TYPE && prompt && sessionKeyOf(node) === sessionKeyOf(prompt) && saysWrittenBy(node, prompt)) {
      out.set(node.id, prompt.id);
      continue;
    }
    // A file sent with the prompt is part of its message, so it does not stand between the two.
    if (prompt && node.type === FILE_TYPE && isRecord(node.payload) && node.payload.attached === true) continue;
    prompt = node.type === PROMPT_TYPE ? node : null;
  }
  return out;
}

/**
 * Every made file of a tree, as file id to the id of the step that makes it. WD-11 (Decision 20): code a step made is read the same
 * way, so a made piece of code is an output like a made file. TR-02: read through `makersOf`, so an old build's code is too.
 */
export function madeFilesOf(tree: readonly Pick<BuildNode, "id" | "type" | "parent_id" | "payload">[]): Map<string, string> {
  const makers = makersOf(tree);
  return new Map(tree.flatMap((node) => ((node.type === FILE_TYPE || node.type === CODE_TYPE) && node.parent_id === null && makers.has(node.id) ? [[node.id, makers.get(node.id) as string]] : [])));
}

/** Every made file of a tree, as file id to its name. */
export function madeFileNamesOf(tree: readonly Pick<BuildNode, "id" | "type" | "parent_id" | "payload">[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const [id] of madeFilesOf(tree)) {
    const node = tree.find((candidate) => candidate.id === id);
    const name = node ? (node.type === CODE_TYPE ? stringOf(payloadOf(node).filename) : stringOf(payloadOf(node).title)) : null;
    if (name) out.set(id, name);
  }
  return out;
}

/** How a step runs, or null for a value that is not a Runs. A null `runs` means "once". */
export function parseRuns(value: unknown): Runs | null {
  if (!isRecord(value) || !RUNS_HOWS.includes(value.how as RunsHow)) return null;
  const runs: Runs = { how: value.how as RunsHow };
  if (runs.how === "parallel" && typeof value.count === "number" && Number.isFinite(value.count)) runs.count = value.count;
  if (runs.how === "until" || runs.how === "schedule" || runs.how === "event" || runs.how === "script" || runs.how === "background" || runs.how === "ongoing") {
    const detail = stringOf(value.detail)?.trim();
    if (detail) runs.detail = detail;
  }
  if (runsTakeChannels(runs.how) && Array.isArray(value.channels)) {
    const channels = [...new Set(value.channels.filter((id): id is string => typeof id === "string" && id.length > 0))].slice(0, RUNS_CHANNELS_MAX);
    if (channels.length > 0) runs.channels = channels;
  }
  return runs;
}

const AT_MOST = /\s*·\s*at most (\d+) times?$/;

/** An "until" detail split into its condition and its "at most" count. A detail saved without one reads as it was. */
export function untilParts(detail: string | null | undefined): { condition: string; atMost: number | null } {
  const text = (detail ?? "").trim();
  const match = AT_MOST.exec(text);
  if (!match) return { condition: text, atMost: null };
  const n = Number(match[1]);
  return { condition: text.slice(0, match.index).trim(), atMost: Number.isInteger(n) ? n : null };
}

/** An "until" detail from its condition and its count: "until the review has no changes · at most 3 times". */
export function untilDetail(condition: string, atMost: number | null): string {
  const said = condition.trim();
  if (atMost === null) return said;
  const times = `at most ${atMost} ${atMost === 1 ? "time" : "times"}`;
  return said ? `${said} · ${times}` : times;
}

/** "until every claim has a source", whether or not the maker typed the "until". */
export function untilClause(detail: string): string {
  const said = detail.trim();
  return /^until\b/i.test(said) ? said : `until ${said}`;
}

/**
 * The words that say how a step ran (CA-03 P3), as the List, the Map and the build page show them. "When I asked"
 * is the normal case and shows nothing: an empty string. Nothing stored changes; only the words.
 */
export function runsLabel(runs: Runs | null | undefined, behaviour?: AgentBehaviour | null): string {
  // SW-07 P2: the new keys, when the agent holds them.
  if (behaviour) return behaviourLabel(behaviour);
  const detail = runs?.detail ? ` · ${runs.detail}` : "";
  switch (runs?.how) {
    case "parallel":
      return typeof runs.count === "number" ? atOnceLabel(runs.count) : "Several at the same time";
    case "until":
      return runs.detail ? `Again ${untilClause(runs.detail)}` : "Again until a condition was met";
    case "schedule":
      return `On a schedule${detail}`;
    case "event":
      return `When something happened${detail}`;
    case "goal":
      return "Until a goal was reached";
    case "script":
      return "From a script or GitHub";
    case "background":
      return `All the time, as a background service${detail}`;
    case "ongoing":
      return `Keeps working on an ongoing goal${detail}`;
    default:
      return "";
  }
}

/** The lead word of "changes its checklist each round": a determiner is lowered so the clause reads on from "changes". */
const DETERMINERS = /^(its|their|his|her|our|my|your|the|this|these|a|an)\b/i;

/** CA-05 P9: "changes its checklist each round", from what the maker typed ("Its checklist"). */
export function changesEachRoundClause(text: string): string {
  const said = text.trim();
  return `changes ${DETERMINERS.test(said) ? said.charAt(0).toLowerCase() + said.slice(1) : said} each round`;
}

/**
 * How a step runs, as its line reads it: the way it runs (`runsLabel`), and for an agent that runs again until a
 * condition was met, what it changes each round: "Again until the review has no changes · at most 3 times · changes
 * its checklist each round". LP-01: then the limit on how many at once, when an agent or a team has one.
 */
export function stepRunsLabel(step: Pick<Step, "runs" | "changesEachRound" | "behaviour" | "atOnceLimit">): string {
  const base = runsLabel(step.runs, step.behaviour);
  const said = base && step.runs?.how === "until" && step.changesEachRound ? `${base} · ${changesEachRoundClause(step.changesEachRound)}` : base;
  return [said, countSaid("limit", step.atOnceLimit)].filter(Boolean).join(" · ");
}

const KIND_OF_TYPE: Record<string, StepKind> = {
  [PROMPT_TYPE]: "prompt",
  [AGENT_TYPE]: "agent",
  [TEAM_TYPE]: "team",
  [MANUAL_STEP_TYPE]: "manual",
  [CODE_TYPE]: "code",
  [CHECK_TYPE]: "check",
  [DECISION_TYPE]: "decision",
  /* SV-29 P2: a Retrieval tile; a configuration saved before has no `step: true` and is not a step (`isStepNode`). */
  [RETRIEVAL_TYPE]: "retrieval",
};

/** The word for each kind of step: "Prompt", "Dataset". SW-02: the place line reads it after the number. */
export const KIND_NAME: Record<StepKind, string> = {
  prompt: "Prompt",
  agent: "Agent",
  team: "Team",
  manual: "Manual step",
  code: "Code",
  check: "Check",
  file: "File",
  tool: "Tool",
  decision: "Decision",
  system_prompt: "System prompt",
  dataset: "Dataset",
  repo: "GitHub repository",
  retrieval: "Retrieval",
  command: "Command",
  text: "Text",
};

/** CA-03 P5: an eval run is a check, and a step, only when it says what it tested. */
const isCheckPayload = (payload: unknown): boolean => isRecord(payload) && typeof payload.tested === "string" && payload.tested.trim().length > 0;

/** CA-04 P4: part of a session's setup (setup.ts): never a step, though a rule is code. */
const isSetupNode = (payload: unknown): boolean => isRecord(payload) && isRecord(payload.setup);

/**
 * CA-12 P7, P8: a tool or a file is a step (a tile in a session) only when it was added from Add: its payload says
 * `step: true`. Tools an agent names (`toolRefsFor`), a file dropped into Sources and every tool and file saved before CA-12
 * have no such key, so they are not tiles and nothing numbered moves.
 */
export const isStepTile = (node: Pick<BuildNode, "type"> & { payload?: unknown }): boolean =>
  (node.type === TOOL_TYPE || node.type === FILE_TYPE || node.type in SOURCE_KIND) && isRecord(node.payload) && node.payload.step === true && !isSetupNode(node.payload);

/** CA-15 P9: the node types that are tiles only when added from Add (`step: true`), so every node of these types saved before reads as it did. */
const SOURCE_KIND: Record<string, StepKind> = { [SYSTEM_PROMPT_TYPE]: "system_prompt", [DATASET_TYPE]: "dataset", [REPO_TYPE]: "repo" };

/** The kind a node is drawn as: a step tile's own, else the kind of its type; undefined for a node that is not a step. */
export const kindOfNode = (node: Pick<BuildNode, "type"> & { payload?: unknown }): StepKind | undefined =>
  node.type === TOOL_TYPE && isStepTile(node) ? "tool" : node.type === FILE_TYPE ? "file" : node.type in SOURCE_KIND && isStepTile(node) ? SOURCE_KIND[node.type] : KIND_OF_TYPE[node.type];

const isStepNode = (node: Pick<BuildNode, "type"> & { payload?: unknown }): boolean =>
  (node.type in KIND_OF_TYPE && (node.type !== CHECK_TYPE || isCheckPayload(node.payload)) && (node.type !== RETRIEVAL_TYPE || isRetrievalTile(node.payload)) && !isSetupNode(node.payload)) || isStepTile(node);

/**
 * SW-05 (README Decisions 3, 13, 16): the kinds a session can make as its output. One the builder set up and used is a step; one whose
 * `payload.made_by` is set was made by the session and is "Made in this session", unnumbered, below the session's steps.
 */
export const BUILT_KINDS: ReadonlySet<StepKind> = new Set<StepKind>(["agent", "team", "retrieval", "decision"]);

/**
 * TR-09 Part 3 (tile rule Decision 12): what an import brought in and could not place inside a step. It stands at the end of its session
 * under "Producing step not recorded", takes no number, and keeps its id when the builder moves it into a step (`placeInStep`). Code and
 * a file say so (`payload.unplaced`), since either can stand on its own; a command and a text are only ever something a step brought back.
 */
export const isMakerUnknown = (node: MakerRow, makers: ReadonlyMap<string, string>): boolean => {
  if (node.parent_id !== null || !OUTPUT_TYPES.has(node.type) || makers.has(node.id) || isSetupNode(node.payload)) return false;
  if (node.type === COMMAND_TYPE || node.type === TEXT_TYPE) return true;
  const payload = isRecord(node.payload) ? node.payload : {};
  // A File tile the reader could not match to a message is its own case: "Not sent with a step" (SW-04a).
  return payload.unplaced === true && payload.step !== true && payload.attached !== true;
};

/** SW-05: a top-level node a session made as its output (an agent, team, retrieval or decision with `made_by`). Never a File. */
export const isBuiltNode = (node: Pick<BuildNode, "type" | "parent_id"> & { payload?: unknown }): boolean => {
  const kind = kindOfNode(node);
  return node.parent_id === null && kind !== undefined && BUILT_KINDS.has(kind) && isStepNode(node) && madeByOf(node as Pick<BuildNode, "payload">) !== null;
};

/** WD-11 (Decisions 18, 20): a top-level piece of code a step made. It is that step's output, never a step of its own. `makers` is `makersOf`. */
export const isMadeCodeNode = (node: Pick<BuildNode, "id" | "type" | "parent_id">, makers: ReadonlyMap<string, string>): boolean =>
  node.type === CODE_TYPE && node.parent_id === null && makers.has(node.id);

/**
 * TR-02 (tile rule Decision 3): the outputs drawn inside their step, so never as a step of their own: made code, and a made file whose
 * step is one of the build's steps. A File tile whose maker is not (a prompt inside an agent, a step that is gone) stays where it was.
 * TR-09: nor is code whose step nobody recorded.
 */
function outputsInSteps(tree: readonly MakerRow[]): ReadonlySet<string> {
  const makers = makersOf(tree);
  const tops = new Set(tree.filter((node) => node.parent_id === null && isStepNode(node) && !makers.has(node.id)).map((node) => node.id));
  return new Set(tree.flatMap((node) => (isMadeCodeNode(node, makers) || isMakerUnknown(node, makers) || (node.type === FILE_TYPE && node.parent_id === null && tops.has(makers.get(node.id) ?? "")) ? [node.id] : [])));
}

/** SW-05 Part 2: the usages of a repository that make it part of the session's setup when no step names it. */
export const REPO_SETUP_USAGES: ReadonlySet<string> = new Set(["dependency", "tool", "docs", "copied", "fork"]);

/** A repository tile's usages, as stored (`payload.usage`, `REPO_USAGES` in sourceTiles.ts). */
export const repoUsagesOf = (node: { payload?: unknown }): string[] =>
  isRecord(node.payload) && Array.isArray(node.payload.usage) ? node.payload.usage.filter((use): use is string => typeof use === "string") : [];

/**
 * SW-05 Part 2: a repository tile at the top of the build that is setup by its Usage: Installed as a dependency, Ran as a tool or MCP
 * server, Followed its documentation, or Copied or Forked with no step named (a repository sent with a step is nested in it). One
 * Provided as model context needs a step to be sent with, so it stays a step; one with no Usage stays where it is. Needs a session.
 */
export const isSetupRepoNode = (node: Pick<BuildNode, "type" | "parent_id"> & { payload?: unknown }): boolean => {
  if (node.parent_id !== null || node.type !== REPO_TYPE || !isStepTile(node)) return false;
  const usages = repoUsagesOf(node);
  return usages.length > 0 && usages.every((use) => REPO_SETUP_USAGES.has(use)) && isRecord(node.payload) && typeof node.payload.session === "string" && node.payload.session.length > 0;
};

/** SW-05a answer 1: the Usage of a repository that needs a step to be sent with ("Provided as model context"). */
export const REPO_CONTEXT_USAGE = "context";

/**
 * SW-05a answer 1: a repository Provided as model context, at the top of the build, in a session, that the builder has not answered.
 * It is never a step of its own by guess: it keeps its place, unnumbered, under the session's "Not sent with a step" until it is sent
 * with a step (nested, so no longer at the top) or left as its own step (`payload.own_step`, after which it is a numbered step).
 */
export const isContextRepoNode = (node: Pick<BuildNode, "type" | "parent_id"> & { payload?: unknown }): boolean => {
  if (node.parent_id !== null || node.type !== REPO_TYPE || !isStepTile(node) || !isRecord(node.payload)) return false;
  if (node.payload.own_step === true || typeof node.payload.session !== "string" || !node.payload.session) return false;
  return repoUsagesOf(node).includes(REPO_CONTEXT_USAGE);
};

/** SW-05: a top-level node that is drawn somewhere other than among the numbered steps: built in a session, or setup. A made output is `outputsInSteps`. */
export const sitsOffSteps = (node: Pick<BuildNode, "type" | "parent_id"> & { payload?: unknown }): boolean =>
  isBuiltNode(node) || isSetupRepoNode(node) || isContextRepoNode(node);

const numberOf = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** The most runs a check keeps, and the most its line shows. */
export const CHECK_RUNS_KEPT = 20;
export const CHECK_RUNS_SHOWN = 5;

/** A check's runs, read defensively and newest first; an entry that is not a real day and two whole numbers is left out. */
export function checkRunsOf(value: unknown): CheckRun[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((entry) => {
      if (!isRecord(entry) || typeof entry.at !== "string" || !isIsoDay(entry.at)) return [];
      const { passed, total } = entry;
      if (typeof passed !== "number" || typeof total !== "number" || !Number.isInteger(passed) || !Number.isInteger(total)) return [];
      if (passed < 0 || total < 0 || total > CHECK_RUNS_MAX || passed > total) return [];
      return [{ at: entry.at, passed, total, ...runExtrasOf(entry) }];
    })
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, CHECK_RUNS_KEPT);
}

/** CA-05 P7: "31 of 40 → 37 of 40 → 40 of 40", the latest five runs oldest first; null for fewer than two. */
export function checkHistoryLine(runs: readonly CheckRun[] | undefined): string | null {
  if (!runs || runs.length < 2) return null;
  return [...runs]
    .slice(0, CHECK_RUNS_SHOWN)
    .reverse()
    .map((run) => `${run.passed} of ${run.total}`)
    .join(" → ");
}

/** A check's facts, read defensively. */
function checkFacts(payload: Payload, cases: readonly CheckCase[] = []): CheckFacts {
  const runs = checkRunsOf(payload.runs);
  const harness = evalHarnessOf(payload);
  const stability = stabilityCounts(cases);
  // SV-29 P4: with cases and runs per case, the total is cases × runs per case and the passed count is the runs' (the newest run's).
  const perCase = cases.length > 0 && harness?.runsPerCase ? harness.runsPerCase : null;
  // CA-12 P12: when cases are given, "passed of total" is worked out from them.
  const counted = cases.length > 0 && !perCase ? casesTotals(cases) : null;
  return {
    tested: stringOf(payload.tested)?.trim() ?? "",
    passing: stringOf(payload.passing)?.trim() ?? "",
    onFail: stringOf(payload.on_fail)?.trim() || null,
    passed: counted ? counted.passed : numberOf(payload.passed),
    total: counted ? counted.total : perCase ? cases.length * perCase : numberOf(payload.total),
    ...(perCase ? { casesPerRun: cases.length, runsPerCase: perCase } : null),
    ...(harness ? { harness } : null),
    ...(stability ? { stability } : null),
    runAt: stringOf(payload.run_at)?.trim() || null,
    ...(runs.length > 0 ? { runs } : null),
    ...(cases.length > 0 ? { caseList: [...cases] } : null),
    ...checkExtrasOf(payload),
    ...(hasComparison(payload) ? { comparison: comparisonOf(payload) } : null),
    ...(payload.from_original === true ? { fromOriginal: true as const } : null),
    ...(testedByCheck(payload) ? { tests: testedByCheck(payload) as Tested } : null),
    ...(triedWithOf(payload) ? { tried: triedWithOf(payload) as Tried } : null),
  };
}

/** SW-08: what a check tested: its `tests`, else the step whose output it uses (what `testedStep` wrote before SW-08). */
export function testedByCheck(payload: unknown): Tested | null {
  const said = testsOf(payload);
  if (said) return said;
  const uses = payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as Payload).uses : null;
  const output = Array.isArray(uses) ? uses.find((use) => use && typeof use === "object" && (use as Payload).kind === "output" && typeof (use as Payload).node_id === "string") : null;
  return output ? { node: (output as Payload).node_id as string } : null;
}

const byPosition = <T extends Pick<BuildNode, "position">>(nodes: readonly T[]): T[] =>
  [...nodes]
    .filter((node) => typeof node.position === "number")
    .sort((a, b) => (a.position as number) - (b.position as number));

/** An agent's models, read defensively: entries without a model are skipped. */
export function agentModelsOf(payload: Record<string, unknown>): AgentModel[] {
  const raw = payload.models;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const model = stringOf(entry.model)?.trim();
    if (!model) return [];
    return [{ model, role: stringOf(entry.role)?.trim() || "main" }];
  });
}

/** The integration nodes an agent's `tools` list names, in order. */
export function toolRefsOf(payload: Record<string, unknown>): string[] {
  const raw = payload.tools;
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const entry of raw) {
    const ref = isRecord(entry) ? stringOf(entry.tool_ref) : null;
    if (ref && !out.includes(ref)) out.push(ref);
  }
  return out;
}

/** The agent-only facts of a step (CA-02 P5, CA-03 P6); an old agent with none of them reads as it always did. */
function agentFacts(payload: Payload): Pick<Step, "version" | "harness" | "builtInCode" | "models" | "toolRefs" | "memory" | "memoryTidy" | "changesEachRound" | "limits" | "output" | "sample"> {
  const harness = stringOf(payload.harness)?.trim();
  const models = agentModelsOf(payload);
  const toolRefs = toolRefsOf(payload);
  const memory = stringOf(payload.memory)?.trim();
  const memoryTidy = stringOf(payload.memory_tidy)?.trim().slice(0, MEMORY_TIDY_MAX);
  const changesEachRound = stringOf(payload.changes_each_round)?.trim().slice(0, CHANGES_EACH_ROUND_MAX);
  return {
    ...(versionOf(payload) > 1 ? { version: versionOf(payload) } : null),
    harness: harness ? (toolName(harness) ?? harness) : null,
    ...(!harness && payload.built_in_code === true ? { builtInCode: true } : null),
    ...(models.length > 1 ? { models } : null),
    ...(toolRefs.length ? { toolRefs } : null),
    ...(memory ? { memory } : null),
    ...(memoryTidy ? { memoryTidy } : null),
    ...(changesEachRound ? { changesEachRound } : null),
    ...agentExtrasOf(payload),
  };
}

const dismissedOf = (payload: Payload): string[] =>
  Array.isArray(payload.dismissed) ? payload.dismissed.filter((key): key is string => typeof key === "string") : [];

/** CA-12 P6: the first words of a text, whitespace folded, "…" after them when there were more. */
export function firstWords(value: string, count: number): string {
  const words = value.trim().split(/\s+/).filter(Boolean);
  return words.length > count ? `${words.slice(0, count).join(" ")}…` : words.join(" ");
}

/** CA-12 P6: the first line with something on it, trimmed and cut at `max` characters. */
export function firstLineOf(value: string, max = TITLE_MAX): string {
  const line = value.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? "";
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/** CA-12 P6/P9: the site's name for a link: "github.com" for "https://www.github.com/a/b". Null when it is not a link. */
export function siteNameOf(url: string | null | undefined): string | null {
  const raw = (url ?? "").trim();
  if (!raw) return null;
  try {
    const host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`).hostname.replace(/^www\./i, "");
    return host.includes(".") ? host : null;
  } catch {
    return null;
  }
}

/**
 * WD-11 (Decision 18): what a step is called. Code on its own at the top of a session is a "Code prompt" (the code is the
 * instruction); code sent with a prompt, made by one or written by hand in a manual step is "Code", inside that step.
 */
export const CODE_PROMPT_NAME = "Code prompt";
export const kindNameOf = (step: Pick<Step, "kind" | "inside">): string => (step.kind === "code" && !step.inside ? CODE_PROMPT_NAME : KIND_NAME[step.kind]);

/**
 * CA-12 P6: what a tile is called when its maker has not named it: what it holds, never its number (the badge has it).
 * A prompt: its first 8 words. Code: its file name, else its first line. A manual step: its first line. An agent: the first
 * line of its instructions (its name is its title, which always wins). A tool: the app. A file: its name. A result: what
 * it is, else its link's site, else "Result". A check: what it tested. Nothing to go on: the kind's name.
 */
export function defaultTitleFor(kind: StepKind, payload: Payload): string {
  const str = (key: string) => stringOf(payload[key])?.trim() ?? "";
  const named = (value: string) => value || KIND_NAME[kind];
  switch (kind) {
    case "prompt":
      return named(firstWords(str("text"), 8));
    case "code":
      return named(str("filename") || firstLineOf(str("source")));
    case "manual":
      if (gateOf(payload)) return GATE_COPY.title;
      // TR-05: one that ran a command is called by it, as a command is.
      if (manualCommandOf(payload)) return firstLineOf(manualCommandOf(payload)?.line ?? "");
      return named(firstLineOf(Array.isArray(payload.lines) ? String(payload.lines.find((l) => typeof l === "string" && l.trim()) ?? "") : str("text")));
    case "agent":
      return named(firstLineOf(str("system_prompt")));
    case "tool":
      // RT-03: a custom entry is read by its name.
      return named(labelOf(payload.service)?.trim() ?? "");
    case "file":
      return named(str("title"));
    case "check":
      return named(firstLineOf(str("tested")));
    case "system_prompt":
      return named(firstLineOf(str("text")));
    case "dataset":
      return named(firstLineOf(str("description")));
    case "repo": {
      const parsed = parseRepoUrl(str("url"));
      return parsed ? `${parsed.owner}/${parsed.name}` : KIND_NAME[kind];
    }
    case "decision": {
      const ids = (Array.isArray(payload.questions) ? payload.questions : []).flatMap((q) => (isRecord(q) && typeof q.id === "string" && q.id ? [q.id] : []));
      return ids.length ? ids.slice(0, 3).join(", ") : KIND_NAME[kind];
    }
    case "retrieval":
      return named(str("corpus") ? `Search of ${str("corpus")}` : "");
    default:
      return KIND_NAME[kind];
  }
}

/** CA-12 P7: the connection words a Tool tile and its window say. */
export const CONNECTION_LABEL: Record<ToolConnection, string> = {
  mcp: "MCP server",
  app: "Native integration",
  code: "Custom code",
  extension: "Browser extension",
  api_key: "API key",
  automation: "Zapier, Make or n8n",
  plugin: "Plugin or skill",
  cli: "Command-line interface",
  manual: "Manual copy and paste",
};

/** RT-03: the connection mark's words, for the four ways the reference names; the other ways draw no mark. */
export const CONNECTION_MARK_COPY: Partial<Record<string, string>> = { mcp: "MCP", api_key: "API", cli: "CLI", plugin: "Plugin" };

/** The most lines a manual step has, and the longest each is. */
export const MANUAL_LINES_MAX = 12;

/** CA-12 P10: a manual step's lines: its text split on line breaks, blanks dropped. One line for a step saved before. */
export const manualLinesOf = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

/** CA-12 P10: where a manual step was done, read defensively; a step saved before has only its `tool`, which is an app or a site by name. */
export function manualWhereOf(payload: Payload): ManualWhere | null {
  const raw = payload.where;
  if (isRecord(raw) && ["app", "terminal", "phone", "offline", "site"].includes(raw.kind as string)) {
    return { kind: raw.kind as WhereKind, name: stringOf(raw.name)?.trim() ?? null, url: stringOf(raw.url)?.trim() ?? null };
  }
  const tool = stringOf(payload.tool)?.trim();
  return tool ? { kind: "app", name: toolName(tool) ?? tool, url: null } : null;
}

/** "Terminal", "On a phone", "Offline, in person", the app's or site's name. */
export function manualWhereLabel(where: ManualWhere | null): string {
  if (!where) return "Another tool";
  if (where.kind === "terminal") return "Terminal";
  if (where.kind === "phone") return "On a phone";
  if (where.kind === "offline") return "Offline, in person";
  if (where.kind === "site") return where.name ?? siteNameOf(where.url) ?? "Another website";
  return where.name ?? "Another tool";
}

/** The most of a check's case text, and its most cases. */
export const CASE_TEXT_MAX = 280;
export const CASE_RULE_MAX = 160;
export const CASES_MAX = 50;

/** A check's cases, read defensively. */
export function checkCasesOf(value: unknown): CheckCase[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry) || typeof entry.passed !== "boolean") return [];
    const text = (key: string) => (typeof entry[key] === "string" ? (entry[key] as string).trim().slice(0, CASE_TEXT_MAX) : "");
    const input = text("input");
    const expected = text("expected");
    if (!input && !expected) return [];
    // SV-29 P4: the case's rule, failure type, example mark and stability, each only when given.
    const rule = typeof entry.rule === "string" ? entry.rule.trim().slice(0, CASE_RULE_MAX) : "";
    const failureType = typeof entry.failure_type === "string" ? entry.failure_type.trim().slice(0, 40) : "";
    const stability = STABILITIES.includes(entry.stability as Stability) ? (entry.stability as Stability) : undefined;
    const cause = stability === "flaky" && FLAKY_CAUSES.includes(entry.flaky_cause as FlakyCause) ? (entry.flaky_cause as FlakyCause) : undefined;
    return [{ input, expected, actual: text("actual"), passed: entry.passed, ...(rule ? { rule } : null), ...(failureType ? { failure_type: failureType } : null), ...(entry.example === true ? { example: true as const } : null), ...(stability ? { stability } : null), ...(cause ? { flaky_cause: cause } : null) }];
  }).slice(0, CASES_MAX);
}

/** CA-12 P12: when cases are given, "Runs … passed of …" is worked out from them. */
export const casesTotals = (cases: readonly CheckCase[]): { passed: number; total: number } => ({ passed: cases.filter((c) => c.passed).length, total: cases.length });

/** CA-12 P8: the kind of file a name says it is. */
export function fileKindOf(name: string, mime?: string | null): FileKind {
  const type = (mime ?? "").toLowerCase();
  const ext = (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? "").toLowerCase();
  if (type.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"].includes(ext)) return "picture";
  if (type === "application/pdf" || ext === "pdf") return "pdf";
  if (["csv", "tsv", "xls", "xlsx", "ods"].includes(ext) || type.includes("spreadsheet") || type === "text/csv") return "spreadsheet";
  if (["ts", "tsx", "js", "jsx", "mjs", "py", "sql", "json", "yaml", "yml", "sh", "bash", "html", "css", "rb", "go", "rs", "java", "php", "toml"].includes(ext)) return "code";
  if (type.startsWith("text/") || ["txt", "md", "markdown", "log", "rtf"].includes(ext)) return "text";
  return "other";
}

/** CA-12 P8: the first `count` lines of a file's text, trimmed of trailing space, empty lines at the end dropped. */
export function previewOf(textValue: string, count = 4): string[] {
  const lines = textValue.split(/\r?\n/).slice(0, count).map((line) => line.replace(/\s+$/, "").slice(0, 160));
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/**
 * F19: a tile's preview as plain words: no heading marks (##), no bold (** or __), no backticks, no list markers, and the lines
 * joined by single spaces. "## Plan\n**Bold** and `code`" is "Plan Bold and code". Pure; not a markdown parser.
 */
export function plainPreview(textValue: string): string {
  return textValue
    .replace(/^[ \t]*`{3,}.*$/gm, "")
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, "")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/`+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** F42: a prompt with no title of its own is called by its first eight words, as plain words; "Prompt 3" only when it has none. */
export function promptTitleOf(textValue: string, number: string): string {
  const words = plainPreview(textValue).split(" ").filter(Boolean).slice(0, 8);
  return words.length > 0 ? words.join(" ") : `Prompt ${number}`;
}

/** LC-04 (Decision 4): how many of an untitled prompt's first words name it where its text does not show. */
const UNTITLED_WORDS = 8;

/** Whether a step has no title of its own and is called by its words: a prompt its maker never named (not a Summary, not a Trigger). */
export const isUntitled = (step: Pick<Step, "kind" | "title" | "text"> & Partial<Pick<Step, "summary" | "trigger">>): boolean =>
  step.kind === "prompt" && step.title === null && !step.summary && !step.trigger && plainPreview(step.text) !== "";

/** LC-04 (Decision 4): an untitled prompt's first words, in quotes: `"Write three reply…"`, with "…" only when they are cut. */
export function untitledWords(step: Pick<Step, "text">): string {
  const all = plainPreview(step.text).split(" ").filter(Boolean);
  return `"${all.slice(0, UNTITLED_WORDS).join(" ")}${all.length > UNTITLED_WORDS ? "…" : ""}"`;
}

/**
 * LC-04 (Decision 4): a step's name wherever its text does not show (a menu, a tag, a link, a notification): "Step 4 · Build the
 * homepage", and for an untitled prompt `Step 4 · "Write three reply…"`. `promptTitleOf` still gives the stored default title;
 * only what is drawn changes.
 */
export function untitledName(step: Pick<Step, "kind" | "number" | "title" | "defaultTitle" | "text"> & Partial<Pick<Step, "summary" | "trigger">>): string {
  return `Step ${step.number} · ${nameWordsOf(step)}`;
}

/** LC-08 (R3): what follows "Step 4 · " in a step's name: its title, or an untitled prompt's first words in quotes (Decision 4). */
export function nameWordsOf(step: Pick<Step, "kind" | "title" | "defaultTitle" | "text"> & Partial<Pick<Step, "summary" | "trigger">>): string {
  return isUntitled(step) ? untitledWords(step) : (step.title ?? step.defaultTitle);
}

/** CA-12 P8: a file tile's facts, from its payload. */
function fileFactsOf(payload: Payload): FileTileFacts {
  const name = stringOf(payload.title)?.trim() ?? "Untitled file";
  const preview = Array.isArray(payload.preview) ? payload.preview.filter((line): line is string => typeof line === "string").slice(0, 4) : [];
  return {
    kind: fileKindOf(name, stringOf(payload.mime)),
    name,
    size: typeof payload.size === "number" && Number.isFinite(payload.size) && payload.size >= 0 ? payload.size : null,
    preview,
    mediaId: stringOf(payload.media_id),
  };
}

function stepFor(node: NodeTree, number: string, kind: StepKind, children: Step[] = [], team?: Payload): Step {
  const payload = payloadOf(node);
  // SW-07a P1: an agent inside a team reads each answer it has not made its own from the team.
  const behaviour = (kind === "agent" || kind === "team") && hasBehaviourKeys(payload) ? agentBehaviourOf(payload, team) : null;
  const workflow = kind === "file" ? workflowFactsOf(payload, node.source_ref) : null;
  const text =
    kind === "agent"
      ? (stringOf(payload.system_prompt) ?? "")
      : kind === "code"
        ? (stringOf(payload.source) ?? "")
        : kind === "command"
        ? (stringOf(payload.command) ?? "")
        : kind === "check"
          ? (stringOf(payload.tested) ?? "")
          : kind === "file"
            ? (stringOf(payload.summary) ?? "")
            : kind === "tool"
              ? (stringOf(payload.scopes) ?? "")
              : kind === "decision"
                ? (stringOf(payload.state_sample) ?? "")
                : kind === "dataset" || kind === "repo"
                  ? (stringOf(payload.description) ?? "")
                  : (stringOf(payload.text) ?? "");
  // CA-12 P6: named from what it holds, never by repeating its number.
  // F42: a prompt is called by its first eight words until its maker names it (its place is the number badge, its session is
  // not repeated). SV-07 P7: Claude Code's summary of an earlier session is a Summary tile, "Summary of an earlier chat".
  const summary = kind === "prompt" && isSummaryPayload(payload);
  // SW-05 Part 4, SW-05a answer 2: a prompt an event started is a Trigger, called by its event (`payload.trigger.event`). A
  // `payload.trigger` with no event is not a trigger. Its words, if any, stay its text.
  const trigger = kind === "prompt" ? triggerEventOf(payload) : null;
  const defaultTitle = summary ? SUMMARY_COPY.title : trigger ? trigger : kind === "prompt" ? promptTitleOf(text, number) : kind === "command" || kind === "text" ? (outputNameOf(node) ?? KIND_NAME[kind]) : defaultTitleFor(kind, payload);
  const import_ = isRecord(node.source_ref) ? node.source_ref.import_session_id : undefined;
  const tool = kind === "tool" ? labelOf(payload.service) : stringOf(payload.tool);
  const where = kind === "manual" ? manualWhereOf(payload) : null;
  const cases = kind === "check" ? checkCasesOf(payload.cases) : [];
  const source = OUTPUT_TYPES.has(node.type) || (kind === "manual" && manualCommandOf(payload)) ? valueSourceOf(payload, node.source_ref) : null;
  const missing = completenessOf(payload);
  return {
    id: node.id,
    kind,
    number,
    title: stringOf(node.title)?.trim() || null,
    defaultTitle,
    text,
    words: wordCount(text),
    model: stringOf(payload.model),
    sessionId: typeof import_ === "string" && import_ ? import_ : null,
    session: stringOf(payload.session) ?? (typeof import_ === "string" && import_ ? import_ : null),
    tool: tool ? (toolName(tool) ?? tool) : null,
    // SW-07 P2: an agent saved by the Agent progression holds `starts`, `finishes` and `at_once`; its `runs` here is the nearest
    // old way, so every reader of `runs.how` agrees with them. The stored `runs` is never rewritten.
    runs: kind === "agent" || kind === "team" ? (behaviour ? runsFromBehaviour(behaviour, parseRuns(payload.runs)) : parseRuns(payload.runs)) : null,
    ...(behaviour ? { behaviour } : null),
    ...((kind === "agent" || kind === "team") && atOnceLimitOf(payload.at_once_limit) !== null ? { atOnceLimit: atOnceLimitOf(payload.at_once_limit) as number | "run" } : null),
    ...((kind === "agent" || kind === "team") && purposeOf(payload) ? { purpose: purposeOf(payload) as string } : null),
    uses: usesOf(node),
    dismissed: dismissedOf(payload),
    children,
    ...(node.is_gap ? { stillOpen: gapProblem(node.payload) } : null),
    ...(titledBoxesOf(payload).length > 0 ? { boxes: titledBoxesOf(payload) } : null),
    ...(summary ? { summary: true as const } : null),
    ...(trigger ? { trigger } : null),
    ...(kind === "manual" ? { mediaId: stringOf(payload.media_id), lines: manualLinesOf(text), ...(where ? { where } : null) } : null),
    ...((kind === "prompt" || kind === "agent" || kind === "code") && modelRunOf(payload.modelRun) ? { modelRun: modelRunOf(payload.modelRun) as ModelRun } : null),
    ...(kind === "prompt" && writtenFromOutput(node.source_ref) ? { fromOutput: true as const } : null),
    ...(kind === "prompt" && changesOf(payload, text).length > 0 ? { changes: changesOf(payload, text) } : null),
    ...(kind === "agent" ? agentFacts(payload) : null),
    ...(kind === "prompt" && promptModelsOf(payload).length > 0 ? { models: promptModelsOf(payload) } : null),
    ...(kind === "prompt" || kind === "agent" || kind === "code" ? routeFactsOf(payload) : null),
    ...(kind === "team" && teamWorkKeysOf(payload) ? { teamWork: teamWorkKeysOf(payload) as Record<string, unknown> } : null),
    ...(kind === "team" && patternOf(payload.pattern) ? { pattern: patternOf(payload.pattern) as AgentPattern } : null),
    ...(kind === "team" || kind === "agent" ? teamFactsOf(kind, payload) : null),
    ...(kind === "manual" && gateOf(payload) ? { gate: gateOf(payload) as Gate } : null),
    ...(kind === "code" ? { language: stringOf(payload.language), filename: stringOf(payload.filename)?.trim() || null, entrypoint: payload.entrypoint === true, ...(partOfOf(payload) ? { partOf: partOfOf(payload) as PartOf } : null), ...(runsWhereOf(payload) ? { runsWhere: runsWhereOf(payload) as string } : null) } : null),
    ...(kind === "command" ? { command: { ...commandFactsOf(payload, node.source_ref), note: stringOf(node.note)?.trim() || null } } : null),
    ...(kind === "text" ? { written: textFactsOf(payload, node.source_ref) } : null),
    ...(kind === "file" && workflow ? { workflow } : null),
    // TR-05: a manual step whose person ran a command keeps its facts as a command does; its words stay the builder's own.
    ...(kind === "manual" && manualCommandOf(payload) ? { command: manualCommandOf(payload) as CommandFacts } : null),
    ...(source ? { source } : null),
    ...((kind === "code" || kind === "file") && isMissing(missing) ? { missing } : null),
    ...(kind === "check" ? { check: checkFacts(payload, cases) } : null),
    ...(kind === "check" && cases.length > 0 ? { cases } : null),
    ...(kind === "prompt" && stringOf(payload.reply)?.trim() ? { reply: (stringOf(payload.reply) as string).trim().slice(0, REPLY_MAX) } : null),
    ...(kind === "prompt" && replyKindOf(payload.reply_kind) ? { replyKind: replyKindOf(payload.reply_kind) as ReplyKind } : null),
    ...(kind === "prompt" && settingsOf(payload.settings) ? { settings: settingsOf(payload.settings) as PromptSettings } : null),
    ...(kind === "prompt" && originOf(payload) ? { origin: originOf(payload) as PromptOrigin } : null),
    ...(kind === "prompt" && attachmentsAtOf(payload.attachments_at) === "after" ? { attachmentsAt: "after" as const } : null),
    ...(kind === "prompt" && contextOf(payload.context) ? { context: contextOf(payload.context) as PromptContext } : null),
    ...(kind === "prompt" && asksForOf(payload) ? { asksFor: asksForOf(payload) as AsksFor } : null),
    ...((kind === "prompt" || kind === "system_prompt") && variablesOf(payload.variables).length > 0 ? { variables: variablesOf(payload.variables) } : null),
    ...((kind === "prompt" || kind === "code" || kind === "file") && definesOfPayload(payload).length > 0 ? { defines: definesOfPayload(payload) } : null),
    ...(kind === "system_prompt" ? { systemPrompt: { ...systemPromptOf(payload), appliesTo: 0 } } : null),
    ...(kind === "dataset" ? { dataset: datasetOf(payload) } : null),
    ...(kind === "repo" && repoOf(payload) ? { repo: repoOf(payload) as RepoFacts } : null),
    ...(kind === "tool" ? { app: { ...toolConnectionOf(node), ...(Object.keys(storedPartsOf(payload)).length > 0 ? { parts: storedPartsOf(payload) } : null), scopes: stringOf(payload.scopes)?.trim() ?? null, ...toolExtrasOf(payload), ...(toolAccessOf(payload).account ? { account: toolAccessOf(payload).account as ToolAccount } : null), ...(customEntryOf(payload.service) ? { custom: customEntryOf(payload.service) as CustomEntry } : null), ...(serverOf(payload.server) ? { server: serverOf(payload.server) as ToolServer } : null), ...(toolModelsOf(payload.models).length > 0 ? { models: toolModelsOf(payload.models) } : null) } } : null),
    ...(kind === "file" ? { fileFacts: fileFactsOf(payload) } : null),
    ...(kind === "file" ? { filename: stringOf(payload.title)?.trim() || null, mediaId: stringOf(payload.media_id) } : null),
    ...(kind === "file" && payload.unplaced === true && !node.parent_id ? { unplaced: true as const } : null),
    ...(kind === "file" && typeof payload.rows === "number" && Number.isInteger(payload.rows) && payload.rows > 0 ? { rows: payload.rows } : null),
    ...(kind === "decision" && decisionOf(payload) ? { decision: decisionOf(payload) as DecisionFacts } : null),
    ...(kind === "retrieval" ? { retrieval: retrievalOf(payload) } : null),
    ...runtimeFactsOf(kind, payload),
    // CA-13 P3: only a runtime tile runs when a decision went a certain way.
    ...(canRunWhen(kind) && runsWhenOf(payload.runs_when) ? { runsWhen: runsWhenOf(payload.runs_when) as RunsWhen } : null),
    // CA-06 P4: the maker's colour, when it reads as one.
    ...(normaliseHex(payload.colour) ? { colour: normaliseHex(payload.colour) as string } : null),
    // Synth 09: the text boxes the maker gave a title.
    ...(boxTitlesOf(payload).length > 0 ? { boxTitles: boxTitlesOf(payload) } : null),
    ...(creditOf(payload, node.source_ref) ? { credit: creditOf(payload, node.source_ref) as StepCredit } : null),
  };
}

/** RT-05: a step's own route, who served its model and which model answered, each only when stored. */
function routeFactsOf(payload: Payload): Pick<Step, "route" | "servedBy" | "ranAs" | "toolsUsed"> {
  const toolsUsed = toolUsesOf(payload.tools_used);
  const route = routeLinksOf(payload.route);
  const servedBy = servedByOf(payload.served_by);
  const ranAs = ranAsOf(payload.ran_as);
  return { ...(route.length > 0 ? { route } : null), ...(servedBy ? { servedBy } : null), ...(ranAs ? { ranAs } : null), ...(toolsUsed.length > 0 ? { toolsUsed } : null) };
}

/** SV-28: a team's instructions, workspace and example run; an agent's handoffs, output rules and rules followed. Each only when said. */
function teamFactsOf(kind: "team" | "agent", payload: Payload): Partial<Step> {
  if (kind === "team") {
    const instructions = teamInstructionsOf(payload);
    const workspace = workspaceOf(payload);
    const run = exampleRunOf(payload);
    return { ...(instructions ? { teamInstructions: instructions } : null), ...(workspace ? { workspace } : null), ...(run.length > 0 ? { exampleRun: run } : null) };
  }
  const handoffs = handoffsOf(payload);
  const rules = outputRulesOf(payload);
  const follows = rulesFollowedOf(payload);
  const role = stringOf(payload.role)?.trim().slice(0, 30);
  return { ...(role ? { role } : null), ...(handoffs.length > 0 ? { handoffs } : null), ...(rules.length > 0 ? { outputRules: rules } : null), ...(follows.length > 0 ? { rulesFollowed: follows } : null) };
}

/** SV-28 P3: a prompt inside an agent with its job, when it has one. */
function withJob(step: Step, node: NodeTree): Step {
  const job = jobOf(node.payload);
  return hasJob(job) ? { ...step, job } : step;
}

/** CA-13: the runtime facts a tile's payload holds, each only on the tiles that can have it. */
function runtimeFactsOf(kind: StepKind, payload: Payload): Partial<Step> {
  const out: Partial<Step> = {};
  if (kind === "agent") {
    const helpers = helpersOf(payload.helpers);
    if (helpers.length) out.helpers = helpers;
    const definedIn = Array.isArray(payload.defined_in) ? payload.defined_in.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
    if (definedIn.length) out.definedIn = definedIn;
    const trace = traceUrlOf(payload.trace_url);
    if (trace) out.traceUrl = trace;
    const install = stringOf(payload.install)?.trim().slice(0, 400);
    if (install) out.install = install;
  }
  if (kind === "prompt" || kind === "agent") {
    const shape = outputShapeOf(payload.output_shape);
    if (shape) out.outputShape = shape;
  }
  const built = buildCostOf(payload.build_cost);
  if (built) out.buildCost = built;
  if (kind === "agent" || kind === "team" || kind === "code" || kind === "tool" || kind === "decision" || kind === "retrieval") {
    const run = runCostOf(payload.run_cost);
    if (run) out.runCost = run;
    const volume = volumeOf(payload.volume);
    if (volume) out.volume = volume;
  }
  return out;
}

/** An agent's instructions: its first child, drawn from the agent's own row. */
function instructionsOf(agent: NodeTree, number: string): Step {
  const base = stepFor(agent, number, "agent");
  return {
    ...base,
    id: `${agent.id}:instructions`,
    kind: "prompt",
    title: null,
    defaultTitle: "Instructions",
    runs: null,
    uses: [],
    dismissed: [],
    sessionId: null,
    session: null,
    tool: null,
    children: [],
    harness: undefined,
    models: undefined,
    toolRefs: undefined,
    memory: undefined,
    memoryTidy: undefined,
    changesEachRound: undefined,
    modelRun: undefined,
    runsWhen: undefined,
    helpers: undefined,
    definedIn: undefined,
    traceUrl: undefined,
    install: undefined,
    limits: undefined,
    output: undefined,
    sample: undefined,
    outputShape: undefined,
    buildCost: undefined,
    runCost: undefined,
    route: undefined,
    servedBy: undefined,
    ranAs: undefined,
    handoffs: undefined,
    role: undefined,
    outputRules: undefined,
    rulesFollowed: undefined,
  };
}

/** RT-06: what a subagent is called until it is named. */
export const SUBAGENT_COPY = { title: "Subagent" } as const;

/** CA-04 P2: how deep tiles go inside tiles. The design sets no limit; this is the technical one. */
export const NEST_DEPTH_MAX = 50;

/** CA-04 P2: what can be sent with a step: any step, and a file. */
const isSentWithNode = (node: Pick<BuildNode, "type"> & { payload?: unknown }): boolean => node.type === FILE_TYPE || isStepNode(node);

/** RT-06: a step that started subagents lists their models with its own. */
function withSubagents(step: Step): Step {
  const inside = subagentsIn(step);
  const models = inside.length > 0 ? withSubagentModels(step.models ?? [], step.settings?.model || step.model, inside) : [];
  return models.length > 0 ? { ...step, models } : step;
}

const sub = (number: string, at: number): string => (number ? `${number}.${at}` : "");

/** How a tile's eyebrow names the step it is sent with: "prompt 2", "order-form.tsx". */
export function sentWithLabel(step: Pick<Step, "kind" | "number" | "title" | "filename">): string {
  if ((step.kind === "code" || step.kind === "file") && step.filename) return step.filename;
  // CS-16: a numbered step is "step 4" whatever its kind; the kind stays the tile's word.
  if (step.number) return `step ${step.number}`;
  return step.title ?? KIND_NAME[step.kind].toLowerCase();
}

/** The pieces of a step that are not nested in it, which take numbers beside the ones that are: a prompt's attachments, and its outputs. */
interface PiecesOf {
  attached: (node: NodeTree) => readonly NodeTree[];
  made: (node: NodeTree) => readonly NodeTree[];
}
const NO_PIECES: PiecesOf = { attached: () => [], made: () => [] };

/**
 * One node read as a step, with what it holds. An agent's children are its instructions then its prompts; a team's
 * are its agents (an agent in a team has children only when it has prompts of its own, numbered one level further,
 * "3.1.2"). Any other step's children are the tiles sent with it (CA-04 P2), read the same way, to `NEST_DEPTH_MAX` levels.
 * TR-02 (tile rule Decision 2): the instruction is the step, so a tile sent with Step 3 is Step 3.1, 3.2 and on.
 */
function readStep(node: NodeTree, number: string, kind: StepKind, depth: number, team?: Payload, pieces: PiecesOf = NO_PIECES): Step {
  // RT-06: a subagent is read like any step that holds others, not as an agent with prompts of its own.
  const subagent = !team && isSubagentNode(node);
  if (kind === "agent" && !subagent) {
    const prompts = byPosition((node.children ?? []).filter((child) => child.type === PROMPT_TYPE));
    if (team && prompts.length === 0) return stepFor(node, number, kind, [], team);
    // SW-02: a prompt inside an agent is read like any prompt, so what is sent with it is numbered one level further.
    return stepFor(node, number, kind, [instructionsOf(node, sub(number, 1)), ...prompts.map((child, i) => withJob(readStep(child, sub(number, i + 2), "prompt", depth + 1, undefined, pieces), child))], team);
  }
  if (kind === "team") {
    const agents = byPosition((node.children ?? []).filter((child) => child.type === AGENT_TYPE));
    return stepFor(node, number, kind, agents.map((child, i) => readStep(child, sub(number, i + 1), "agent", depth, payloadOf(node), pieces)));
  }
  const base = stepFor(node, number, kind);
  const step: Step = subagent ? { ...base, defaultTitle: SUBAGENT_COPY.title, subagent: subagentFactsOf(payloadOf(node)) } : base;
  if (depth >= NEST_DEPTH_MAX) return step;
  const label = sentWithLabel(step);
  // TR-02 (tile rule Decision 2): the step is n, and each tile sent with it n.1, n.2 in its stored order.
  // RT-06: a subagent holds what it started the same way, so one inside it is 6.3.1. `insideOrder` says where its subagents stand.
  const nested = byPosition((node.children ?? []).filter(isSentWithNode));
  const subagents = nested.filter(isSubagentNode);
  // Only a top-level step's outputs are drawn inside it and numbered (`stepGroupsOf`).
  const made = depth === 0 ? pieces.made(node) : [];
  const inside = insideOrder({ tiles: nested.filter((child) => !isSubagentNode(child)), subagents, attached: pieces.attached(node), made }, (one) => one);
  const sent = inside.flatMap((child, i) => (nested.includes(child) ? [{
    ...readStep(child, sub(number, i + 1), kindOfNode(child) as StepKind, depth + 1, undefined, pieces),
    inside: { id: step.id, label },
  }] : []));
  if (sent.length === 0) return step;
  // CA-05 P7: a check's cases are the rows of the test files sent with it, counted only when every one of them was.
  const files = sent.filter((tile) => tile.kind === "file" && /\.(csv|json|jsonl)$/i.test(tile.filename ?? ""));
  const cases = files.length > 0 && files.every((tile) => tile.rows) ? files.reduce((sum, tile) => sum + (tile.rows ?? 0), 0) : 0;
  return { ...withSubagents({ ...step, sentWith: sent }), ...(comesBackTogether(subagents, made) ? { backTogether: true as const } : null), ...(step.kind === "check" && step.check && cases > 0 ? { check: { ...step.check, cases } } : null) };
}

/**
 * The steps in order, numbered (DATA §1). `tree` is the nested placed tree.
 * An agent's children are its instructions then its prompts; a team's are its
 * agents. An agent in a team has children only when it has prompts of its own
 * (its instructions, then those prompts, numbered one level further, "3.1.2"),
 * which show when it is opened. CA-04 P2: any other step carries the tiles sent
 * with it in `sentWith`, recursively, numbered inside its step (TR-02: "1.1").
 */
export function buildSteps(tree: readonly NodeTree[]): Step[] {
  return withCodeViews(buildStepsBare(tree), tree);
}

/** AG-01: each step with the earlier version of an agent it used; the same steps when no agent has had more than one. */
function withUsedVersions(steps: Step[], tree: readonly NodeTree[]): Step[] {
  const nodes = new Map(treeNodes(tree).map((node) => [node.id, node] as const));
  const agents = new Map([...nodes].filter(([, node]) => isVersioned(node) && versionOf(node.payload) > 1));
  if (agents.size === 0) return steps;
  const read = (step: Step): Step => {
    const node = nodes.get(step.id);
    const said = node ? usedLinesOf(node, agents) : null;
    return {
      ...step,
      ...(said && Object.keys(said.inputs).length > 0 ? { usedVersions: said.inputs } : null),
      ...(said?.own ? { usedVersion: said.own } : null),
      children: step.children.map(read),
      ...(step.sentWith ? { sentWith: step.sentWith.map(read) } : null),
    };
  };
  return steps.map(read);
}

/**
 * The steps as `buildSteps` reads them, before the code views are worked out. The code views read step numbers, which come from the
 * groups, which come from the steps: this is the one the groups read, so the three cannot loop.
 */
export function buildStepsBare(tree: readonly NodeTree[]): Step[] {
  // A File tile that is one prompt's attachment is drawn inside that prompt, not as a step of its own.
  const owners = attachmentOwners(tree);
  // SW-05: what a session built and a repository placed as setup by its Usage are not numbered steps (`sitsOffSteps`). TR-02: nor is
  // anything a step made (`outputsInSteps`): it is drawn once, inside that step.
  const top = numberedSteps(tree);
  const attached = attachedReader(tree, owners);
  const made = new Map<string, NodeTree[]>();
  const makers = makersOf(tree);
  for (const node of treeNodes(tree)) {
    const maker = makers.get(node.id);
    if (maker) made.set(maker, [...(made.get(maker) ?? []), node]);
  }
  const pieces: PiecesOf = {
    attached: (node) => (node.type === PROMPT_TYPE ? [...attached.own({ id: node.id, uses: usesOf(node) }), ...attached.again(node.id).map((link) => link.file)] : []),
    made: (node) => made.get(node.id) ?? [],
  };
  return withAttachments(withMadeLinks(withPipeline(withWaits(withReach(withUsedVersions(top.map((node, index) => readStep(node, String(index + 1), kindOfNode(node) as StepKind, 0, undefined, pieces)), tree)), tree, top.map((node) => node.id))), makers), tree, owners, attached);
}

/**
 * TR-02: a step that takes in a made file as "an earlier step's output" (how a link to a File tile was stored) takes in a file: what it
 * names is a piece inside its step now, not a step. TR-04: any made piece, so a command or a text too. Read here once, so every reader of `uses` finds it; the stored link stays.
 */
function withMadeLinks(steps: Step[], made: ReadonlyMap<string, string>): Step[] {
  if (made.size === 0) return steps;
  const apply = (step: Step): Step => {
    const seen = new Set<string>();
    const uses = step.uses
      .map((use): Use => (use.kind === "output" && made.has(use.node_id) ? { kind: "file", node_id: use.node_id } : use))
      .filter((use) => !seen.has(useKey(use)) && Boolean(seen.add(useKey(use))));
    return { ...step, uses, children: step.children.map(apply), ...(step.sentWith ? { sentWith: step.sentWith.map(apply) } : null) };
  };
  return steps.map(apply);
}

/**
 * SW-05 Part 3: what each session built, as unnumbered steps read like any other (an agent with its instructions and prompts, a team
 * with its agents), in their stored order. `madeBy` is the step its `made_by` names, or null when it names no step of the build.
 */
export function builtSteps(tree: readonly NodeTree[]): { step: Step; madeBy: string | null }[] {
  const steps = buildStepsBare(tree);
  const ids = new Set(treeNodes(tree).map((node) => node.id));
  const numbered = new Set<string>();
  const visit = (list: readonly Step[]) => list.forEach((step) => (numbered.add(step.id), visit(step.children), visit(step.sentWith ?? [])));
  visit(steps);
  return byPosition(tree.filter(isBuiltNode)).map((node) => {
    const made = madeByOf(node);
    return { step: withCodeViews([readStep(node, "", kindOfNode(node) as StepKind, 0)], tree)[0], madeBy: made && ids.has(made) && numbered.has(made) ? made : null };
  });
}

/** TR-03: the kind a piece a step brought back is read as. Null for a node that is no output. */
export const madeKindOf = (node: Pick<BuildNode, "type">): StepKind | null =>
  node.type === CODE_TYPE ? "code" : node.type === FILE_TYPE ? "file" : node.type === COMMAND_TYPE ? "command" : node.type === TEXT_TYPE ? "text" : null;

/**
 * WD-14, TR-03: every piece a step brought back (code, a file, a command or a text), read as a step is, so a window, a menu and a copy
 * of it hold what a step's do. None is a numbered step: the List draws it inside its step, and `madePieces` gives it its number there.
 * `madeBy` is the step that made it, or null when that step is not in the build. TR-09: one whose step nobody recorded is here too.
 */
export function madeSteps(tree: readonly NodeTree[]): { step: Step; madeBy: string | null }[] {
  const nodes = treeNodes(tree);
  const ids = new Set(nodes.map((node) => node.id));
  const numbered = new Set<string>();
  const visit = (list: readonly Step[]) => list.forEach((step) => (numbered.add(step.id), visit(step.children), visit(step.sentWith ?? [])));
  visit(buildStepsBare(tree));
  const makers = makersOf(tree);
  return byPosition(nodes.filter((node) => makers.has(node.id) || isMakerUnknown(node, makers))).map((node) => {
    const made = makers.get(node.id) ?? null;
    const [step] = withCodeViews([readStep(node, "", madeKindOf(node) as StepKind, 0)], tree);
    return { step: { ...step, number: made ? (step.codeView?.number ?? "") : "", madeLine: outputEyebrowOf(node), ...(made ? null : { makerUnknown: true as const }), ...(step.kind === "command" || step.kind === "text" ? { kept: keptOf(node.payload) } : null) }, madeBy: made && ids.has(made) && numbered.has(made) ? made : null };
  });
}

/** Where a piece sits (its step, its place in it, its session) is the build's, never its own: a copy leaves it out. TR-09: so is what it said before this builder changed it. */
const PLACE_KEYS: ReadonlySet<string> = new Set(["made_by", "order", "order_by", "session", "unplaced", "as_imported"]);
const keptOf = (payload: unknown): Record<string, unknown> => Object.fromEntries(Object.entries(isRecord(payload) ? payload : {}).filter(([key]) => !PLACE_KEYS.has(key)));

/** SW-05a answer 1: the repositories Provided as model context not yet answered, as unnumbered steps, in their stored order. */
export function contextRepoSteps(tree: readonly NodeTree[]): Step[] {
  return byPosition(tree.filter(isContextRepoNode)).map((node) => readStep(node, "", "repo", 0));
}

const treeNodes = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...treeNodes(node.children ?? [])]);

/**
 * The File nodes that are attachments, each with the prompt it belongs to: a File tile, or a file attached to a message
 * (`payload.attached`), at the top of the build, made by no step, whose only use is as one prompt's input. A file used by two or
 * more steps, or by none, stays as it was.
 */
export function attachmentOwners(tree: readonly NodeTree[]): Map<string, string> {
  const all = treeNodes(tree);
  // A file from Sources that one prompt uses (a project file, a menu) keeps the meaning it had; a File tile, or a file attached to the
  // message (`payload.attached`), is part of the message.
  const attachable = (node: NodeTree): boolean => isRecord(node.payload) && (node.payload.step === true || node.payload.attached === true) && !isSetupNode(node.payload);
  const files = new Map(all.filter((node) => node.type === FILE_TYPE && node.parent_id === null && !madeByOf(node) && attachable(node)).map((node) => [node.id, node]));
  const users = new Map<string, Set<string>>();
  const prompts = new Set<string>();
  for (const node of all) {
    if (node.type === PROMPT_TYPE) prompts.add(node.id);
    for (const use of usesOf(node)) {
      if (use.kind !== "file" || !files.has(use.node_id)) continue;
      const held = users.get(use.node_id) ?? new Set<string>();
      held.add(node.id);
      users.set(use.node_id, held);
    }
  }
  const out = new Map<string, string>();
  for (const [fileId, held] of users) {
    const [only] = [...held];
    if (held.size === 1 && prompts.has(only)) out.set(fileId, only);
  }
  return out;
}

/** A File node read as an attachment. */
function attachmentOf(node: Pick<BuildNode, "id" | "payload">): Attachment {
  const payload = payloadOf(node);
  const name = stringOf(payload.title)?.trim() ?? "Untitled file";
  const mime = stringOf(payload.mime);
  const note = stringOf(payload.note)?.trim();
  const captured = stringOf(payload.captured_at)?.trim();
  return {
    id: node.id,
    name,
    mediaId: stringOf(payload.media_id),
    size: typeof payload.size === "number" && Number.isFinite(payload.size) && payload.size >= 0 ? payload.size : null,
    mime,
    kind: fileKindOf(name, mime),
    ...(note ? { note } : null),
    ...(captured ? { capturedAt: captured } : null),
  };
}

/** What is attached to a prompt: its own files, in the order of its inputs, and each file sent again with where it stands among them (SW-04a). */
interface AttachedReader {
  own: (prompt: Pick<Step, "id" | "uses">) => NodeTree[];
  again: (promptId: string) => { file: NodeTree; at: number }[];
}

function attachedReader(tree: readonly NodeTree[], owners: ReadonlyMap<string, string>): AttachedReader {
  const byId = new Map(treeNodes(tree).map((node) => [node.id, node]));
  return {
    own: ({ id, uses }) => uses.flatMap((use) => (use.kind === "file" && owners.get(use.node_id) === id && byId.has(use.node_id) ? [byId.get(use.node_id) as NodeTree] : [])),
    again: (promptId) => {
      const prompt = byId.get(promptId);
      return (prompt?.type === PROMPT_TYPE ? sentAgainOf(prompt.payload) : []).flatMap((link) => {
        const file = byId.get(link.node_id);
        return file?.type === FILE_TYPE ? [{ file, at: link.at }] : [];
      });
    },
  };
}

/**
 * Each prompt carries its attachments, in the order of its inputs; a short text with attachments is named with their count.
 * SW-04a: a file sent again (`payload.sent_again`) is drawn among them in its place, as the original File with the number of the
 * step it was first sent with or made by ("From Step 3"). It is one file: it stays the first step's attachment.
 */
function withAttachments(steps: Step[], tree: readonly NodeTree[], owners: ReadonlyMap<string, string>, attached: AttachedReader): Step[] {
  const nodes = treeNodes(tree);
  if (owners.size === 0 && !nodes.some((node) => attached.again(node.id).length > 0)) return steps;
  const numbers = new Map(flattenSteps(steps).map((step) => [step.id, step.number]));
  const firstPlace = (fileId: string): string | undefined => {
    const at = owners.get(fileId) ?? makersOf(tree).get(fileId);
    return at ? numbers.get(at) : undefined;
  };
  const apply = (step: Step): Step => {
    const inner = { ...step, children: step.children.map(apply), ...(step.sentWith ? { sentWith: step.sentWith.map(apply) } : null) };
    if (step.kind !== "prompt") return inner;
    const links = attached.again(step.id).map(({ file, at }) => {
      const from = firstPlace(file.id);
      return { item: { ...attachmentOf(file), ...(from ? { from } : null) }, at };
    });
    const attachments = withLinks(attached.own(step).map(attachmentOf), links);
    if (attachments.length === 0) return inner;
    return { ...inner, attachments, defaultTitle: step.summary ? step.defaultTitle : attachmentsTitle(step.defaultTitle, step.words, attachments.length) };
  };
  return steps.map(apply);
}

/** The prompt's inputs with its file inputs put in `order` (File node ids); every other input keeps its place. */
export function usesInOrder(uses: readonly Use[], order: readonly string[]): Use[] {
  const files = uses.filter((use) => use.kind === "file");
  const ranked = [...files].sort((a, b) => {
    const ia = order.indexOf(a.node_id);
    const ib = order.indexOf(b.node_id);
    return (ia < 0 ? Number.MAX_SAFE_INTEGER : ia) - (ib < 0 ? Number.MAX_SAFE_INTEGER : ib);
  });
  let next = 0;
  return uses.map((use) => (use.kind === "file" ? ranked[next++] : use));
}

/** A prompt's new attachments (File node ids) listed after its inputs, in order; one already listed is not listed again. */
export async function addAttachmentUses(node: BuildNode, fileIds: readonly string[]): Promise<BuildNode> {
  const current = usesOf(node);
  const fresh = fileIds.filter((id) => !current.some((use) => use.kind === "file" && use.node_id === id)).map((id): Use => ({ kind: "file", node_id: id }));
  if (fresh.length === 0) return node;
  return upsertNode(withPayload(node, { ...payloadOf(node), uses: [...current, ...fresh] as unknown as Json }));
}

/** SW-04a: a prompt's links to files first sent with an earlier step, after any it has; one already linked is not linked again. */
export async function addSentAgain(node: BuildNode, links: readonly SentAgain[]): Promise<BuildNode> {
  const current = sentAgainOf(node.payload);
  const fresh = links.filter((link) => !current.some((entry) => entry.node_id === link.node_id));
  if (fresh.length === 0) return node;
  return upsertNode(withPayload(node, { ...payloadOf(node), sent_again: [...current, ...fresh] as unknown as Json }));
}

/** SW-04a: a file the reader could not place, settled by the builder: sent with a step, or left as its own step. */
export async function placeFile(node: BuildNode): Promise<BuildNode> {
  const payload = { ...payloadOf(node) };
  if (payload.unplaced !== true) return node;
  delete payload.unplaced;
  return upsertNode(withPayload(node, payload));
}

/**
 * SW-04a, SW-05a answer 1: "Leave as its own step", the builder's answer for a tile under "Not sent with a step". A file the reader
 * could not place loses `payload.unplaced`; a repository Provided as model context gains `payload.own_step` and is numbered from then on.
 */
export async function keepAsOwnStep(node: BuildNode): Promise<BuildNode> {
  if (node.type !== REPO_TYPE) return placeFile(node);
  const payload = payloadOf(node);
  if (payload.own_step === true) return node;
  return upsertNode(withPayload(node, { ...payload, own_step: true }));
}

/**
 * SW-05a Part 1: "Add to Session 2 setup" from the drop menu. A setup kind is written through `payload.setup` (as `setup.ts` writes
 * one); a repository is setup by its Usage, so it takes the session and loses any `own_step`. The caller moves it to the top first.
 */
export async function makeSetupOf(node: BuildNode, session: string, kind: "repo" | "instructions" | "skill" | "server" | "rule" | "workflow" | "plugin"): Promise<BuildNode> {
  const payload = { ...payloadOf(node) };
  if (kind === "repo") {
    delete payload.own_step;
    return upsertNode(withPayload(node, { ...payload, session }));
  }
  const setup = isRecord(payload.setup) ? payload.setup : {};
  return upsertNode(withPayload(node, { ...payload, setup: { ...setup, session, kind } as unknown as Json }));
}

/** SW-04a: a prompt's link to a file taken away; the file stays where it was first sent. */
export async function removeSentAgain(node: BuildNode, fileId: string): Promise<BuildNode> {
  const current = sentAgainOf(node.payload);
  if (!current.some((link) => link.node_id === fileId)) return node;
  const rest = current.filter((link) => link.node_id !== fileId);
  const payload = { ...payloadOf(node) };
  if (rest.length > 0) payload.sent_again = rest as unknown as Json;
  else delete payload.sent_again;
  return upsertNode(withPayload(node, payload));
}

/** An attachment's picture replaced (cropped or blurred): the File node points at the new media, with its size and type. */
export async function setFileMedia(node: BuildNode, media: { id: string; size?: number | null; mime?: string | null }): Promise<BuildNode> {
  const payload = { ...payloadOf(node), media_id: media.id } as Payload;
  if (typeof media.size === "number") payload.size = media.size;
  if (media.mime) payload.mime = media.mime;
  return upsertNode(withPayload(node, payload));
}

/** Put a prompt's attachments in a new order. Nothing is written when the order is the same. */
export async function orderAttachments(node: BuildNode, order: readonly string[]): Promise<BuildNode> {
  const current = usesOf(node);
  const next = usesInOrder(current, order);
  if (next.every((use, index) => use.node_id === current[index]?.node_id && use.kind === current[index]?.kind)) return node;
  return upsertNode(withPayload(node, { ...payloadOf(node), uses: next as unknown as Json }));
}

/**
 * SV-29 P1: a Decision that takes candidates from a Retrieval tile says that step's number and, where the tile measured Recall@k at
 * the same k, the accuracy ceiling. Worked out here, never stored. Untouched when no decision has candidates.
 */
function withPipeline(steps: Step[]): Step[] {
  if (!steps.some((step) => step.kind === "decision" && step.decision?.candidatesFrom)) return steps;
  const all = flattenSteps(steps);
  const apply = (step: Step): Step => {
    const from = step.kind === "decision" ? step.decision?.candidatesFrom : undefined;
    if (!step.decision || !from) return { ...step, children: step.children.map(apply) };
    const source = all.find((entry) => entry.id === from.step);
    const ceiling = accuracyCeiling(from, source?.retrieval ? { number: source.number, recall: source.retrieval.recall } : undefined);
    return { ...step, decision: { ...step.decision, derived: { ...(source ? { candidatesNumber: source.number } : null), ...(ceiling ? { ceiling } : null) } }, children: step.children.map(apply) };
  };
  return steps.map(apply);
}

/** SV-28 P4: each step an Approval step blocks says which one it waits for. Untouched when the build has no gate. */
function withWaits(steps: Step[], tree: readonly NodeTree[], order: readonly string[]): Step[] {
  if (!steps.some((step) => step.gate)) return steps;
  const waits = waitsForOf(tree, order);
  const numberOf = new Map(steps.map((step) => [step.id, step.number]));
  const apply = (step: Step): Step => {
    const gate = waits.get(step.id);
    return { ...step, ...(gate ? { waitsFor: { id: gate, number: numberOf.get(gate) ?? "" } } : null), children: step.children.map(apply) };
  };
  return steps.map(apply);
}

/**
 * CA-15 P9: how many of the build's prompts each system prompt applies to: every prompt, the prompts of one session, or the
 * ones chosen. A prompt is a top-level prompt step or one inside an agent, never an agent's instructions.
 */
function withReach(steps: Step[]): Step[] {
  const all = flattenSteps(steps);
  if (!all.some((step) => step.kind === "system_prompt")) return steps;
  const prompts = all.filter((step) => step.kind === "prompt" && !step.summary && !step.id.endsWith(":instructions"));
  const reach = (step: Step): number => {
    const scope = step.systemPrompt?.scope;
    if (!scope || scope.kind === "all") return prompts.length;
    if (scope.kind === "session") return prompts.filter((prompt) => prompt.session === scope.key).length;
    return scope.ids.filter((id) => prompts.some((prompt) => prompt.id === id)).length;
  };
  const apply = (step: Step): Step => ({
    ...step,
    ...(step.kind === "system_prompt" && step.systemPrompt ? { systemPrompt: { ...step.systemPrompt, appliesTo: reach(step) } } : null),
    children: step.children.map(apply),
    ...(step.sentWith ? { sentWith: step.sentWith.map(apply) } : null),
  });
  return steps.map(apply);
}

/** CA-04 P2: a step and every tile sent with it, depth first, in order. */
export function withSentWith(step: Step): Step[] {
  return [step, ...(step.sentWith ?? []).flatMap(withSentWith)];
}

/** The title the maker typed, else the default. */
/** F56: the one identifier of a step: its position in the build, "Step 11". The tile, Details, the prompt window and Sources all say it this way. */
export const stepLabel = (number: string): string => `Step ${number}`;

export function stepTitle(step: Pick<Step, "title" | "defaultTitle">): string {
  return step.title ?? step.defaultTitle;
}

/** The tool a maker gave a session: the list's name for it, else as typed. */
function chosenTool(raw: string | undefined): string | null {
  const typed = raw?.trim();
  return typed ? (toolName(typed) ?? typed) : null;
}

/**
 * The sessions that make up the top-level steps, in order of first step (DATA §5; CA-04 P1). Every top-level step is
 * in one group, not only the prompts: a session is one group wherever its steps sit.
 *
 * A step's session is the one it recorded (`step.session`: `payload.session`, else its import). A step saved before
 * CA-04 with neither is read, never written: a prompt typed by hand joins the unbroken run of typed prompts it is in,
 * one session per run as before, keyed `typed-legacy-<n>`, its tool the first tool those prompts name; any other step
 * sits in the session of the step before it. An old build's steps that come before any session are one `implicit`
 * group, which has no number and no head.
 *
 * `sessions` is builds.making.sessions; an entry without an id cannot be matched, and its prompts keep the model they
 * name. `sessionTools` is builds.making.session_tools (TF-13): a session whose client names no tool takes the tool the
 * maker gave it, by `toolName` or as typed. A client's own tool always wins. `meta` is builds.making.sessions_meta: a
 * session made here takes its tool, model and day from it, and one with no steps yet follows the others. `order` (CA-12) is
 * the keys of `build_sessions` in position order; see where it is applied.
 */
export function sessionGroups(
  steps: readonly Step[],
  sessions: readonly MakingSession[],
  sessionTools: Readonly<Record<string, string>>,
  meta: Readonly<Record<string, SessionMeta>> = {},
  order: readonly string[] = [],
  workstreams: readonly { key: string }[] = [],
): SessionGroup[] {
  const known = new Map<string, MakingSession>();
  for (const session of sessions) if (session.id) known.set(session.id, session);
  const stepsByNumber = new Map(steps.map((step) => [step.number, step]));

  const groups: SessionGroup[] = [];
  const byKey = new Map<string, SessionGroup>();
  let legacy = 0;
  /** The run of typed prompts the last step was in, while it is unbroken. */
  let run: SessionGroup | null = null;
  let previous: SessionGroup | null = null;

  const open = (group: Omit<SessionGroup, "number" | "stepNumbers"> & { key: string }): SessionGroup => {
    // Numbered below, once every group is open (SV-05 P1).
    const made: SessionGroup = { ...group, number: 0, stepNumbers: [] };
    groups.push(made);
    byKey.set(group.key, made);
    return made;
  };

  const importModelOf = (model: string | null | undefined): string | null => (model ? modelLabel(model) : null);
  const recorded = (key: string, step: Step): SessionGroup => {
    const found = byKey.get(key);
    if (found) return found;
    const session = known.get(key);
    const own = meta[key];
    if (session || !own || !key.startsWith(TYPED_SESSION_PREFIX)) {
      // An import (or a key nothing else names, read as one). SW-06a P1: a model the builder picked wins over the import's.
      const model = own?.model ?? session?.model ?? (step.kind === "prompt" ? step.model : null);
      return open({
        key,
        kind: "import",
        sessionId: key,
        tool: (session ? toolLabel(session.client) : null) ?? chosenTool(sessionTools[key]) ?? chosenTool(own?.tool ?? undefined),
        model: model ? modelLabel(model) : null,
        ...(own?.model ? { ownModel: true, importModel: importModelOf(session?.model ?? (step.kind === "prompt" ? step.model : null)) } : null),
        startedAt: session?.started_at ?? null,
      });
    }
    return open({ key, kind: "typed", sessionId: null, tool: chosenTool(own.tool ?? undefined), model: own.model ? modelLabel(own.model) : null, startedAt: own.date });
  };

  for (const step of steps) {
    let group: SessionGroup;
    if (step.session) {
      group = recorded(step.session, step);
      run = null;
    } else if (step.kind === "prompt") {
      if (!run) {
        run = open({
          key: `${LEGACY_SESSION_PREFIX}${++legacy}`,
          kind: "legacy",
          sessionId: null,
          tool: step.tool,
          model: step.model ? modelLabel(step.model) : null,
          startedAt: TYPED_HERE,
        });
      }
      run.tool ??= step.tool;
      group = run;
    } else {
      run = null;
      group =
        previous ??
        open({ key: `${LEGACY_SESSION_PREFIX}0`, kind: "legacy", implicit: true, sessionId: null, tool: step.tool ?? step.harness ?? null, model: null, startedAt: TYPED_HERE });
    }
    group.stepNumbers.push(step.number);
    previous = group;
  }

  // Sessions made here that have no step yet, in the order they were made.
  for (const [key, own] of Object.entries(meta)) {
    if (byKey.has(key) || !key.startsWith(TYPED_SESSION_PREFIX) || key.startsWith(LEGACY_SESSION_PREFIX) || !own.date) continue;
    open({ key, kind: "typed", sessionId: null, tool: chosenTool(own.tool ?? undefined), model: own.model ? modelLabel(own.model) : null, startedAt: own.date });
  }
  // SV-05 P1: a session the order holds that has no step yet (an import whose prompts are not in, a session made here
  // whose entry has no date) is a session of the build all the same: it is opened, counted and numbered.
  for (const key of order) {
    if (byKey.has(key) || key.startsWith(LEGACY_SESSION_PREFIX)) continue;
    const session = known.get(key);
    const own = meta[key];
    if (!session && own && key.startsWith(TYPED_SESSION_PREFIX)) {
      open({ key, kind: "typed", sessionId: null, tool: chosenTool(own.tool ?? undefined), model: own.model ? modelLabel(own.model) : null, startedAt: own.date ?? TYPED_HERE });
      continue;
    }
    const model = own?.model ?? session?.model ?? null;
    open({
      key,
      kind: "import",
      sessionId: key,
      tool: (session ? toolLabel(session.client) : null) ?? chosenTool(sessionTools[key]) ?? chosenTool(own?.tool ?? undefined),
      model: model ? modelLabel(model) : null,
      ...(own?.model ? { ownModel: true, importModel: importModelOf(session?.model ?? null) } : null),
      startedAt: session?.started_at ?? null,
    });
  }
  // SV-05 P1: one numbering (`sessionNumbers.ts`): the parts in their order, each part's sessions in the build's order,
  // a session the order does not hold where its first tile stands. The groups are listed in that order, numbered from 1.
  const tileAt = new Map(steps.map((step, at) => [step.number, at]));
  const counted = groups.filter((group) => !group.implicit);
  const numbers = numberSessions(
    counted.map((group) => ({ key: group.key as string, firstTile: group.stepNumbers.length > 0 ? (tileAt.get(group.stepNumbers[0]) ?? null) : null })),
    order,
    { meta, workstreams },
  );
  const byNumber = new Map(counted.map((group) => [group.key as string, group]));
  for (const group of counted) group.number = numbers.numberOf.get(group.key as string) ?? 0;
  groups.splice(0, groups.length, ...groups.filter((group) => group.implicit), ...numbers.keys.map((key) => byNumber.get(key) as SessionGroup));
  // CA-04 P6: what each session worked until, from its entry.
  for (const [key, group] of byKey) {
    const goal = goalOf(meta[key]?.goal);
    if (goal) group.goal = goal;
    // CA-05: what its entry carries beyond that, and how long its own text is.
    const extras = extrasOf(meta[key]);
    if (Object.keys(extras).length > 0) group.extras = extras;
    // RT-06: each model it ran on when it changed part way, and what its subagents ran on.
    const mine = group.stepNumbers.flatMap((number) => stepsByNumber.get(number) ?? []);
    const across = modelsAcross(group.model, mine, extras.model_changes);
    if (across.length > 0) group.models = across;
    const switches = switchesOf(group.model, mine, extras.model_changes);
    if (switches.length > 0) group.switches = switches;
    const sessionsOwn = new Set([group.model, group.importModel, ...across].map((model) => (model ?? "").toLowerCase()));
    const own = mine.filter((step) => step.kind === "prompt").flatMap((step) => [step.settings?.model || step.model, ...(step.models ?? []).filter((row) => row.role !== SUBAGENT_ROLE).map((row) => row.model)]);
    const stepModels = [...new Set(own.flatMap((model) => (model ? [modelLabel(model) || model] : [])))].filter((model) => !sessionsOwn.has(model.toLowerCase()));
    if (group.model && stepModels.length > 0) group.stepModels = stepModels;
    const started = mine.flatMap(subagentsIn);
    if (started.length > 0) {
      const counts = new Map<string | null, number>();
      for (const { model } of started) counts.set(model ? modelLabel(model) : null, (counts.get(model ? modelLabel(model) : null) ?? 0) + 1);
      group.subagents = [...counts].map(([model, count]) => ({ model, count }));
    }
    if (meta[key]?.colour) group.colour = meta[key].colour;
    if (meta[key]?.title) group.title = meta[key].title;
    if (meta[key]?.open) group.open = meta[key].open;
    if (meta[key]) group.marked = true;
    // SV-30 P6: the import's turn count, and the compaction summaries among the session's own tiles.
    const turns = known.get(key)?.turns ?? 0;
    const summaries = group.stepNumbers.filter((number) => stepsByNumber.get(number)?.summary).length;
    if (turns > 0 || summaries > 0) group.run = { ...(turns > 0 ? { messages: turns } : null), ...(summaries > 0 ? { compactions: summaries } : null) };
    const words = group.stepNumbers.reduce((sum, number) => sum + (stepsByNumber.get(number) ? sessionWords(stepsByNumber.get(number) as Step) : 0), 0);
    if (words > LONG_SESSION_WORDS) group.longWords = words;
  }
  return groups;
}

/** CA-05 P2: the words a step and everything inside it hold. */
function sessionWords(step: Step): number {
  return step.words + step.children.reduce((sum, child) => sum + sessionWords(child), 0) + (step.sentWith ?? []).reduce((sum, tile) => sum + sessionWords(tile), 0);
}

/** CA-04 P1: a group's key: its own, else the import's id, else "typed-{n}" as before. */
export const groupKey = (group: Pick<SessionGroup, "key" | "sessionId" | "number">): string => group.key ?? group.sessionId ?? `typed-${group.number}`;

/** CA-04 P1: a group's kind: its own, else imported when it has an import and typed by hand when not. */
export const groupKind = (group: Pick<SessionGroup, "kind" | "sessionId">): "import" | "typed" | "legacy" => group.kind ?? (group.sessionId ? "import" : "legacy");

/** CA-04 P1: the session groups a reader is shown: every one but an old build's implicit one. */
export const shownGroups = (groups: readonly SessionGroup[]): SessionGroup[] => groups.filter((group) => !group.implicit);

/** CA-04 P1: the group a top-level step is in, read by its number, else by its import; never an implicit group. */
export function groupOfStep(groups: readonly SessionGroup[], step: Pick<Step, "number"> & Partial<Pick<Step, "sessionId">>): SessionGroup | undefined {
  const found = groups.find((group) => group.stepNumbers.includes(step.number)) ?? (step.sessionId ? groups.find((group) => group.sessionId === step.sessionId) : undefined);
  return found?.implicit ? undefined : found;
}

/** CA-04 P1: the numbers of a group's prompts, in order: a group now holds every kind of step. */
export const promptNumbersOf = (group: Pick<SessionGroup, "stepNumbers">, steps: readonly Pick<Step, "number" | "kind">[]): string[] =>
  group.stepNumbers.filter((number) => steps.find((step) => step.number === number)?.kind === "prompt");

/**
 * F57: the one rule for counting a prompt: a step shown as a prompt step. An agent's `:instructions` prompt and a Summary tile are
 * not counted; a system prompt is a step of its own kind, so it is not a prompt either. Details' prompt checklist counts through
 * this. SW-02 supersedes F57 for the Build line and the prompt window's "of N": both count steps (README Decision 10).
 */
export const isCountedPrompt = (step: Pick<Step, "kind" | "id" | "summary">): boolean => step.kind === "prompt" && !step.summary && !step.id.endsWith(":instructions");

/** Every step, parents before their children. */
function flattenSteps(steps: readonly Step[]): Step[] {
  return steps.flatMap((step) => [step, ...flattenSteps(step.children)]);
}

/**
 * Where a step's work goes (DATA §3): every step whose uses name it as an
 * output, then the next step in the same session. Never stored.
 */
export function goesInto(steps: readonly Step[], id: string): Step[] {
  const out: Step[] = flattenSteps(steps).filter(
    (step) => step.id !== id && step.uses.some((use) => use.kind === "output" && use.node_id === id),
  );
  const index = steps.findIndex((step) => step.id === id);
  const here = steps[index];
  const next = steps[index + 1];
  if (here?.kind === "prompt" && here.sessionId && next?.kind === "prompt" && next.sessionId === here.sessionId) {
    if (!out.some((step) => step.id === next.id)) out.push(next);
  }
  return out;
}

// --- writes -------------------------------------------------------------------

const withPayload = (node: BuildNode, payload: Payload): BuildNodeInsert => ({
  ...nodeRow(node),
  payload: payload as Json,
});

/** SW-09: the longest note a step keeps: the longest description Describe it sends. */
export const NODE_NOTE_MAX = 2000;

/**
 * SW-09: a step's note (`build_nodes.note`), the builder's own words: what Describe it was given when the step was added. Empty
 * takes it off. The note is not checked for keys here: the scan before Post reads it as it reads every other text of the step.
 */
export async function setNodeNote(node: BuildNode, note: string | null): Promise<BuildNode> {
  const said = (note ?? "").trim();
  if (said.length > NODE_NOTE_MAX) throw refuse("setNodeNote", `Note: ${NODE_NOTE_MAX.toLocaleString("en-GB")} characters max`);
  return upsertNode({ ...nodeRow(node), note: said || null });
}

/** Name a step. Trimmed, at most 80 characters; an empty title saves as null. */
export async function setStepTitle(node: BuildNode, title: string): Promise<BuildNode> {
  const trimmed = title.trim();
  if (trimmed.length > TITLE_MAX) throw refuse("setStepTitle", `Title: ${TITLE_MAX} characters max`);
  return upsertNode({ ...nodeRow(node), title: trimmed || null });
}

/**
 * CA-04 P1: the session a top-level step sits in (`payload.session`), or none (null), which an old build's step reads
 * as the session it sits in. A key that is only read, never stored (`typed-legacy-<n>`), is refused.
 */
export async function setStepSession(node: BuildNode, session: string | null): Promise<BuildNode> {
  if (session && session.startsWith(LEGACY_SESSION_PREFIX)) throw refuse("setStepSession", "That session is not saved yet.");
  const payload = { ...payloadOf(node) };
  if (session) payload.session = session;
  else delete payload.session;
  return upsertNode(withPayload(node, payload));
}

const useKey = (use: Use): string => `${use.kind}:${use.node_id}`;

/**
 * Why a step cannot take this input, or null when it can (DATA §3). A step
 * never uses itself and the same use is never listed twice. A use of a LATER
 * step is allowed only when that step sits in the same agent or team and its
 * runs is "until": a checker sending work back. Pure, so the Map can say no
 * to a drag before anything is written.
 */
export function inputRefusal(
  nodeId: string,
  current: readonly Use[],
  use: Use,
  steps: readonly Step[],
  made?: ReadonlyMap<string, string>,
  names?: ReadonlyMap<string, string>,
): string | null {
  if (!USE_KINDS.includes(use.kind) || !use.node_id) return "That input is not a step, a file or a tool.";
  if (use.node_id === nodeId) return "A step never uses itself.";
  if (current.some((entry) => useKey(entry) === useKey(use))) return "That input is already listed.";

  if (use.kind === "output") {
    const all = flattenSteps(steps);
    const from = all.findIndex((step) => step.id === nodeId);
    const to = all.findIndex((step) => step.id === use.node_id);
    if (from < 0) return "That is not a step.";
    if (to < 0) return "That step is not in this build.";
    if (to > from) {
      const parentOf = (id: string) => steps.find((step) => step.children.some((child) => child.id === id));
      const parent = parentOf(nodeId);
      const sameContainer = Boolean(parent) && parent === parentOf(use.node_id);
      if (!sameContainer || all[to].runs?.how !== "until") {
        return "Only a step that repeats until a condition is met can be used before it starts.";
      }
    }
  }
  if (use.kind === "file") {
    const maker = made?.get(use.node_id);
    if (maker) {
      const all = flattenSteps(steps);
      const from = all.findIndex((step) => step.id === nodeId);
      const at = all.findIndex((step) => step.id === maker);
      if (from >= 0 && at >= 0 && at >= from) {
        const parentOf = (id: string) => steps.find((step) => step.children.some((child) => child.id === id));
        const parent = parentOf(nodeId);
        const sameContainer = at > from && Boolean(parent) && parent === parentOf(maker);
        if (!sameContainer || all[at].runs?.how !== "until") {
          return `Only a step after step ${all[at].number} can use ${names?.get(use.node_id) ?? "that file"}.`;
        }
      }
    }
  }
  return null;
}

/** Add an input to a step; `inputRefusal` says when it cannot. */
export async function addUse(
  node: BuildNode,
  use: Use,
  steps: readonly Step[],
  made?: ReadonlyMap<string, string>,
  names?: ReadonlyMap<string, string>,
): Promise<BuildNode> {
  const current = usesOf(node);
  const why = inputRefusal(node.id, current, use, steps, made, names);
  if (why) throw refuse("addUse", why);

  const payload = payloadOf(node);
  const dismissed = Array.isArray(payload.dismissed) ? payload.dismissed.filter((key) => key !== useKey(use)) : undefined;
  const added: Payload = { ...payload, uses: [...current, use] as unknown as Json };
  // RT-05: a Tool tile joins the step's own route, when it has one.
  const next = use.kind === "tool" ? withRouteTool(added, use.node_id) : added;
  if (dismissed) next.dismissed = dismissed;
  return upsertNode(withPayload(node, next));
}

/** Take an input off a step. Nothing is written if it was not there. */
export async function removeUse(node: BuildNode, use: Use): Promise<BuildNode> {
  const current = usesOf(node);
  // TR-02: a link to a made file may be stored as an output or as a file (`withMadeLinks`); taking it off takes off either.
  const either = (kind: UseKind) => (kind === "output" ? "file" : kind);
  const kept = current.filter((entry) => entry.node_id !== use.node_id || either(entry.kind) !== either(use.kind));
  if (kept.length === current.length) return node;
  const payload: Payload = { ...payloadOf(node), uses: kept as unknown as Json };
  return upsertNode(withPayload(node, use.kind === "tool" ? withoutRouteRefs(payload, new Set([use.node_id])) : payload));
}

/** RT-05: these tiles have gone: every link that names one comes off this step's route. Nothing is written when none did. */
export async function dropRouteRefs(node: BuildNode, ids: ReadonlySet<string>): Promise<BuildNode> {
  const payload = payloadOf(node);
  const next = withoutRouteRefs(payload, ids);
  return next === payload ? node : upsertNode(withPayload(node, next));
}

/** RT-05: a Tool tile was put inside this step: it joins the step's own route, when it has one. */
export async function addRouteTool(node: BuildNode, toolId: string): Promise<BuildNode> {
  const payload = payloadOf(node);
  const next = withRouteTool(payload, toolId);
  return next === payload ? node : upsertNode(withPayload(node, next));
}

/** TR-08: the commands a Check was tried with, as the builder lists them (`payload.tried_with`). */
export async function setTriedWith(node: BuildNode, ids: readonly string[], tree: readonly NodeTree[]): Promise<BuildNode> {
  if (node.type !== CHECK_TYPE) throw refuse("setTriedWith", "Only a check lists commands.");
  const commands = new Set(treeNodes(tree).filter((one) => one.type === COMMAND_TYPE || (one.type === MANUAL_STEP_TYPE && manualCommandOf(one.payload))).map((one) => one.id));
  if (ids.some((id) => !commands.has(id))) throw refuse("setTriedWith", "That command is not in this build.");
  return upsertNode(withPayload(node, withTried(payloadOf(node), ids)));
}

/** TR-08: these nodes have gone: a Check that lists one lets go of it, and keeps count. Nothing is written when none did. */
export async function dropTried(node: BuildNode, ids: ReadonlySet<string>): Promise<BuildNode> {
  const payload = payloadOf(node);
  const next = withoutTried(payload, ids);
  return next === payload ? node : upsertNode(withPayload(node, next));
}

/** Keep a suggestion from being offered again. `key` is "<kind>:<node_id>". */
export async function dismissSuggestion(node: BuildNode, key: string): Promise<BuildNode> {
  const [kind, ...rest] = key.split(":");
  if (!USE_KINDS.includes(kind as UseKind) || !rest.join(":")) throw refuse("dismissSuggestion", "That is not a suggestion.");
  const raw = payloadOf(node).dismissed;
  const dismissed = Array.isArray(raw) ? raw.filter((entry): entry is string => typeof entry === "string") : [];
  if (dismissed.includes(key)) return node;
  return upsertNode(withPayload(node, { ...payloadOf(node), dismissed: [...dismissed, key] }));
}

/** CA-04 P2: keep a block sent with an imported prompt from being offered again. `key` is "sent:<n>". */
export async function dismissSentWith(node: BuildNode, key: string): Promise<BuildNode> {
  if (!/^sent:\d+$/.test(key)) throw refuse("dismissSentWith", "That is not a suggestion.");
  const dismissed = dismissedOf(payloadOf(node));
  if (dismissed.includes(key)) return node;
  return upsertNode(withPayload(node, { ...payloadOf(node), dismissed: [...dismissed, key] }));
}

/**
 * How an agent or a team runs (CONCEPT §3). "When I asked" (once) is no `runs` at all.
 * Several at the same time needs a count, any whole number; the others take one short line.
 */
export async function setRuns(node: BuildNode, runs: Runs | null): Promise<BuildNode> {
  if (node.type !== AGENT_TYPE && node.type !== TEAM_TYPE) throw refuse("setRuns", "Only an agent or a team has a way it starts.");
  const payload = { ...payloadOf(node) };
  delete payload.runs;
  const next = runsPayload("setRuns", runs);
  if (next) payload.runs = next;
  return upsertNode(withPayload(node, payload));
}

/** The `runs` value to store, checked; null for "When I asked", which is no `runs` at all. */
function runsPayload(operation: string, runs: Runs | null | undefined): Json | null {
  if (!runs || runs.how === "once") return null;
  if (!RUNS_HOWS.includes(runs.how)) throw refuse(operation, "That is not a way to start.");
  const next: Runs = { how: runs.how };
  if (runs.how === "parallel") {
    const count = runs.count;
    if (typeof count !== "number" || !Number.isInteger(count) || count < RUNS_COUNT_MIN || count > RUNS_COUNT_MAX) {
      throw refuse(operation, "Several at the same time is a whole number from 1.");
    }
    next.count = count;
  } else if (runs.how === "goal") {
    // The goal is the session's (making.sessions_meta), never repeated here.
  } else {
    const detail = (runs.detail ?? "").trim();
    const max = runs.how === "until" ? UNTIL_DETAIL_MAX : runs.how === "script" ? SCRIPT_DETAIL_MAX : runs.how === "background" ? BACKGROUND_DETAIL_MAX : runs.how === "ongoing" ? ONGOING_DETAIL_MAX : WHEN_DETAIL_MAX;
    if (detail.length > max) throw refuse(operation, `Line: ${max} characters max`);
    if (detail) next.detail = detail;
  }
  if (runsTakeChannels(runs.how) && runs.channels && runs.channels.length > 0) {
    const channels = [...new Set(runs.channels.filter((id) => typeof id === "string" && id.length > 0))];
    if (channels.length > RUNS_CHANNELS_MAX) throw refuse(operation, `Up to ${RUNS_CHANNELS_MAX} channels.`);
    next.channels = channels;
  }
  return next as unknown as Json;
}

/** Say once that the type is not in the registry yet, then stop. */
async function requireLiveType(operation: string, key: string, message: string = NODE_TYPE_MISSING): Promise<void> {
  const type = await getNodeType(key);
  if (!type || !type.is_active) throw refuse(operation, message);
}

const titleOrNull = (value: string | null | undefined): string | null => value?.trim() || null;

/** What an agent ran in, the models it used and the tools it could call (CA-02 P5). Every key is optional. */
export interface AgentSetup {
  /** A tool id or a typed name; null or absent when it names none. */
  harness?: string | null;
  /**
   * SV-27: Harness has three states: a harness picked; Built in code (no harness), stored as `built_in_code: true`; and Not sure,
   * which stores neither. An old agent with no harness reads as Not sure: the two cannot be told apart.
   */
  builtInCode?: boolean;
  /** Every model with its role, the main one first. Stored only when there is more than one. */
  models?: readonly AgentModel[];
  /** The integration nodes the agent may call. */
  toolRefs?: readonly string[];
  /** CA-03 P6: what it remembers, up to 200 characters; empty leaves the key out. */
  memory?: string | null;
  /** CA-05 P9: how it tidies its notes, up to 120 characters; empty leaves the key out. */
  memoryTidy?: string | null;
  /** CA-05 P9: what it changes each round, up to 120 characters; empty leaves the key out. */
  changesEachRound?: string | null;
}

/**
 * The payload keys an agent's setup writes, checked. `model` is the main model and stays required: everything that
 * reads an agent reads it. A row of `models` with no model is refused; so is a fifth row.
 */
function setupPayload(operation: string, model: string, { harness, builtInCode, models, toolRefs, memory, memoryTidy, changesEachRound }: AgentSetup): Payload {
  const main = model.trim();
  // AG-02: an agent whose model nobody was asked for is kept without one, a team's first agent too (AG-08).
  if (!main && models && models.length > 0) throw refuse(operation, "An agent needs a model.");
  const out: Payload = main ? { model: main } : {};
  const named = harness?.trim();
  if (named) {
    if (named.length > HARNESS_MAX) throw refuse(operation, `Harness: ${HARNESS_MAX} characters max`);
    out.harness = toolFor(named)?.id ?? named;
  } else if (builtInCode) {
    out.built_in_code = true;
  }
  if (models && models.length > 0) {
    if (models.length > AGENT_MODELS_MAX) throw refuse(operation, `Models: ${AGENT_MODELS_MAX} max`);
    const rows = models.map((row, index) => {
      const name = row.model.trim();
      if (!name) throw refuse(operation, "Each model needs its name.");
      const role = index === 0 ? "main" : row.role.trim();
      if (!role || role.length > ROLE_MAX) throw refuse(operation, `A role is 1 to ${ROLE_MAX} characters.`);
      return { model: name, role };
    });
    if (rows[0].model !== main) throw refuse(operation, "The first model is the agent's main model.");
    if (rows.length > 1) out.models = rows as unknown as Json;
  }
  const refs = [...new Set((toolRefs ?? []).filter((ref) => typeof ref === "string" && ref))];
  if (refs.length) out.tools = refs.map((ref) => ({ tool_ref: ref })) as unknown as Json;
  const remembers = memory?.trim();
  if (remembers) {
    if (remembers.length > MEMORY_MAX) throw refuse(operation, `What it remembers: ${MEMORY_MAX} characters max`);
    out.memory = remembers;
  }
  const tidy = memoryTidy?.trim();
  if (tidy) {
    if (tidy.length > MEMORY_TIDY_MAX) throw refuse(operation, `How it tidies its notes: ${MEMORY_TIDY_MAX} characters max`);
    out.memory_tidy = tidy;
  }
  const changes = changesEachRound?.trim();
  if (changes) {
    if (changes.length > CHANGES_EACH_ROUND_MAX) throw refuse(operation, `What it changes each round: ${CHANGES_EACH_ROUND_MAX} characters max`);
    out.changes_each_round = changes;
  }
  return out;
}

/**
 * An agent: top level, or inside a team when `parentId` names one (UI-P69).
 * A blank name saves as null, so the default "Agent {n}" shows. CA-02 P5: it
 * can name its harness, its models with their roles and the tools it calls.
 */
export async function addAgent(
  buildId: string,
  tree: readonly NodeTree[],
  { name, model, parentId, instructions, session, runs, ...setup }: { name?: string | null; model: string; parentId?: string | null; instructions?: string; session?: string | null; runs?: Runs | null } & AgentSetup,
): Promise<BuildNode> {
  const keys = setupPayload("addAgent", model, setup);
  const title = titleOrNull(name);
  if (title && title.length > TITLE_MAX) throw refuse("addAgent", `Title: ${TITLE_MAX} characters max`);
  const start = runsPayload("addAgent", runs);
  const node = { type: AGENT_TYPE, title, payload: { system_prompt: instructions ?? "", ...keys, ...(start ? { runs: start } : null), ...(session && !parentId ? { session } : null) } as Json };
  return parentId ? placeChildNode(buildId, tree, parentId, node) : placeTopNode(buildId, tree, node);
}

/** RT-06: what a subagent is made with. Only the step it goes in is required. */
export interface SubagentInput extends SubagentFacts {
  title?: string | null;
  /** Its own model; absent, it ran on the model of the step that started it. */
  model?: string | null;
}

/** AG-02: whether work an agent did can go inside this step. */
export const takesSubagent = (tree: readonly NodeTree[], id: string): boolean => nestHomeRefusal(tree, id, AGENT_TYPE) === null;

/** RT-06 Part 2: a subagent, inside the step (or the subagent) that started it. */
export async function addSubagent(buildId: string, tree: readonly NodeTree[], parentId: string, { title, model, ...facts }: SubagentInput): Promise<BuildNode> {
  const { returned, messages } = facts;
  const why = nestHomeRefusal(tree, parentId, AGENT_TYPE);
  if (why) throw refuse("addSubagent", why);
  const name = titleOrNull(title);
  if (name && name.length > TITLE_MAX) throw refuse("addSubagent", `Title: ${TITLE_MAX} characters max`);
  if ((returned ?? "").trim().length > RETURNED_MAX) throw refuse("addSubagent", `What it returned: ${RETURNED_MAX} characters max`);
  if (messages !== undefined && !(Number.isInteger(messages) && messages >= 0 && messages <= SUBAGENT_MESSAGES_MAX)) throw refuse("addSubagent", "Messages is a whole number.");
  const ran = model?.trim();
  return placeChildNode(buildId, tree, parentId, {
    type: AGENT_TYPE,
    title: name,
    payload: { subagent: true, system_prompt: "", ...(ran ? { model: ran } : null), ...subagentPatch(subagentFactsOf(subagentPatch(facts))), ...subagentPlaceIn(tree, parentId) } as unknown as Json,
  });
}

/** A team is never empty: it is made holding one agent, which `model` and the setup describe. Being first does not make it the lead (AG-08). */
export async function addTeam(
  buildId: string,
  tree: readonly NodeTree[],
  { name, model, instructions, session, runs, agentName, ...setup }: { name?: string | null; model: string; instructions?: string; session?: string | null; runs?: Runs | null; agentName?: string | null } & AgentSetup,
): Promise<{ team: BuildNode; agent: BuildNode }> {
  await requireLiveType("addTeam", TEAM_TYPE);
  const title = titleOrNull(name);
  if (title && title.length > TITLE_MAX) throw refuse("addTeam", `Title: ${TITLE_MAX} characters max`);
  const keys = setupPayload("addTeam", model, setup);
  const start = runsPayload("addTeam", runs);
  const team = await placeTopNode(buildId, tree, { type: TEAM_TYPE, title, payload: { ...(session ? { session } : null), ...(start ? { runs: start } : null) } as Json });
  // SW-08 P1: its first agent keeps the name it was given in the Team progression; null shows its default title, as before.
  const first = titleOrNull(agentName);
  if (first && first.length > TITLE_MAX) throw refuse("addTeam", `Title: ${TITLE_MAX} characters max`);
  const agent = await placeChildNode(buildId, [], team.id, { type: AGENT_TYPE, title: first, payload: { system_prompt: instructions ?? "", ...keys } as Json });
  return { team, agent };
}

// --- CA-13: decisions and "Runs when" ----------------------------------------

/** What a Decision holds when it is added or changed. `answer` is one real answer, when the maker has one. */
export interface DecisionInput extends PipelineFields {
  /** A blank name saves as null, so the default (its question names) shows. */
  name?: string | null;
  provider: string;
  model: string;
  via?: "api" | "adapter";
  /** The Code tiles that make the call (rule 4). */
  calledFrom?: readonly string[];
  /** The step the state came from (writes a Uses link), or null when typed. */
  stateFrom?: string | null;
  stateSample?: string;
  questions: readonly DecisionQuestion[];
  answer?: Record<string, DecisionAnswer>;
  source?: "run" | "maker";
  /** "Installation command", as given. */
  install?: string;
  /** CA-15 P8: input and expected output pairs. */
  examples?: readonly DecisionExample[];
  /** CA-15 P8: what to do when it is not confident. */
  lowConfidence?: LowConfidence;
  session?: string | null;
}

/** The payload keys a Decision writes, checked. */
function decisionPayload(operation: string, input: DecisionInput): Payload {
  const provider = input.provider.trim();
  if (!provider) throw refuse(operation, "A decision needs a model or service.");
  const why = questionsRefusal(input.questions, input.name?.trim() || undefined, { candidates: Boolean(input.candidatesFrom) });
  if (why) throw refuse(operation, why);
  // SV-29 P1: candidates, few-shot and fine-tuning each need what they stand on.
  const pipelineWhy = pipelineRefusal(input, { examples: (input.examples ?? []).filter((example) => example.input.trim() || example.output.trim()).length, takesOptions: input.questions.some((q) => takesOptions(q.type)) });
  if (pipelineWhy) throw refuse(operation, pipelineWhy);
  if ((input.stateSample ?? "").length > STATE_SAMPLE_MAX) throw refuse(operation, `State: ${STATE_SAMPLE_MAX.toLocaleString("en-GB")} characters max`);
  const out: Payload = {
    provider: toolFor(provider)?.id ?? provider,
    model: input.model.trim(),
    questions: input.questions.map((q) => ({
      id: q.id.trim(),
      type: q.type,
      instructions: q.instructions.trim(),
      ...(takesOptions(q.type) ? { options: (q.options ?? []).map((o) => ({ key: o.key.trim(), ...(o.line?.trim() ? { line: o.line.trim() } : null) })) } : null),
      ...(q.type === "score" ? { levels: (q.levels ?? []).map((level) => level.trim()) } : null),
      ...(q.type === "extract" ? { field: q.field ?? "text" } : null),
    })) as unknown as Json,
  };
  if (input.via) out.via = input.via;
  const called = [...new Set((input.calledFrom ?? []).filter(Boolean))];
  if (called.length) out.called_from = called;
  if (input.stateFrom) out.state_from = input.stateFrom;
  if (input.stateSample?.trim()) out.state_sample = input.stateSample;
  if (input.answer && Object.keys(input.answer).length) {
    out.answer = input.answer as unknown as Json;
    out.source = input.source ?? "maker";
  }
  if (input.install?.trim()) out.install = input.install.trim();
  const examples = (input.examples ?? []).map((example) => ({ input: example.input.trim(), output: example.output.trim() })).filter((example) => example.input || example.output);
  if (examples.length > 0) out.examples = examples;
  if (input.lowConfidence) out.low_confidence = input.lowConfidence as unknown as Json;
  Object.assign(out, pipelinePayload(input));
  return out;
}

/** SV-29 P2: what a Retrieval tile holds when it is added. */
export interface RetrievalInput extends Partial<Omit<RetrievalFacts, "recall">> {
  recall?: readonly RetrievalFacts["recall"][number][];
  name?: string | null;
  session?: string | null;
}

/** SV-29 P2: Add › Retrieval: a numbered runtime tile at the top level. Every field is optional; `step: true` makes it a tile. */
export async function addRetrieval(buildId: string, tree: readonly NodeTree[], input: RetrievalInput): Promise<BuildNode> {
  await requireLiveType("addRetrieval", RETRIEVAL_TYPE);
  const why = retrievalRefusal(input);
  if (why) throw refuse("addRetrieval", why);
  const title = titleOrNull(input.name);
  if (title && title.length > TITLE_MAX) throw refuse("addRetrieval", `Title: ${TITLE_MAX} characters max`);
  return placeTopNode(buildId, tree, { type: RETRIEVAL_TYPE, title, payload: { ...retrievalPayload(input), ...(input.session ? { session: input.session } : null) } as Json });
}

/** A Decision: top level, a runtime tile. Refused until the CA-13 database change is live. */
export async function addDecision(buildId: string, tree: readonly NodeTree[], input: DecisionInput): Promise<BuildNode> {
  await requireLiveType("addDecision", DECISION_TYPE, DECISION_TYPE_MISSING);
  const title = titleOrNull(input.name);
  if (title && title.length > TITLE_MAX) throw refuse("addDecision", `Title: ${TITLE_MAX} characters max`);
  const keys = decisionPayload("addDecision", input);
  const uses = input.stateFrom ? [{ kind: "output", node_id: input.stateFrom }] : [];
  return placeTopNode(buildId, tree, { type: DECISION_TYPE, title, payload: { ...keys, ...(uses.length ? { uses } : null), ...(input.session ? { session: input.session } : null) } as Json });
}

/** Change a Decision's settings. Keys it does not write (its place, "Runs when", costs) are kept. */
export async function setDecision(node: BuildNode, input: DecisionInput): Promise<BuildNode> {
  if (node.type !== DECISION_TYPE) throw refuse("setDecision", "That is not a decision.");
  const keys = decisionPayload("setDecision", input);
  const old = payloadOf(node);
  const payload: Payload = { ...old };
  for (const key of ["via", "called_from", "state_from", "state_sample", "answer", "source", "install", "examples", "low_confidence", ...PIPELINE_KEYS]) delete payload[key];
  Object.assign(payload, keys);
  // The state's Uses link follows "What it reads": the old output link goes, the new one is added.
  const kept = usesOf(node).filter((use) => !(use.kind === "output" && use.node_id === old.state_from));
  if (input.stateFrom && !kept.some((use) => use.kind === "output" && use.node_id === input.stateFrom)) kept.push({ kind: "output", node_id: input.stateFrom });
  if (kept.length) payload.uses = kept as unknown as Json;
  else delete payload.uses;
  const title = titleOrNull(input.name);
  if (title && title.length > TITLE_MAX) throw refuse("setDecision", `Title: ${TITLE_MAX} characters max`);
  return upsertNode({ ...withPayload(node, payload), title });
}

/** What Details can write to a tile beyond its own fields (CA-13). A key left out is kept; `null` takes it off. */
export interface RuntimePatch {
  helpers?: readonly Helper[] | null;
  definedIn?: readonly string[] | null;
  traceUrl?: string | null;
  install?: string | null;
  outputShape?: OutputShape | null;
  buildCost?: CostFigures | null;
  runCost?: RunCost | null;
  /** SV-29 P5: items a day; null takes it off. */
  volume?: Volume | null;
}

const RUNTIME_TYPES = new Set([AGENT_TYPE, TEAM_TYPE, CODE_TYPE, DECISION_TYPE, TOOL_TYPE, RETRIEVAL_TYPE]);

/**
 * CA-13: the runtime facts of a tile, checked. Helpers, "defined in" and a trace link belong to an agent; an install line to
 * an agent or a decision; an answer shape to a prompt or an agent; what it took to make to any tile; what it costs to run to a
 * runtime tile only (rule 3).
 */
export async function setRuntimeFields(node: BuildNode, patch: RuntimePatch): Promise<BuildNode> {
  const payload = { ...payloadOf(node) };
  const set = (key: string, value: unknown) => {
    if (value === null || value === undefined) delete payload[key];
    else payload[key] = value as Json;
  };
  const agent = node.type === AGENT_TYPE;
  if ("helpers" in patch) {
    if (!agent) throw refuse("setRuntimeFields", "Only an agent has helpers.");
    const list = patch.helpers ?? [];
    const why = helpersRefusal(list);
    if (why) throw refuse("setRuntimeFields", `${why}.`);
    set("helpers", list.length ? list : null);
  }
  if ("definedIn" in patch) {
    if (!agent) throw refuse("setRuntimeFields", "Only an agent is defined in code.");
    const ids = [...new Set((patch.definedIn ?? []).filter(Boolean))];
    set("defined_in", ids.length ? ids : null);
  }
  if ("traceUrl" in patch) {
    if (!agent) throw refuse("setRuntimeFields", "Only an agent has a trace link.");
    const why = traceRefusal(patch.traceUrl ?? "");
    if (why) throw refuse("setRuntimeFields", why);
    set("trace_url", patch.traceUrl?.trim() ? (traceUrlOf(patch.traceUrl) as string) : null);
  }
  if ("install" in patch) {
    if (!agent && node.type !== DECISION_TYPE) throw refuse("setRuntimeFields", "Only an agent or a decision has an install line.");
    const line = patch.install?.trim() ?? "";
    if (line.length > 400) throw refuse("setRuntimeFields", "Install line: 400 characters max");
    set("install", line || null);
  }
  if ("outputShape" in patch) {
    if (!agent && node.type !== PROMPT_TYPE) throw refuse("setRuntimeFields", "Only a prompt or an agent has an answer shape.");
    if (patch.outputShape) {
      const why = shapeRefusal(patch.outputShape);
      if (why) throw refuse("setRuntimeFields", why);
    }
    set("output_shape", patch.outputShape ?? null);
  }
  if ("buildCost" in patch) {
    if (patch.buildCost) {
      const why = costRefusal(patch.buildCost);
      if (why) throw refuse("setRuntimeFields", why);
    }
    set("build_cost", patch.buildCost && buildCostOf(patch.buildCost) ? patch.buildCost : null);
  }
  if ("runCost" in patch) {
    if (!RUNTIME_TYPES.has(node.type)) throw refuse("setRuntimeFields", "Only a runtime step has a cost to use.");
    if (patch.runCost) {
      const why = costRefusal(patch.runCost);
      if (why) throw refuse("setRuntimeFields", why);
    }
    if (patch.runCost && patch.runCost.itemNoun && patch.runCost.itemNoun.trim().length > ITEM_NOUN_MAX) throw refuse("setRuntimeFields", `Item: ${ITEM_NOUN_MAX} characters max`);
    if (patch.runCost && patch.runCost.per === "item" && !patch.runCost.itemNoun?.trim()) throw refuse("setRuntimeFields", "A cost per item says what the item is: a product, a ticket.");
    // The stored key is `item_noun`; the figures read back through `runCostOf`.
    const { itemNoun, ...stored } = patch.runCost ?? ({} as RunCost);
    set("run_cost", patch.runCost && runCostOf(patch.runCost) ? { ...stored, ...(itemNoun?.trim() ? { item_noun: itemNoun.trim() } : null) } : null);
  }
  if ("volume" in patch) {
    if (!RUNTIME_TYPES.has(node.type)) throw refuse("setRuntimeFields", "Only a runtime step has a daily volume.");
    if (patch.volume && volumeOf(patch.volume) === null) throw refuse("setRuntimeFields", `Daily volume: a whole number of items, up to ${VOLUME_MAX.toLocaleString("en-GB")}`);
    set("volume", patch.volume ?? null);
  }
  return upsertNode(withPayload(node, payload));
}

/** The decisions of a build as `runsWhenRefusal` reads them: id, top-level order and facts. */
export const decisionRefsOf = (steps: readonly Step[]): DecisionRef[] =>
  steps.flatMap((step, index) => (step.kind === "decision" ? [{ id: step.id, index, facts: step.decision ?? null }] : []));

/** The top-level index of a step, or of the team it sits in; -1 when it is not in `steps`. */
export const topIndexOf = (steps: readonly Step[], id: string): number => steps.findIndex((step) => step.id === id || step.children.some((child) => child.id === id));

/**
 * CA-13 P3: set or clear when a runtime tile runs. Refused for a prompt, manual step, file, result or session head, for a
 * decision at or below it, and for a question or value the decision does not have (`runsWhenRefusal`).
 */
export async function setRunsWhen(node: BuildNode, steps: readonly Step[], runsWhen: RunsWhen | null): Promise<BuildNode> {
  const payload = { ...payloadOf(node) };
  delete payload.runs_when;
  if (runsWhen) {
    const kind = node.type === TEAM_TYPE ? "team" : node.type === AGENT_TYPE ? "agent" : node.type === CODE_TYPE ? "code" : node.type === DECISION_TYPE ? "decision" : isStepTile(node) && node.type === TOOL_TYPE ? "tool" : node.type;
    const why = runsWhenRefusal(kind, topIndexOf(steps, node.id), runsWhen, decisionRefsOf(steps));
    if (why) throw refuse("setRunsWhen", why);
    payload.runs_when = runsWhen as unknown as Json;
  }
  return upsertNode(withPayload(node, payload));
}

/**
 * Change what an agent ran in, its models or its tools (CA-02 P5, from Details). The keys given replace the stored
 * ones; a key left out is kept. `model` is the main model, and a single model clears `models`.
 */
export async function setAgentSetup(node: BuildNode, { model, ...setup }: { model: string } & AgentSetup): Promise<BuildNode> {
  if (node.type !== AGENT_TYPE) throw refuse("setAgentSetup", "Only an agent names what ran it.");
  const keys = setupPayload("setAgentSetup", model, setup);
  let payload: Payload = { ...payloadOf(node) };
  if (keys.model) payload.model = keys.model;
  else delete payload.model;
  if ("harness" in setup || "builtInCode" in setup) {
    if (keys.harness) payload.harness = keys.harness;
    else delete payload.harness;
    // SV-27: Built in code is kept only with no harness; Not sure stores neither.
    if (keys.built_in_code === true) payload.built_in_code = true;
    else delete payload.built_in_code;
  }
  if ("models" in setup) {
    if (keys.models) payload.models = keys.models;
    else delete payload.models;
  }
  if ("toolRefs" in setup) {
    const before = toolRefsOf(payload);
    if (keys.tools) payload.tools = keys.tools;
    else delete payload.tools;
    // RT-05: the agent's own route follows the tools it could call.
    const after = toolRefsOf(payload);
    payload = withoutRouteRefs(payload, new Set(before.filter((ref) => !after.includes(ref))));
    for (const ref of after) if (!before.includes(ref)) payload = withRouteTool(payload, ref);
  }
  if ("memory" in setup) {
    if (keys.memory) payload.memory = keys.memory;
    else delete payload.memory;
  }
  if ("memoryTidy" in setup) {
    if (keys.memory_tidy) payload.memory_tidy = keys.memory_tidy;
    else delete payload.memory_tidy;
  }
  if ("changesEachRound" in setup) {
    if (keys.changes_each_round) payload.changes_each_round = keys.changes_each_round;
    else delete payload.changes_each_round;
  }
  return upsertNode(withPayload(node, payload));
}

/**
 * AG-01: a save changed an agent's setup: `before` is its payload as the save found it. When a step used that setup or `changedIn`
 * says where it changed (`keepsVersion`), it goes to `previous` and the version rises; what names the agent and had not said a
 * version keeps the one it used. Resolves with every row written, the agent first; none when the setup is as it was or not kept.
 */
export async function keepAgentVersion(node: BuildNode, tree: readonly NodeTree[], before: unknown, changedIn: string | null): Promise<BuildNode[]> {
  if (!isVersioned(node)) return [];
  const payload = payloadOf(node);
  const next = withNewVersion(before, payload, changedIn);
  if (next === payload || !keepsVersion(treeNodes(tree), node.id, versionOf(payload), changedIn)) return [];
  const rows = [await upsertNode(withPayload(node, next as Payload))];
  for (const other of treeNodes(tree)) {
    const kept = other.id === node.id ? null : withAgentVersion(other, node.id, versionOf(payload));
    if (kept) rows.push(await upsertNode(withPayload(other as unknown as BuildNode, kept as Payload)));
  }
  return rows;
}

/**
 * CA-05 P8: how a model was run (`payload.modelRun = { precision, where }`), beside the model it belongs to. Null, or a
 * run with neither key, takes it off. For a prompt, an agent (its main model) or code.
 */
export async function setModelRun(node: BuildNode, run: ModelRun | null): Promise<BuildNode> {
  if (node.type !== PROMPT_TYPE && node.type !== AGENT_TYPE && node.type !== CODE_TYPE) throw refuse("setModelRun", "Only a prompt, an agent or code has a model that was set up.");
  const payload = { ...payloadOf(node) };
  const kept = run ? modelRunOf(run) : null;
  if (run && kept) {
    const why = modelRunRefusal(kept);
    if (why) throw refuse("setModelRun", why);
  }
  if (kept) payload.modelRun = kept as unknown as Json;
  else delete payload.modelRun;
  return upsertNode(withPayload(node, payload));
}

/**
 * CA-05 P9: two optional lines of an agent, each up to 120 characters: how it tidies its notes (`payload.memory_tidy`)
 * and, for one that runs again until a condition was met, what it changes each round (`payload.changes_each_round`).
 * A key left out is kept; an empty one takes its key off.
 */
export async function setAgentNotes(node: BuildNode, notes: { memoryTidy?: string | null; changesEachRound?: string | null }): Promise<BuildNode> {
  if (node.type !== AGENT_TYPE) throw refuse("setAgentNotes", "Only an agent has these lines.");
  const payload = { ...payloadOf(node) };
  const apply = (key: "memory_tidy" | "changes_each_round", value: string | null | undefined, max: number, label: string) => {
    if (value === undefined) return;
    const said = (value ?? "").trim();
    if (said.length > max) throw refuse("setAgentNotes", `${label}: ${max} characters max`);
    if (said) payload[key] = said;
    else delete payload[key];
  };
  apply("memory_tidy", notes.memoryTidy, MEMORY_TIDY_MAX, "How it tidies its notes");
  apply("changes_each_round", notes.changesEachRound, CHANGES_EACH_ROUND_MAX, "What it changes each round");
  return upsertNode(withPayload(node, payload));
}

/** The build's integration node for a tool, matched by the registry's tool or by its name in any case; null when there is none. */
export function toolNodeFor(tree: readonly Pick<BuildNode, "id" | "type" | "parent_id" | "payload">[], tool: string): string | null {
  const wanted = tool.trim();
  if (!wanted) return null;
  const known = toolFor(wanted);
  for (const node of tree) {
    if (node.type !== TOOL_TYPE || node.parent_id !== null) continue;
    const service = labelOf(payloadOf(node).service)?.trim();
    if (!service) continue;
    if (known ? toolFor(service)?.id === known.id : service.toLowerCase() === wanted.toLowerCase()) return node.id;
  }
  return null;
}

/** An agent's instructions: `payload.system_prompt`, which is its sub-step n.1. */
export async function setInstructions(agent: BuildNode, text: string): Promise<BuildNode> {
  if (agent.type !== AGENT_TYPE) throw refuse("setInstructions", "Only an agent has instructions.");
  return upsertNode(withPayload(agent, { ...payloadOf(agent), system_prompt: text }));
}

/** A further prompt inside an agent. Refuses empty text. */
export async function addAgentPrompt(agent: BuildNode, tree: readonly NodeTree[], text: string): Promise<BuildNode> {
  if (agent.type !== AGENT_TYPE) throw refuse("addAgentPrompt", "Prompts go inside an agent.");
  if (!text.trim()) throw refuse("addAgentPrompt", "A prompt needs its text.");
  return placeChildNode(agent.build_id, tree, agent.id, { type: PROMPT_TYPE, title: null, payload: { text }, source_ref: null });
}

/**
 * CA-12 P10: the lines and place of a manual step, checked. `lines` is 1 to 12 lines of at most 140 characters; a step saved
 * before this gave one line as `text`. Where it was done is an app (from the apps list), a terminal, a phone, offline or
 * another website with a link; the old `tool` key keeps its name so a reader of an older page still sees where.
 */
function manualKeys(operation: string, input: { tool?: string; text?: string; lines?: readonly string[]; where?: ManualWhere | null }): { tool: string; text: string; where: ManualWhere | null } {
  const lines = (input.lines ?? manualLinesOf(input.text ?? "")).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) throw refuse(operation, `A manual step is 1 to ${MANUAL_LINES_MAX} lines of up to ${MANUAL_TEXT_MAX} characters.`);
  if (lines.length > MANUAL_LINES_MAX) throw refuse(operation, `Lines: ${MANUAL_LINES_MAX} max`);
  if (lines.some((line) => line.length > MANUAL_TEXT_MAX)) throw refuse(operation, `Each line: ${MANUAL_TEXT_MAX} characters max`);
  let where: ManualWhere | null = null;
  if (input.where) {
    const name = input.where.name?.trim() || null;
    const url = input.where.url?.trim() || null;
    if (name && name.length > MANUAL_TOOL_MAX) throw refuse(operation, `A name is 1 to ${MANUAL_TOOL_MAX} characters.`);
    if (input.where.kind === "app" && !name) throw refuse(operation, "Say which app it was done in.");
    if (input.where.kind === "site" && !name && !url) throw refuse(operation, "Say which website it was done on.");
    where = { kind: input.where.kind, name: input.where.kind === "app" || input.where.kind === "site" ? name : null, url: input.where.kind === "site" ? url : null };
  }
  const tool = where ? manualWhereLabel(where) : (input.tool ?? "").trim();
  if (!tool || tool.length > MANUAL_TOOL_MAX) throw refuse(operation, `A tool is 1 to ${MANUAL_TOOL_MAX} characters.`);
  return { tool, text: lines.join("\n"), where };
}

const wherePayload = (where: ManualWhere): Json => ({ kind: where.kind, ...(where.name ? { name: where.name } : null), ...(where.url ? { url: where.url } : null) }) as Json;

/** TR-10: what the step of a command run by hand says: the command's first line, cut to what a line holds. */
const commandLine = (command: string): string => command.trim().split(/\r?\n/)[0].slice(0, MANUAL_TEXT_MAX);

export async function addManualStep(
  buildId: string,
  tree: readonly NodeTree[],
  input: { tool?: string; text?: string; lines?: readonly string[]; where?: ManualWhere | null; media_id?: string | null; session?: string | null; gate?: object; /** TR-10: the command the builder ran by hand. */ command?: CommandInput; /** LP-03: the branches and pieces it brought together, each once. */ uses?: readonly Use[] },
): Promise<BuildNode> {
  await requireLiveType("addManualStep", MANUAL_STEP_TYPE);
  if (input.command) {
    const why = commandRefusal(input.command);
    if (why) throw refuse("addManualStep", why);
    const { harness: _harness, ...keys } = typedCommandOf(input.command, "builder");
    // Its own words are the command, in the terminal: what `manualCommandOf` reads is beside them.
    const { tool, text, where } = manualKeys("addManualStep", { where: { kind: "terminal", name: null, url: null }, lines: [commandLine(input.command.command)] });
    return placeTopNode(buildId, tree, { type: MANUAL_STEP_TYPE, title: null, payload: { tool, text, where: wherePayload(where as ManualWhere), ...keys, ...(input.session ? { session: input.session } : null) } as Json });
  }
  // SV-28 P4: Add > Approval is a manual step that holds a gate and no lines: titled "Approval", numbered like any step. It is made
  // last and then moved into place, so its blocked steps are checked once it is there (`tidyTeamWork`).
  if (input.gate) {
    let gate: Json | null;
    try {
      gate = cleanExtras(MANUAL_STEP_TYPE, { gate: input.gate }).gate;
    } catch (cause) {
      throw refuse("addManualStep", cause instanceof Error ? cause.message : "That value is not allowed.");
    }
    return placeTopNode(buildId, tree, { type: MANUAL_STEP_TYPE, title: null, payload: { gate, ...(input.session ? { session: input.session } : null) } as Json });
  }
  const { tool, text, where } = manualKeys("addManualStep", input);
  const payload: Payload = { tool, text };
  if (where) payload.where = wherePayload(where);
  if (input.media_id) payload.media_id = input.media_id;
  if (input.session) payload.session = input.session;
  const uses = (input.uses ?? []).filter((use, at, all) => USE_KINDS.includes(use.kind) && use.node_id && all.findIndex((one) => useKey(one) === useKey(use)) === at);
  if (uses.length > 0) payload.uses = uses.map(({ kind, node_id }) => ({ kind, node_id })) as unknown as Json;
  return placeTopNode(buildId, tree, { type: MANUAL_STEP_TYPE, title: null, payload: payload as Json });
}

/**
 * Change a manual step's place, its lines or its picture (DATA §2). `tool` stays for a step edited the old way; `where`
 * and `lines` are CA-12 P10's. `media_id: null` takes the picture off.
 */
export async function setManualFields(
  node: BuildNode,
  fields: { tool?: string; text?: string; lines?: readonly string[]; where?: ManualWhere | null; media_id?: string | null },
): Promise<BuildNode> {
  if (node.type !== MANUAL_STEP_TYPE) throw refuse("setManualFields", "That is not a manual step.");
  const payload = { ...payloadOf(node) };
  const current = manualWhereOf(payload);
  const touches = fields.tool !== undefined || fields.text !== undefined || fields.lines !== undefined || fields.where !== undefined;
  if (touches) {
    const keys = manualKeys("setManualFields", {
      tool: fields.tool ?? stringOf(payload.tool) ?? undefined,
      text: fields.text ?? (fields.lines ? undefined : (stringOf(payload.text) ?? undefined)),
      lines: fields.lines,
      where: fields.where !== undefined ? fields.where : fields.tool !== undefined ? null : current,
    });
    payload.tool = keys.tool;
    payload.text = keys.text;
    if (keys.where) payload.where = wherePayload(keys.where);
    else if (fields.where === null || fields.tool !== undefined) delete payload.where;
  }
  if (fields.media_id !== undefined) {
    if (fields.media_id) payload.media_id = fields.media_id;
    else delete payload.media_id;
  }
  return upsertNode(withPayload(node, payload));
}

/** The longest tool name code is written with, as a prompt's. */
const CODE_TOOL_MAX = 40;

/**
 * Lines of code the maker wrote or ran (CA-02 P7), top level and numbered like any step. Refuses empty source and
 * source over 100,000 characters; `language` is one of the schema's; `tool` and `model` ("Written with") follow a
 * typed prompt's rules and are optional. Nothing here, or anywhere in the composer, runs it.
 */
export async function addCode(
  buildId: string,
  tree: readonly NodeTree[],
  {
    source,
    language,
    filename,
    tool,
    model,
    entrypoint,
    session,
    parentId,
    madeBy,
    languageSet,
    extras,
    part = null,
  }: {
    source: string;
    language: string;
    filename?: string | null;
    tool?: string | null;
    model?: string | null;
    entrypoint?: boolean;
    session?: string | null;
    parentId?: string | null;
    /** WD-11 (Decision 20): the step that made this code, so it is that step's output and never a step of its own. */
    madeBy?: string | null;
    /** WD-11 (Decision 24): the builder picked the language, so no guess overrides it. */
    languageSet?: boolean;
    /** WD-11 Part 2: the keys `codeFields.ts` cleans (`purpose`, `scope`, `based_on`, `shared`, `states` and the rest). */
    extras?: Record<string, unknown>;
    /** TR-09 Part 4: "I pasted only part of it". */
    part?: PastedPart;
  },
): Promise<BuildNode> {
  const kept = extras ? cleanExtras(CODE_TYPE, extras) : {};
  // With `shared: "none"` the lines may be empty and the purpose is needed (README Part 2).
  const refused = codeRefusal({ source, ...kept });
  if (refused) throw refuse("addCode", refused);
  if (source.length > CODE_MAX) throw refuse("addCode", "Code: 100,000 characters max");
  if (!(CODE_LANGUAGES as readonly string[]).includes(language)) throw refuse("addCode", "That is not a language the build knows.");
  const payload: Record<string, Json> = withPart({ source, language }, part);
  for (const [key, value] of Object.entries(kept)) if (value !== null) payload[key] = value;
  if (languageSet) payload.language_set = true;
  if (madeBy) {
    if (parentId) throw refuse("addCode", "Code a step made is its output, not a tile inside a step.");
    const isStep = flattenSteps(buildSteps(tree)).some((step) => step.id === madeBy && !step.id.endsWith(":instructions"));
    if (!isStep) throw refuse("addCode", "That is not a step of this build.");
    payload.made_by = madeBy;
    Object.assign(payload, lastPlaceIn(tree, madeBy));
  }
  const name = filename?.trim();
  if (name) {
    if (name.length > CODE_FILENAME_MAX) throw refuse("addCode", `File name: ${CODE_FILENAME_MAX} characters max`);
    payload.filename = name;
  }
  const named = tool?.trim();
  if (named) {
    if (named.length > CODE_TOOL_MAX) throw refuse("addCode", `Tool: ${CODE_TOOL_MAX} characters max`);
    payload.tool = toolFor(named)?.id ?? named;
  }
  if (model?.trim()) payload.model = model.trim();
  if (entrypoint) payload.entrypoint = true;
  // CA-04 P2: with `parentId`, the code is sent with that step: a tile inside it, after what it holds.
  if (parentId) {
    const why = nestHomeRefusal(tree, parentId, CODE_TYPE);
    if (why) throw refuse("addCode", why);
    return placeChildNode(buildId, tree as NodeTree[], parentId, { type: CODE_TYPE, title: null, payload });
  }
  if (session) payload.session = session;
  return placeTopNode(buildId, tree, { type: CODE_TYPE, title: null, payload });
}

/** CA-03 P5: the longest answers a check takes, and its largest count of runs. */
export const CHECK_TEXT_MAX = 280;
export const CHECK_FAIL_MAX = 600;
export const CHECK_RUNS_MAX = 10_000;

/** "2026-10-12": a real day, as a check's last run is saved. */
export const isIsoDay = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
};

export interface CheckInput {
  tested: string;
  passing: string;
  onFail?: string | null;
  passed: number;
  total: number;
  /** "2026-10-12", or nothing. */
  runAt?: string | null;
  /** The step it tested: the check uses its output. */
  testedStep?: string | null;
  /** SW-08: what it tested, as `tests` stores it: a piece's node id, or `session:<key>`. */
  tests?: string | null;
  /** CA-04 P1: the session it was added to. */
  session?: string | null;
  /** CA-12 P12: individual cases. When there are any, `passed` and `total` are worked out from them. */
  cases?: readonly CheckCase[];
  /** CA-15 P5: the optional fields of the Add dialog; each stored in the check's own payload only when given. */
  method?: CheckMethod | null;
  reviewer?: CheckReviewer | null;
  scoring?: { how: CheckScoring["how"]; target?: string } | null;
  /** RT-03: `model` may be a custom entry, kept whole. */
  modelTested?: { model: string | CustomEntry; version: string } | null;
  /** A URL, or the id and name of one file already stored. */
  evidence?: EvidencePayload | null;
  /** SV-29 P3, P4: the Check's other payload keys (test set, metric, rows, design, failure types, graders, runs per case, gate), each a stored shape; null leaves it out. Cleaned by the extras writer. */
  extras?: Record<string, unknown>;
}

/**
 * CA-12 P12: replace a check's cases (none takes them off). With cases, "passed of total" is worked out from them and
 * written beside them, so a reader of an older page sees the same numbers.
 */
export async function setCheckCases(node: BuildNode, cases: readonly CheckCase[]): Promise<BuildNode> {
  if (node.type !== CHECK_TYPE) throw refuse("setCheckCases", "Only a check has cases.");
  const why = casesRefusal(cases, failureTypesOf(payloadOf(node).failure_types).map((type) => type.name));
  if (why) throw refuse("setCheckCases", why);
  const payload = { ...payloadOf(node) };
  const kept = checkCasesOf(cases);
  if (kept.length > 0) {
    const { passed, total } = casesTotals(kept);
    payload.cases = kept as unknown as Json;
    // SV-29 P4: with runs per case the counts are the runs', not the cases': the newest run holds them.
    if (!evalHarnessOf(payload)?.runsPerCase) {
      payload.passed = passed;
      payload.total = total;
    }
  } else delete payload.cases;
  return upsertNode(withPayload(node, payload));
}

/**
 * CA-03 P5: how the build tested itself, a step like any other (it takes part in `uses`; it usually uses the step it
 * tested). Saved on `eval_run` with its own keys where they fit (`passed`, `total`, `run_at`) and three text keys:
 * `tested` and `passing` (1 to 280 characters each) and `on_fail` (up to 600). Passed and total are whole numbers
 * from 0 to 10,000, and passed is never more than the total. A check is evidence the maker gives.
 */
export async function addCheck(buildId: string, tree: readonly NodeTree[], input: CheckInput): Promise<BuildNode> {
  const payload = checkPayload("addCheck", input, tree);
  await requireLiveType("addCheck", CHECK_TYPE);
  return placeTopNode(buildId, tree, { type: CHECK_TYPE, title: null, payload });
}

/** A check's payload, checked; exported for the dialog, which says the same refusals before anything is written. */
/** CA-12 P12: why a check's cases cannot be saved, or null. A case says what went in or what was expected. */
export function casesRefusal(cases: readonly CheckCase[] | undefined, failureTypes?: readonly string[]): string | null {
  if (!cases || cases.length === 0) return null;
  if (cases.length > CASES_MAX) return `Test cases: ${CASES_MAX} max`;
  for (const c of cases) {
    if (!c.input.trim() && !c.expected.trim()) return "Each case says what went in or what was expected.";
    for (const value of [c.input, c.expected, c.actual]) if (value.trim().length > CASE_TEXT_MAX) return `Case text: ${CASE_TEXT_MAX} characters max`;
    if ((c.rule ?? "").trim().length > CASE_RULE_MAX) return `Rule: ${CASE_RULE_MAX} characters max`;
    // SV-29 P4: a case's failure type names a listed one; a cause is for a flaky case; one case is the example.
    if (c.failure_type && failureTypes && !failureTypes.includes(c.failure_type)) return `A test case is marked '${c.failure_type}', which is not a failure type listed here.`;
    if (c.flaky_cause && c.stability !== "flaky") return "A cause is for a flaky case.";
  }
  if (cases.filter((c) => c.example).length > 1) return "Only one case can be the example.";
  return null;
}

export function checkRefusal(input: Omit<CheckInput, "testedStep">): string | null {
  const tested = input.tested.trim();
  const passing = input.passing.trim();
  if (!tested) return "Test description: required";
  if (tested.length > CHECK_TEXT_MAX) return `Test description: ${CHECK_TEXT_MAX} characters max`;
  if (!passing) return "Pass criteria: required";
  if (passing.length > CHECK_TEXT_MAX) return `Pass criteria: ${CHECK_TEXT_MAX} characters max`;
  if ((input.onFail ?? "").trim().length > CHECK_FAIL_MAX) return `Failure notes: ${CHECK_FAIL_MAX} characters max`;
  const why = casesRefusal(input.cases);
  if (why) return why;
  for (const n of input.cases?.length ? [] : [input.passed, input.total]) {
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > CHECK_RUNS_MAX) return "Rounds: whole numbers, 0 to 10,000";
  }
  if (!input.cases?.length && input.passed > input.total) return "Met: no more than total";
  const day = (input.runAt ?? "").trim();
  if (day && !isIsoDay(day)) return "Format: 2026-10-12";
  return null;
}

/** Why a check's runs cannot be kept, or null. Pure, so the composer can say it before anything is written. */
export function checkRunsRefusal(runs: readonly CheckRun[], context?: { cases: number; runsPerCase: number | null }): string | null {
  if (runs.length > CHECK_RUNS_KEPT) return `Rounds: ${CHECK_RUNS_KEPT} max`;
  for (const run of runs) {
    if (!isIsoDay(run.at)) return "Format: 2026-10-12";
    for (const n of [run.passed, run.total]) {
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > CHECK_RUNS_MAX) return "Rounds: whole numbers, 0 to 10,000";
    }
    if (run.passed > run.total) return "Met: no more than total";
  }
  // SV-29 P4: ids are named once, a comparison names an earlier run, and with cases and runs per case the total is cases × runs.
  const newestFirst = [...runs].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return runExtrasRefusal(newestFirst, context);
}

/** The four text fields of the Add Check window that a check that is there can change; each key only when it is in the patch. */
export interface CheckTextPatch {
  tested?: string;
  passing?: string;
  /** Empty takes the notes off. */
  onFail?: string;
  /** "2026-10-12"; empty takes the date off. */
  runAt?: string;
}

/**
 * CA-18: change a check's test description, pass criteria, failure notes or last run date, with the rules Add › Check holds them to
 * (`checkRefusal`). Only the keys in the patch are written; every other key of the payload is written back as it was read.
 */
export async function setCheckText(node: BuildNode, patch: CheckTextPatch): Promise<BuildNode> {
  if (node.type !== CHECK_TYPE) throw refuse("setCheckText", "Only a check has these fields.");
  const payload = { ...payloadOf(node) };
  const now = {
    tested: typeof payload.tested === "string" ? payload.tested : "",
    passing: typeof payload.passing === "string" ? payload.passing : "",
    on_fail: typeof payload.on_fail === "string" ? payload.on_fail : "",
    run_at: typeof payload.run_at === "string" ? payload.run_at : "",
  };
  const next = {
    tested: patch.tested !== undefined ? patch.tested.trim() : now.tested,
    passing: patch.passing !== undefined ? patch.passing.trim() : now.passing,
    on_fail: patch.onFail !== undefined ? patch.onFail.trim() : now.on_fail,
    run_at: patch.runAt !== undefined ? patch.runAt.trim() : now.run_at,
  };
  // The counts are not this write's; zeros pass their rule.
  const why = checkRefusal({ tested: next.tested, passing: next.passing, onFail: next.on_fail, runAt: next.run_at, passed: 0, total: 0 });
  if (why) throw refuse("setCheckText", why);
  for (const [key, value] of Object.entries(next) as [keyof typeof next, string][]) {
    if (value === now[key]) continue;
    if (value) payload[key] = value;
    else delete payload[key];
  }
  return upsertNode(withPayload(node, payload));
}

/**
 * CA-18: change a piece of code's lines and language, with the rules Add › Code holds them to (some code, at most `CODE_MAX`,
 * a language the build knows). Only the keys in the patch are written. TR-09: imported lines are kept beside the builder's.
 */
export interface CodeSourcePatch {
  source?: string;
  language?: string;
  languageSet?: boolean;
  /** TR-09 Part 4: "I pasted only part of it". Absent: what is stored stays. */
  part?: PastedPart;
  /** TR-09 Part 2: false keeps that imported lines were changed, and not the lines. */
  keepOriginal?: boolean;
}

export async function setCodeSource(node: BuildNode, patch: CodeSourcePatch): Promise<BuildNode> {
  return upsertNode(withPayload(node, withOriginal(node.type, payloadOf(node), codePatched(node, patch), node.source_ref, patch.keepOriginal) as Payload));
}

/** The code's payload with the change in it, under Add's rules. */
export function codePatched(node: BuildNode, patch: CodeSourcePatch): Payload {
  if (node.type !== CODE_TYPE) throw refuse("setCodeSource", "Only code has lines.");
  let payload = { ...payloadOf(node) };
  if (patch.source !== undefined) {
    // WD-11: code that is not shared (`shared: "none"`) may have no lines.
    if (!patch.source.trim() && payload.shared !== "none") throw refuse("setCodeSource", "Code needs its lines.");
    if (patch.source.length > CODE_MAX) throw refuse("setCodeSource", "Code: 100,000 characters max");
    payload.source = patch.source;
  }
  if (patch.language !== undefined) {
    if (!(CODE_LANGUAGES as readonly string[]).includes(patch.language)) throw refuse("setCodeSource", "That is not a language the build knows.");
    payload.language = patch.language;
    // Decision 24: a language the builder picked is theirs, and no guess from a file's ending overrides it.
    if (patch.languageSet) payload.language_set = true;
  }
  if (patch.part !== undefined) payload = withPart(payload, patch.part);
  return payload;
}

/**
 * CA-05 P7: the runs of a check (`payload.runs`, newest first, up to 20). The newest run is also the check's last run,
 * so its passed, total and date are written to `passed`, `total` and `run_at` and the status line says the same. No
 * runs takes the key off and leaves the last run as it was.
 */
export async function setCheckRuns(node: BuildNode, runs: readonly CheckRun[]): Promise<BuildNode> {
  if (node.type !== CHECK_TYPE) throw refuse("setCheckRuns", "Only a check has rounds.");
  const before = checkCasesOf(payloadOf(node).cases);
  const perCase = evalHarnessOf(payloadOf(node))?.runsPerCase ?? null;
  const why = checkRunsRefusal(runs, { cases: before.length, runsPerCase: perCase });
  if (why) throw refuse("setCheckRuns", why);
  const payload = { ...payloadOf(node) };
  const sorted = checkRunsOf(runs);
  if (sorted.length === 0) delete payload.runs;
  else {
    payload.runs = sorted as unknown as Json;
    payload.passed = sorted[0].passed;
    payload.total = sorted[0].total;
    payload.run_at = sorted[0].at;
  }
  return upsertNode(withPayload(node, payload));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12 Oct", from a saved day; the day as saved when it is not one. */
export const checkDay = (day: string): string => (isIsoDay(day) ? `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}` : day);

/**
 * CA-03 P5: a check's one status line, "Met 14 of 14 · since 12 Oct", and whether every run met its criteria. Null when it has no runs to count.
 */
export function checkStatus(check: Pick<CheckFacts, "passed" | "total" | "runAt"> & Partial<Pick<CheckFacts, "casesPerRun" | "runsPerCase">>): { allPassed: boolean; line: string } | null {
  if (check.passed === null || check.total === null) return null;
  const since = check.runAt ? ` · since ${checkDay(check.runAt)}` : "";
  // TR-08 (tile rule Decision 14): "Met", as its pass criteria say it; a count is a fact, and says nothing is proved.
  // SV-29 P4: "Met 41 of 60 runs (20 cases × 3)", never "41 of 60" alone.
  if (check.casesPerRun && check.runsPerCase) return { allPassed: check.passed === check.total, line: `Met ${runsOfCasesLine(check.passed, check.casesPerRun, check.runsPerCase)}${since}` };
  return { allPassed: check.passed === check.total, line: `Met ${check.passed} of ${check.total}${since}` };
}

/** TR-08: a round of a check, or its newest counts: "40 of 40 met". */
export const metLine = (met: number, total: number): string => `${met} of ${total} met`;

/** CA-12 P12: what a check can test: any step but another check. It no longer needs an agent or code. */
const CHECKABLE: ReadonlySet<StepKind> = new Set(["prompt", "agent", "team", "manual", "code", "file", "tool"]);

/** Whether the build has something a check can test, so Add › Check is offered. */
export const canCheck = (steps: readonly Pick<Step, "kind">[]): boolean => steps.some((step) => CHECKABLE.has(step.kind));

/** The step a new check tested: the selected top-level step when it is work (not a check), else the last step that is not a check. */
export function testedStepOf(steps: readonly Step[], selectedTopId: string | null): string | null {
  const selected = steps.find((step) => step.id === selectedTopId);
  if (selected && selected.kind !== "check") return selected.id;
  return [...steps].reverse().find((step) => CHECKABLE.has(step.kind))?.id ?? null;
}

function checkPayload(operation: string, input: CheckInput, tree: readonly NodeTree[]): Json {
  const why = checkRefusal(input);
  if (why) throw refuse(operation, why);
  const given = input.cases && input.cases.length > 0 ? checkCasesOf(input.cases) : [];
  const caseWhy = casesRefusal(given, failureTypesOf((input.extras ?? {}).failure_types).map((type) => type.name));
  if (caseWhy) throw refuse(operation, caseWhy);
  const counted = given.length > 0 && !(input.extras && Number(input.extras.runs_per_case) >= 1) ? casesTotals(given) : null;
  const perCase = given.length > 0 && input.extras && Number(input.extras.runs_per_case) >= 1 ? Number(input.extras.runs_per_case) : null;
  const out: Payload = {
    tested: input.tested.trim(),
    passing: input.passing.trim(),
    // SV-29 P4: with runs per case, the total is cases × runs per case and the passed count is the one typed (the run's), else 0.
    passed: counted ? counted.passed : perCase ? (Number.isInteger(input.passed) ? input.passed : 0) : input.passed,
    total: counted ? counted.total : perCase ? given.length * perCase : input.total,
  };
  if (given.length > 0) out.cases = given as unknown as Json;
  const onFail = (input.onFail ?? "").trim();
  if (onFail) out.on_fail = onFail;
  const day = (input.runAt ?? "").trim();
  if (day) out.run_at = day;
  if (input.testedStep) {
    const isStep = topSteps(tree).some((node) => node.id === input.testedStep);
    if (!isStep) throw refuse(operation, "That is not a step of this build.");
    out.uses = [{ kind: "output", node_id: input.testedStep }] as unknown as Json;
  }
  if (input.session) out.session = input.session;
  let extras: Record<string, Json | null>;
  try {
    extras = cleanExtras(CHECK_TYPE, {
      method: input.method ?? null,
      reviewer: input.reviewer ?? null,
      scoring: input.scoring ?? null,
      model_tested: input.modelTested ?? null,
      evidence: input.evidence ?? null,
      tests: input.tests ?? null,
      ...Object.fromEntries(Object.entries(input.extras ?? {}).filter(([, value]) => value !== null && value !== undefined)),
    });
    const crossWhy = comparisonPatchRefusal({ scoring: input.scoring ? { how: input.scoring.how } : undefined }, input.extras ?? {}) ?? evalHarnessPatchRefusal({ cases: given }, input.extras ?? {});
    if (crossWhy) throw refuse(operation, crossWhy);
  } catch (cause) {
    throw refuse(operation, cause instanceof Error ? cause.message : "That value is not allowed.");
  }
  for (const [key, value] of Object.entries(extras)) if (value !== null) out[key] = value;
  return out as Json;
}

/** The top-level steps of a tree, in order: the rows that are numbered. */
export function topSteps<T extends Pick<BuildNode, "parent_id" | "position" | "type"> & { payload?: unknown }>(tree: readonly T[]): T[] {
  return byPosition(tree.filter((node) => node.parent_id === null && isStepNode(node)));
}

/**
 * SW-05: the top-level steps that take a number, in order: `topSteps` without what sits off the steps (built in a session, a repository
 * placed as setup, sent with a prompt, or made by a step). What reads flat rows (a feed card, a post, a comment's label) numbers
 * through this, as `buildSteps` does. TR-02: a row carries `made_by`, `ask`, `text`, `uses`, `attached` and its `source_ref`, so both agree.
 */
export function numberedSteps<T extends Pick<BuildNode, "id" | "parent_id" | "position" | "type"> & { payload?: unknown }>(tree: readonly T[]): T[] {
  const owners = attachmentOwners(tree as unknown as readonly NodeTree[]);
  const made = outputsInSteps(tree as readonly MakerRow[]);
  return topSteps(tree).filter((node) => !sitsOffSteps(node) && !owners.has(node.id) && !made.has(node.id));
}

/**
 * The moves that put step `id` straight after step `afterId` (the start when
 * null), handing the steps' own positions out again in order, so files, tools
 * and results keep theirs. None when it is already there.
 */
export function placeAfterMoves(
  tree: readonly Pick<BuildNode, "id" | "parent_id" | "position" | "type">[],
  id: string,
  afterId: string | null,
): NodeMove[] {
  const steps = topSteps(tree);
  const slots = steps.map((step) => step.position as number);
  const order = steps.filter((step) => step.id !== id);
  const moving = steps.find((step) => step.id === id);
  if (!moving) return [];
  const at = afterId === null ? 0 : order.findIndex((step) => step.id === afterId) + 1;
  if (afterId !== null && at === 0) return [];
  order.splice(at, 0, moving);
  return order.flatMap((step, i) => (steps[i].id === step.id ? [] : [{ id: step.id, parent_id: null, position: slots[i] }]));
}

/** Put a step straight after another, in one write. Resolves with the moves written. */
export async function placeStepAfter(
  buildId: string,
  tree: readonly Pick<BuildNode, "id" | "parent_id" | "position" | "type">[],
  id: string,
  afterId: string | null,
): Promise<NodeMove[]> {
  const moves = placeAfterMoves(tree, id, afterId);
  if (moves.length > 0) await reorderNodes(buildId, moves);
  return moves;
}

/** Swap a step with the step before or after it, whatever kind each is. */
export async function moveStep(
  buildId: string,
  tree: readonly Pick<BuildNode, "id" | "parent_id" | "position" | "type">[],
  id: string,
  direction: -1 | 1,
): Promise<NodeMove[]> {
  const steps = topSteps(tree);
  const at = steps.findIndex((step) => step.id === id);
  const moves = swapMoves(steps, at, direction);
  if (moves.length > 0) await reorderNodes(buildId, moves);
  return moves;
}

// --- tiles inside tiles (CA-04 P2) ---------------------------------------------

interface Located {
  node: NodeTree;
  /** 0 at the top level, 1 inside a top-level step, and so on. */
  depth: number;
}

function locate(tree: readonly NodeTree[], id: string, depth = 0): Located | null {
  for (const node of tree) {
    if (node.id === id) return { node, depth };
    const inner = node.children?.length ? locate(node.children, id, depth + 1) : null;
    if (inner) return inner;
  }
  return null;
}

/** The levels a node and what it holds take up: 1 for a tile that holds nothing. */
function heightOf(node: NodeTree): number {
  return 1 + Math.max(0, ...(node.children ?? []).map(heightOf));
}

const holds = (node: NodeTree, id: string): boolean => (node.children ?? []).some((child) => child.id === id || holds(child, id));

export const NEST_COPY = {
  missing: "That step is not in this build.",
  notATile: "Only a step or a file moves like that.",
  noParent: "That step is not in this build.",
  cycle: "A step can't go inside itself or anything it holds.",
  result: "Nothing goes inside a result.",
  file: "Nothing goes inside a file.",
  agent: "An agent holds its own prompts only.",
  team: "A team holds its own agents only.",
  manual: "A manual step holds code only.",
  check: "A check holds only the files it was tested on.",
  depth: `Nesting: ${NEST_DEPTH_MAX} deep max`,
} as const;

/**
 * Why a tile cannot go inside `parentId` (null: its own step at the top level), or null when it can. Pure, so the
 * List can say no to a drop before anything is written. A tile never goes inside itself or anything it holds; a
 * result holds nothing; an agent and a team keep their meaning (an agent's prompts, a team's agents); a manual step holds
 * code only (WD-11) and a check only its test files (SW-02); and nothing
 * goes more than `NEST_DEPTH_MAX` deep.
 */
export function nestRefusal(tree: readonly NodeTree[], id: string, parentId: string | null): string | null {
  const found = locate(tree, id);
  if (!found) return NEST_COPY.missing;
  if (!isSentWithNode(found.node)) return NEST_COPY.notATile;
  if (parentId === null) return null;
  const target = locate(tree, parentId);
  if (!target) return NEST_COPY.noParent;
  if (parentId === id || holds(found.node, parentId)) return NEST_COPY.cycle;
  const type = target.node.type;
  // CA-05 P10: a result that is a trained model holds one thing: the file it was trained on.
  if (type === RESULT_TYPE) {
    if (!(isTrainedModel(target.node) && found.node.type === FILE_TYPE)) return NEST_COPY.result;
    return target.depth + heightOf(found.node) > NEST_DEPTH_MAX ? NEST_COPY.depth : null;
  }
  if (type === FILE_TYPE) return NEST_COPY.file;
  if (!isStepNode(target.node)) return NEST_COPY.noParent;
  // RT-06: a subagent holds what a step holds, other subagents among them.
  if (type === AGENT_TYPE && !isSubagentNode(target.node) && found.node.type !== PROMPT_TYPE) return NEST_COPY.agent;
  if (type === TEAM_TYPE && found.node.type !== AGENT_TYPE) return NEST_COPY.team;
  // SW-02 (README Decision 3): a manual step and a check are never grouped. A check keeps the test files it is run on (CA-05 P7).
  // WD-11 (Decision 19): a manual step holds code the builder wrote or ran by hand, and nothing else.
  if (type === MANUAL_STEP_TYPE && found.node.type !== CODE_TYPE) return NEST_COPY.manual;
  if (type === CHECK_TYPE && found.node.type !== FILE_TYPE) return NEST_COPY.check;
  if (target.depth + heightOf(found.node) > NEST_DEPTH_MAX) return NEST_COPY.depth;
  return null;
}

/** Why a new file or code tile cannot be made inside `parentId`, or null when it can: a step that is not an agent or a team, not too deep. */
export function nestHomeRefusal(tree: readonly NodeTree[], parentId: string, type: string = FILE_TYPE): string | null {
  const target = locate(tree, parentId);
  // CA-05 P10: the file a trained model was trained on goes inside its result.
  if (target && isTrainedModel(target.node)) return null;
  if (!target || !isStepNode(target.node)) return NEST_COPY.noParent;
  if (target.node.type === AGENT_TYPE && !isSubagentNode(target.node)) return NEST_COPY.agent;
  if (target.node.type === TEAM_TYPE) return NEST_COPY.team;
  if (target.node.type === MANUAL_STEP_TYPE && type !== CODE_TYPE) return NEST_COPY.manual;
  if (target.node.type === CHECK_TYPE && type !== FILE_TYPE) return NEST_COPY.check;
  if (target.depth + 1 > NEST_DEPTH_MAX) return NEST_COPY.depth;
  return null;
}

/**
 * The moves that put tile `id` inside `parentId` at `index` among what it holds, or, with `parentId` null, make it its
 * own step at `index` among the top-level steps. Inside a step its tiles are numbered 1, 2, 3 by position again; at
 * the top level the steps hand their own positions out again in order (a new slot after everything else for a tile
 * coming out), so files, tools and results keep theirs. Only the rows that change are moved. Pure.
 */
export function nestMoves(tree: readonly NodeTree[], id: string, parentId: string | null, index: number): NodeMove[] {
  const found = locate(tree, id);
  if (!found) return [];
  const clampAt = (length: number) => Math.max(0, Math.min(Number.isFinite(index) ? Math.floor(index) : length, length));
  if (parentId !== null) {
    const target = locate(tree, parentId);
    if (!target) return [];
    // RT-06: in the order they are numbered, so `index` counts what the reader counts.
    const siblings = nestOrder(byPosition((target.node.children ?? []).filter((child) => child.id !== id)));
    siblings.splice(clampAt(siblings.length), 0, found.node);
    return siblings.flatMap((node, i) => (node.parent_id === parentId && node.position === i + 1 ? [] : [{ id: node.id, parent_id: parentId, position: i + 1 }]));
  }
  const next = Math.max(0, ...tree.filter((node) => node.parent_id === null && typeof node.position === "number").map((node) => node.position as number)) + 1;
  if (!isStepNode(found.node)) return found.node.parent_id === null ? [] : [{ id, parent_id: null, position: next }];
  const steps = topSteps(tree);
  const slots = steps.map((step) => step.position as number);
  if (found.node.parent_id !== null) slots.push(next);
  slots.sort((a, b) => a - b);
  const order = steps.filter((step) => step.id !== id);
  order.splice(clampAt(order.length), 0, found.node);
  return order.flatMap((node, i) => (node.parent_id === null && node.position === slots[i] ? [] : [{ id: node.id, parent_id: null, position: slots[i] }]));
}

/**
 * Put a tile inside another step, sent with it, or make it its own step (CA-04 P2): one `reorderNodes` write, refused
 * by `nestRefusal` (the cycle and depth guards among them) before anything is written. Resolves with the moves.
 */
export async function nestStep(buildId: string, tree: readonly NodeTree[], id: string, parentId: string | null, index: number): Promise<NodeMove[]> {
  const why = nestRefusal(tree, id, parentId);
  if (why) throw refuse("nestStep", why);
  const moves = nestMoves(tree, id, parentId, index);
  if (moves.length > 0) await reorderNodes(buildId, moves);
  return moves;
}

/** A file the AI read. `title` is the file name. CA-04 P2: with `parentId`, a file sent with that step, after what it holds. */
export async function addFile(
  buildId: string,
  tree: readonly NodeTree[],
  {
    title,
    url,
    summary,
    media_id,
    parentId,
    rows,
    tile,
    session,
    size,
    mime,
    preview,
    attached,
    contentHash,
    workflow,
    madeBy,
  }: {
    title: string;
    /** TR-10: the step that brought this file back: it is one of its pieces, with its bytes. */
    madeBy?: string | null;
    /** TR-07: the workflow read from the file, with what was taken out of it. The stored file is already without its secrets. */
    workflow?: ReadWorkflow | null;
    /** SW-04a: an imported file's content hash, kept on its `source_ref` so the same file sent again is linked to it. */
    contentHash?: string | null;
    /** The file is attached to a prompt's message (`payload.attached`): drawn inside that prompt while it is its only use. */
    attached?: boolean;
    url?: string;
    summary?: string;
    media_id?: string;
    parentId?: string | null;
    rows?: number | null;
    /** CA-12 P8: the file is also a tile in a session (`step: true`), with its type, size and a short preview. */
    tile?: boolean;
    session?: string | null;
    size?: number | null;
    mime?: string | null;
    preview?: readonly string[];
  },
): Promise<BuildNode> {
  if (!title.trim()) throw refuse("addFile", "A file needs its name.");
  // CA-05 P7: a test file kept with the cases it holds, when they were counted exactly.
  const counted = typeof rows === "number" && Number.isInteger(rows) && rows > 0 ? { rows } : null;
  const tileKeys: Record<string, Json> = {};
  if (tile && !parentId) {
    tileKeys.step = true;
    if (session) tileKeys.session = session;
    if (typeof size === "number" && Number.isFinite(size) && size >= 0) tileKeys.size = size;
    if (mime?.trim()) tileKeys.mime = mime.trim();
    const lines = (preview ?? []).slice(0, 4).map((line) => line.slice(0, 160));
    if (lines.length > 0) tileKeys.preview = lines;
  } else if (madeBy) {
    if (parentId) throw refuse("addFile", "A file a step made is its output, not a tile inside a step.");
    tileKeys.made_by = holderOf("addFile", tree, madeBy);
    Object.assign(tileKeys, lastPlaceIn(tree, madeBy));
    if (typeof size === "number" && Number.isFinite(size) && size >= 0) tileKeys.size = size;
    if (mime?.trim()) tileKeys.mime = mime.trim();
  } else if (attached && !parentId) {
    if (typeof size === "number" && Number.isFinite(size) && size >= 0) tileKeys.size = size;
    if (mime?.trim()) tileKeys.mime = mime.trim();
  }
  const node = {
    type: FILE_TYPE,
    title: null,
    payload: { ...(compact({ title: title.trim(), url, summary, media_id }) as Record<string, Json>), ...counted, ...tileKeys, ...(attached && !parentId ? { attached: true } : null), ...(workflow ? { workflow: workflow.workflow, filename: title.trim(), ...(workflow.secretsRemoved.length > 0 ? { completeness: { secrets_removed: workflow.secretsRemoved } } : null) } : null) } as unknown as Json,
    ...(contentHash ? { source_ref: { content_hash: contentHash } as Json } : null),
  };
  if (parentId) {
    const why = nestHomeRefusal(tree, parentId);
    if (why) throw refuse("addFile", why);
    return placeChildNode(buildId, tree as NodeTree[], parentId, node);
  }
  return placeTopNode(buildId, tree, node);
}

export const MADE_FILE_NAME_MAX = 120;

/**
 * A file a step makes, such as brand-guide.md. Only the name and the step that
 * makes it are stored (`made_by`); readers make the file by running the step,
 * so it has no `media_id` and no `url`.
 */
export async function addMadeFile(
  buildId: string,
  tree: readonly NodeTree[],
  { stepId, name, summary }: { stepId: string; name: string; summary?: string },
): Promise<BuildNode> {
  const isStep = flattenSteps(buildSteps(tree)).some((step) => step.id === stepId && !step.id.endsWith(":instructions"));
  if (!isStep) throw refuse("addMadeFile", "That is not a step of this build.");
  const title = name.trim();
  if (!title || title.length > MADE_FILE_NAME_MAX) throw refuse("addMadeFile", `A file name is 1 to ${MADE_FILE_NAME_MAX} characters.`);
  const taken = tree.some(
    (node) =>
      node.type === FILE_TYPE &&
      node.parent_id === null &&
      madeByOf(node) === stepId &&
      (stringOf(payloadOf(node).title) ?? "").trim().toLowerCase() === title.toLowerCase(),
  );
  if (taken) throw refuse("addMadeFile", "That step already makes a file with that name.");
  return placeTopNode(buildId, tree, { type: FILE_TYPE, title: null, payload: { ...(compact({ title, made_by: stepId, summary }) as Record<string, Json>), ...lastPlaceIn(tree, stepId) } });
}

/** The step a piece is put in by hand, checked. */
function holderOf(caller: string, tree: readonly NodeTree[], stepId: string): string {
  if (!flattenSteps(buildSteps(tree)).some((step) => step.id === stepId && !step.id.endsWith(":instructions"))) throw refuse(caller, "That is not a step of this build.");
  return stepId;
}

/** What a step came back with, apart: its outputs, and the subagents it started. */
function cameBackIn(tree: readonly NodeTree[], stepId: string): { made: NodeTree[]; subagents: NodeTree[] } {
  const makers = makersOf(tree);
  const nodes = flattenTree(tree);
  return { made: nodes.filter((node) => makers.get(node.id) === stepId), subagents: nodes.filter((node) => node.parent_id === stepId && isSubagentNode(node)) };
}

const lastOrder = (nodes: readonly NodeTree[]): number => Math.max(0, ...nodes.map((node) => orderOf(node) ?? 0));

/**
 * The place after the last piece of a step, when every piece it has says its own; else none, so the pieces keep the order they are stored in.
 * Subagents that all say theirs are counted: they are numbered among the outputs (`insideOrder`).
 */
function nextOrderIn(tree: readonly NodeTree[], stepId: string): number | undefined {
  const { made, subagents } = cameBackIn(tree, stepId);
  if (!made.every((node) => orderOf(node) !== null)) return undefined;
  return lastOrder(comesBackTogether(subagents, made) ? [...made, ...subagents] : made) + 1;
}

/** The keys that keep a subagent put in a step from undoing the order its others were recorded in: it goes last. None where they have no order to keep. */
function subagentPlaceIn(tree: readonly NodeTree[], stepId: string, id?: string): { order?: number } {
  const { made, subagents: all } = cameBackIn(tree, stepId);
  const subagents = all.filter((node) => node.id !== id);
  return comesBackTogether(subagents, made) ? { order: lastOrder([...made, ...subagents]) + 1 } : {};
}

/**
 * A subagent just moved into another step: its place among what its old step came back with means nothing there, so it goes last, or has
 * no place where the others have none. `tree` holds it in its new step. Null when there is nothing to write.
 */
export async function settleSubagent(tree: readonly NodeTree[], id: string): Promise<BuildNode | null> {
  const node = flattenTree(tree).find((one) => one.id === id);
  if (!node || !isSubagentNode(node)) return null;
  const { order, order_by: _orderBy, ...payload } = payloadOf(node);
  const place = subagentPlaceIn(tree, node.parent_id as string, id);
  return order === undefined && place.order === undefined ? null : upsertNode(withPayload(node, { ...payload, ...place }));
}

/** TR-10: the keys that put a new piece after a step's others when they say their places; none for a step's first piece, whose place is not in question. */
function lastPlaceIn(tree: readonly NodeTree[], stepId: string): { order?: number } {
  const order = nextOrderIn(tree, stepId);
  return order === undefined || order === 1 ? {} : { order };
}

/** TR-10 Part 2: a command the harness ran, typed in by the builder: the last thing its step did, until it is moved. */
export async function addCommand(buildId: string, tree: readonly NodeTree[], { stepId, ...input }: CommandInput & { stepId: string }): Promise<BuildNode> {
  await requireLiveType("addCommand", COMMAND_TYPE);
  const why = commandRefusal(input);
  if (why) throw refuse("addCommand", why);
  const holder = holderOf("addCommand", tree, stepId);
  const order = nextOrderIn(tree, holder);
  return placeTopNode(buildId, tree, { type: COMMAND_TYPE, title: null, payload: { ...typedCommandOf(input, "harness"), made_by: holder, ...(order === undefined ? null : { order, order_by: "builder" }) } as Json });
}

/** TR-10: a command that is there, changed: its words, its output, how it ended and how long it took. What its source recorded beside them stays. */
export async function setCommand(node: BuildNode, input: CommandInput): Promise<BuildNode> {
  if (node.type !== COMMAND_TYPE && node.type !== MANUAL_STEP_TYPE) throw refuse("setCommand", "Only a command is changed here.");
  const why = commandRefusal(input);
  if (why) throw refuse("setCommand", why);
  const was = payloadOf(node);
  const next = typedCommandOf(input, was.requested_by === "builder" || node.type === MANUAL_STEP_TYPE ? "builder" : "harness", was);
  return upsertNode(withPayload(node, withOriginal(node.type, was, next, node.source_ref, input.keepOriginal) as Payload));
}

/**
 * TR-10 Part 2b: the pieces a step brought back, in the order the builder gave them. Every one of them then says its place, so none is
 * left in the order it was stored in, and each says who set it. Only `order` and `order_by` change. Subagents numbered among the outputs
 * (`insideOrder`) are ordered with them. Subagents that stand before outputs with no order stay before them: the outputs' places follow theirs.
 */
export async function orderPieces(tree: readonly NodeTree[], stepId: string, ids: readonly string[]): Promise<BuildNode[]> {
  const { made, subagents } = cameBackIn(tree, stepId);
  const withSubagents = subagents.some((node) => ids.includes(node.id));
  const mine = new Map([...made, ...(withSubagents ? subagents : [])].map((node) => [node.id, node]));
  if (mine.size !== ids.length || new Set(ids).size !== ids.length || !ids.every((id) => mine.has(id))) throw refuse("orderPieces", "Those are not the pieces of that step.");
  const before = withSubagents ? 0 : lastOrder(subagents);
  const written: BuildNode[] = [];
  for (const [at, id] of ids.entries()) {
    const node = mine.get(id) as NodeTree;
    const payload = payloadOf(node);
    const order = before + at + 1;
    if (payload.order === order && payload.order_by === "builder") continue;
    written.push(await upsertNode(withPayload(node, { ...payload, order, order_by: "builder" })));
  }
  return written;
}

/** TR-06 Part 5: a text, or a plan, that a step came back with, put in by hand. */
export async function addText(buildId: string, tree: readonly NodeTree[], { stepId, ...input }: TextInput & { stepId: string }): Promise<BuildNode> {
  const why = textRefusal(input, CODE_MAX);
  if (why) throw refuse("addText", why);
  const holder = holderOf("addText", tree, stepId);
  const order = nextOrderIn(tree, holder);
  return placeTopNode(buildId, tree, { type: TEXT_TYPE, title: null, payload: { ...textPayloadOf(input), made_by: holder, ...(order === undefined ? null : { order }) } as Json });
}

/**
 * TR-09 Part 3: "Move into Step 4", for a piece whose producing step was not recorded: it becomes the last thing that step brought back.
 * The node keeps its id, so its links, comments and address stay. Nothing is made up for it: only the builder's answer is written.
 */
export async function placeInStep(node: BuildNode, tree: readonly NodeTree[], stepId: string): Promise<BuildNode> {
  if (!isMakerUnknown(node, makersOf(tree))) throw refuse("placeInStep", "That piece already has a step.");
  const holder = holderOf("placeInStep", tree, stepId);
  const order = nextOrderIn(tree, holder);
  const { unplaced: _unplaced, order: _order, order_by: _orderBy, ...payload } = payloadOf(node);
  return upsertNode(withPayload(node, { ...payload, made_by: holder, ...(order === undefined ? null : { order }) }));
}

/** TR-06 Part 4: the words, the items and the links of a text that is there. What its source recorded stays (`textPayloadOf`). */
export async function setText(node: BuildNode, input: TextInput): Promise<BuildNode> {
  if (node.type !== TEXT_TYPE) throw refuse("setText", "Only a text has words to change here.");
  const why = textRefusal(input, CODE_MAX);
  if (why) throw refuse("setText", why);
  // A plan's list is stored once, as its items, so the words an edit is compared with are the words without it.
  const was = { ...payloadOf(node), text: approachOf(textFactsOf(payloadOf(node))) };
  return upsertNode(withPayload(node, withOriginal(node.type, was, textPayloadOf(input, payloadOf(node)), node.source_ref, input.keepOriginal) as Payload));
}

/** Said of one version, or of where it stood, so a new one starts without it. */
const VERSION_OWN_KEYS = ["made_by", "order", "order_by", "step", "attached", "as_imported", "changed_after", "changed_note", "earlier_effect", "what_happened"] as const;

/**
 * LP-09: new text for a file or code that turns of a loop already used: a piece of its own, after the newest version (`after`), so the
 * turns keep the one they had. Nobody said which step it was changed in, so it stands as a piece whose step was not recorded, in the
 * same session, and the builder can move it into one. The version it was made from is not touched.
 */
export async function addVersion(buildId: string, tree: readonly NodeTree[], node: BuildNode, after: string, next: Record<string, unknown>): Promise<BuildNode> {
  if (node.type !== CODE_TYPE && node.type !== FILE_TYPE) throw refuse("addVersion", "Only a file or code has versions here.");
  const payload: Record<string, unknown> = { ...next, based_on: after, unplaced: true };
  for (const key of VERSION_OWN_KEYS) delete payload[key];
  const maker = makersOf(tree).get(node.id) ?? node.parent_id;
  const holder = treeNodes(tree).find((one) => one.id === maker);
  const session = payload.session ?? (holder ? payloadOf(holder).session : undefined);
  if (typeof session === "string") payload.session = session;
  return placeTopNode(buildId, tree, { type: node.type, title: node.title, payload: payload as Json });
}

/** TR-07 Part 5: a file's name, what it is, and, when it is a workflow, its platform and To use it rows (`filePayloadOf`). */
export async function setFile(node: BuildNode, input: FileInput): Promise<BuildNode> {
  if (node.type !== FILE_TYPE) throw refuse("setFile", "Only a file is changed here.");
  const why = fileRefusal(input);
  if (why) throw refuse("setFile", why);
  return upsertNode(withPayload(node, withOriginal(node.type, payloadOf(node), filePayloadOf(input, payloadOf(node)), node.source_ref, input.keepOriginal) as Payload));
}

/** An app or connector the AI used. */
export async function addTool(
  buildId: string,
  tree: readonly NodeTree[],
  { service, scopes, notes }: { service: string; scopes?: string; notes?: string },
): Promise<BuildNode> {
  if (!service.trim()) throw refuse("addTool", "A tool needs its name.");
  return placeTopNode(buildId, tree, { type: TOOL_TYPE, title: null, payload: compact({ service: service.trim(), scopes, notes }) });
}

/** CA-12 P7: the longest "What did it do?". */
export const TOOL_SCOPES_MAX = 200;

/**
 * CA-12 P7: a tool as a tile in a session: the app, how it was connected and what it did. `step: true` is what makes it a
 * tile; a tool an agent names (`toolRefsFor`) is added with `addTool` and never is one.
 */
export interface ToolTileInput {
  service: string;
  connection?: ToolConnection | null;
  scopes?: string;
  session?: string | null;
  permissions?: ToolPermission | null;
  plan?: string;
  setup?: readonly string[];
  alternatives?: readonly string[];
  /** SW-07: where an MCP server ran (`runs_at`), and whose account the tool used (`account`). */
  runsAt?: ToolRunsAt | null;
  account?: string | null;
  /** RT-03: a tool the registry doesn't list, stored in `service` in place of its name. Its name wins over `service`. */
  custom?: CustomEntry | null;
  /** RT-04: which MCP server it went through, and the models it ran (`toolServer.ts`). */
  server?: ToolServer | null;
  models?: readonly (string | CustomEntry)[];
  /** AG-06: the connection's four parts, when More detail said other than the choice fills. */
  parts?: ConnectionParts;
}

export async function addToolTile(buildId: string, tree: readonly NodeTree[], { service, connection, scopes, session, permissions, plan, setup, alternatives, runsAt, account, custom, server, models, parts }: ToolTileInput): Promise<BuildNode> {
  const entry = customEntryOf(custom);
  const name = entry ? entry.name : service.trim();
  if (!name) throw refuse("addToolTile", "A tool needs its application.");
  if (connection && !TOOL_CONNECTIONS.includes(connection)) throw refuse("addToolTile", "That is not a way to connect a tool.");
  const did = (scopes ?? "").trim();
  if (did.length > TOOL_SCOPES_MAX) throw refuse("addToolTile", `Actions performed: ${TOOL_SCOPES_MAX} characters max`);
  const payload: Payload = { service: entry ? (entry as unknown as Json) : name, step: true };
  if (connection) payload.connection = connection;
  if (connection === "mcp" && runsAt && TOOL_RUNS_AT.includes(runsAt)) payload.runs_at = runsAt;
  putParts(payload, parts ?? partsOfConnection(connection, runsAt, name));
  if (did) payload.scopes = did;
  if (session) payload.session = session;
  let extras: Record<string, Json | null>;
  try {
    extras = cleanExtras(TOOL_TYPE, { permissions: permissions ?? null, plan: plan ?? "", setup: setup ?? [], alternatives: alternatives ?? [], ...(account ? { account } : null), ...(server && connection === "mcp" ? { server } : null), ...(models?.length ? { models } : null) });
  } catch (cause) {
    throw refuse("addToolTile", cause instanceof Error ? cause.message : "That value is not allowed.");
  }
  for (const [key, value] of Object.entries(extras)) if (value !== null) payload[key] = value;
  return placeTopNode(buildId, tree, { type: TOOL_TYPE, title: null, payload: payload as Json });
}

// --- CA-15 P9: a system prompt, a dataset and a GitHub repository as tiles ------

const sourceTypeMissing = (what: string): string => `${what} are not available yet: their node type is not switched on in the database.`;

/** The payload keys a source tile writes, cleaned by that type's own cleaners; a null value is a key not written. */
function sourcePayload(operation: string, type: string, patch: Record<string, unknown>, session?: string | null): Payload {
  let cleaned: Record<string, Json | null>;
  try {
    cleaned = cleanExtras(type, patch);
  } catch (cause) {
    throw refuse(operation, cause instanceof Error ? cause.message : "That value is not allowed.");
  }
  const payload: Payload = { step: true };
  for (const [key, value] of Object.entries(cleaned)) if (value !== null) payload[key] = value;
  if (session) payload.session = session;
  return payload;
}

export interface SystemPromptInput {
  /** Its name: the tile's title. */
  name: string;
  text: string;
  scope: SystemPromptScope;
  /** RT-03: a custom model is kept whole. */
  model?: string | CustomEntry;
  version?: string;
  variables?: readonly PromptVariable[];
  session?: string | null;
}

/** Instructions that apply across prompts: a tile with a name, its text and where it applies (`scope`: `all`, `session:<key>` or `prompts:<id,id>`). */
export async function addSystemPromptTile(buildId: string, tree: readonly NodeTree[], input: SystemPromptInput): Promise<BuildNode> {
  await requireLiveType("addSystemPromptTile", SYSTEM_PROMPT_TYPE, sourceTypeMissing("System prompts"));
  const name = input.name.trim();
  if (!name) throw refuse("addSystemPromptTile", "A system prompt needs its name.");
  if (name.length > TITLE_MAX) throw refuse("addSystemPromptTile", `Name: ${TITLE_MAX} characters max`);
  if (input.scope.kind === "prompts") {
    const known = new Set(flattenSteps(buildSteps(tree)).filter((step) => step.kind === "prompt").map((step) => step.id));
    if (input.scope.ids.length === 0 || input.scope.ids.some((id) => !known.has(id))) throw refuse("addSystemPromptTile", "Choose prompts that are in this build.");
  }
  const payload = sourcePayload("addSystemPromptTile", SYSTEM_PROMPT_TYPE, { text: input.text, scope: scopeValue(input.scope), model: input.model, version: input.version, variables: input.variables ?? [] }, input.session);
  return placeTopNode(buildId, tree, { type: SYSTEM_PROMPT_TYPE, title: name, payload: payload as Json });
}

export interface DatasetInput {
  name: string;
  /** Optional since WD-06: the answer to "What is this data, and what did you use it for here?". */
  description?: string;
  /** WD-06: where the data came from. A dataset needs its name and this. */
  sourceKind?: DatasetSourceKind | null;
  sourceStep?: string;
  fileName?: string;
  fileSize?: number | string | null;
  readFromFile?: readonly DatasetReadKey[];
  columnTypes?: readonly string[] | string;
  version?: string;
  preparation?: string;
  access?: DatasetAccess | null;
  accessNote?: string;
  terms?: string;
  gaps?: string;
  states?: Partial<Record<DatasetFactKey, DatasetState>>;
  samplePublic?: boolean;
  use?: DatasetUse | null;
  format?: string;
  recordCount?: number | string | null;
  columns?: readonly string[] | string;
  source?: string;
  sample?: readonly string[] | string;
  licence?: string;
  /** Only kept when `use` is retrieval. */
  chunkStrategy?: string;
  chunkSize?: number | string | null;
  chunkOverlap?: number | string | null;
  embeddingModel?: string;
  session?: string | null;
}

/** Data used for training, evaluation or retrieval: a tile with a name, a description and what is known of it. The chunking keys are kept only for retrieval. */
export async function addDatasetTile(buildId: string, tree: readonly NodeTree[], input: DatasetInput): Promise<BuildNode> {
  await requireLiveType("addDatasetTile", DATASET_TYPE, sourceTypeMissing("Datasets"));
  const name = input.name.trim();
  if (!name) throw refuse("addDatasetTile", "A dataset needs its name.");
  if (name.length > TITLE_MAX) throw refuse("addDatasetTile", `Name: ${TITLE_MAX} characters max`);
  if (!input.sourceKind) throw refuse("addDatasetTile", "A dataset needs its source.");
  const retrieval = input.use === "retrieval";
  const payload = sourcePayload(
    "addDatasetTile",
    DATASET_TYPE,
    {
      description: input.description,
      source_kind: input.sourceKind,
      source_step: input.sourceStep,
      file_name: input.fileName,
      file_size: input.fileSize ?? null,
      read_from_file: input.readFromFile?.length ? [...input.readFromFile] : null,
      column_types: input.columnTypes ?? [],
      version: input.version,
      preparation: input.preparation,
      access: input.access ?? null,
      access_note: input.accessNote,
      terms: input.terms,
      gaps: input.gaps,
      states: input.states && Object.keys(input.states).length > 0 ? input.states : null,
      // Decision 10: a new dataset publishes no sample rows until its builder turns them on.
      sample_public: input.samplePublic ?? false,
      use: input.use ?? null,
      format: input.format,
      record_count: input.recordCount ?? null,
      columns: input.columns ?? [],
      source: input.source,
      sample: input.sample ?? [],
      licence: input.licence,
      ...(retrieval ? { chunk_strategy: input.chunkStrategy, chunk_size: input.chunkSize ?? null, chunk_overlap: input.chunkOverlap ?? null, embedding_model: input.embeddingModel } : null),
    },
    input.session,
  );
  return placeTopNode(buildId, tree, { type: DATASET_TYPE, title: name, payload: payload as Json });
}

export interface RepoInput {
  url: string;
  ownership: RepoOwnership;
  description?: string;
  /** What GitHub said when the URL was entered; absent when it could not be reached. */
  fetched?: RepoFetched | null;
  /** Third-party only. */
  author?: string;
  usage?: readonly RepoUsage[];
  modifications?: string;
  /** Your own repository only (created here, or yours already). */
  visibility?: RepoVisibility | null;
  generatedWith?: string | null;
  deployedUrl?: string;
  pin?: { kind: RepoPinKind; value: string } | null;
  path?: string;
  keyFiles?: readonly string[] | string;
  run?: readonly string[] | string;
  session?: string | null;
}

/**
 * A GitHub repository used in the build, owned by the maker or by a third party. The URL alone makes a valid tile; what GitHub
 * said (`stars`, `default_branch`, `language`, `licence_spdx`, `pushed_at`, `fetched_at`) is kept when it was retrieved. The
 * author, usage and modifications belong to a third party's repository; visibility, "generated with" and the deployed URL to
 * the maker's own. A run instruction that looks as if it holds a key's value is refused.
 */
export async function addRepoTile(buildId: string, tree: readonly NodeTree[], input: RepoInput): Promise<BuildNode> {
  await requireLiveType("addRepoTile", REPO_TYPE, sourceTypeMissing("GitHub repositories"));
  const parsed = parseRepoUrl(input.url);
  if (!parsed) throw refuse("addRepoTile", "A repository URL looks like github.com/owner/name.");
  const third = input.ownership === "third_party";
  const fetched = input.fetched;
  const payload = sourcePayload(
    "addRepoTile",
    REPO_TYPE,
    {
      url: parsed.url,
      ownership: input.ownership,
      description: input.description,
      ...(fetched ? { stars: fetched.stars, default_branch: fetched.defaultBranch, language: fetched.language, licence_spdx: fetched.licenceSpdx, licence_name: fetched.licenceName, pushed_at: fetched.pushedAt, fetched_at: fetched.fetchedAt } : null),
      ...(third ? { author: input.author?.trim() || parsed.owner, usage: input.usage ?? [], modifications: input.modifications } : { visibility: input.visibility ?? null, generated_with: input.generatedWith, deployed_url: input.deployedUrl }),
      pin: input.pin ?? null,
      path: input.path,
      key_files: input.keyFiles ?? [],
      run: input.run ?? [],
    },
    input.session,
  );
  return placeTopNode(buildId, tree, { type: REPO_TYPE, title: null, payload: payload as Json });
}

/** The finished thing. */
export async function addResult(
  buildId: string,
  tree: readonly NodeTree[],
  { summary, media_id, url }: { summary: string; media_id?: string; url?: string },
): Promise<BuildNode> {
  if (!summary.trim()) throw refuse("addResult", "A result needs a line saying what it is.");
  return placeTopNode(buildId, tree, { type: RESULT_TYPE, title: null, payload: compact({ summary: summary.trim(), media_id, url }) });
}

/* ── what a result holds (CA-12 P9) ── */

/** The most pictures a result holds, and the most its tile shows. */
export const RESULT_MEDIA_MAX = 12;
export const RESULT_THUMBS = 4;

/** A result's link, split for its card: the site's name, the path under it, and the host a favicon service is asked for. */
export interface ResultLink {
  url: string;
  site: string;
  path: string;
  host: string;
}

/** What a result holds, read from its payload; at most one of `link`, `mediaIds`, `file` and `model` is set. Nothing set reads "Nothing added yet". */
export interface ResultFacts {
  link: ResultLink | null;
  /** Pictures or video, in order. */
  mediaIds: string[];
  file: { name: string; kind: FileKind; size: number | null; mediaId: string } | null;
  model: { baseModel: string; method: string } | null;
  /** CA-15 P3: what a result of one of the newer kinds holds. Absent for the four above and for a `kind` this build does not know. */
  detail?: ResultDetail | null;
  /** CA-15 P3: the one line under it, for every kind. */
  caption?: string | null;
}

/** CA-15 P3: the output types added to a result, as stored in `payload.kind`. The older four read from what the payload holds. */
export const RESULT_KINDS = ["text", "audio", "deployed", "table", "message", "external_change", "metric", "offline"] as const;
export type ResultKindKey = (typeof RESULT_KINDS)[number];

export const MESSAGE_CHANNELS = ["email", "slack", "text", "other"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];
export const MESSAGE_CHANNEL_LABEL: Record<MessageChannel, string> = { email: "Email", slack: "Slack", text: "Text message", other: "Other" };

export const RESULT_TEXT_MAX = 4000;
export const RESULT_LINE_MAX = 280;
export const RESULT_CAPTION_MAX = 140;
export const RESULT_CSV_MAX = 20_000;
export const METRIC_VALUE_MAX = 24;
export const METRIC_LABEL_MAX = 80;
export const METRIC_UNIT_MAX = 16;

export type ResultDetail =
  | { kind: "text"; text: string }
  | { kind: "audio"; name: string; mediaId: string | null; seconds: number | null }
  | { kind: "deployed"; link: ResultLink }
  | { kind: "table"; name: string | null; columns: number | null }
  | { kind: "message"; channel: MessageChannel; text: string }
  | { kind: "external_change"; application: string; change: string }
  | { kind: "metric"; value: string; label: string; unit: string; before: string }
  | { kind: "offline"; description: string; mediaId: string | null };

/** A link split for its card, or null when it is not an address. */
export function resultLinkOf(url: string | null | undefined): ResultLink | null {
  const raw = (url ?? "").trim();
  if (!raw) return null;
  try {
    const parsed = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (!/^https?:$/.test(parsed.protocol)) return null;
    const host = parsed.hostname.replace(/^www\./i, "");
    const path = `${parsed.pathname === "/" ? "" : parsed.pathname}${parsed.search}`;
    return { url: parsed.toString(), site: host, path, host };
  } catch {
    return null;
  }
}

/** The payload's own words for a result's detail, read defensively; null for the four older kinds and for a kind this build does not know. */
function resultDetailOf(payload: Payload): ResultDetail | null {
  const text = (key: string) => stringOf(payload[key])?.trim() ?? "";
  switch (payload.kind) {
    case "text":
      return text("text") ? { kind: "text", text: text("text") } : null;
    case "audio":
      return { kind: "audio", name: text("file_name") || text("summary") || "Audio", mediaId: stringOf(payload.media_id), seconds: numberOf(payload.duration) };
    case "deployed": {
      const link = resultLinkOf(stringOf(payload.url));
      return link ? { kind: "deployed", link } : null;
    }
    case "table":
      return { kind: "table", name: text("file_name") || null, columns: typeof payload.columns === "number" && Number.isInteger(payload.columns) && payload.columns > 0 ? payload.columns : null };
    case "message": {
      const channel = MESSAGE_CHANNELS.includes(payload.channel as MessageChannel) ? (payload.channel as MessageChannel) : "other";
      return text("message") ? { kind: "message", channel, text: text("message") } : null;
    }
    case "external_change":
      return text("application") || text("change") ? { kind: "external_change", application: text("application"), change: text("change") } : null;
    case "metric":
      return text("value") ? { kind: "metric", value: text("value"), label: text("label"), unit: text("unit"), before: text("before") } : null;
    case "offline":
      return text("description") ? { kind: "offline", description: text("description"), mediaId: stringOf(payload.media_id) } : null;
    default:
      return null;
  }
}

/** What a result holds. A model is read from `kind`; a file from `file_name`; pictures from `media_ids` (or the one `media_id` older results keep). The newer kinds are read into `detail`. */
export function resultFactsOf(node: Pick<BuildNode, "payload">): ResultFacts {
  const payload = payloadOf(node);
  const ids = Array.isArray(payload.media_ids) ? payload.media_ids.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
  const one = stringOf(payload.media_id)?.trim() || null;
  const fileName = stringOf(payload.file_name)?.trim() || null;
  const model = payload.kind === TRAINED_MODEL;
  const mediaIds = ids.length > 0 ? ids.slice(0, RESULT_MEDIA_MAX) : one && !fileName ? [one] : [];
  const detail = model ? null : resultDetailOf(payload);
  const caption = stringOf(payload.caption)?.trim().slice(0, RESULT_CAPTION_MAX) || null;
  return {
    link: model ? null : resultLinkOf(stringOf(payload.url)),
    mediaIds: model || fileName ? [] : mediaIds,
    file: !model && fileName && one ? { name: fileName, kind: fileKindOf(fileName, stringOf(payload.file_mime)), size: numberOf(payload.file_size), mediaId: one } : null,
    model: model ? { baseModel: stringOf(payload.base_model)?.trim() ?? "", method: stringOf(payload.method)?.trim() ?? "" } : null,
    ...(detail ? { detail } : null),
    ...(caption ? { caption } : null),
  };
}

/** Whether a result holds something to show. */
export const resultHolds = (facts: ResultFacts): boolean => Boolean(facts.link || facts.mediaIds.length > 0 || facts.file || facts.model || facts.detail);

/** CA-15 P3: the output type's name, as the Add dialog and the tile's type line say it. */
export const RESULT_TYPE_LABEL: Record<"link" | "pictures" | "file" | "model" | ResultKindKey, string> = {
  link: "Link",
  pictures: "Image or video",
  file: "File",
  model: "Model",
  text: "Text",
  audio: "Audio",
  deployed: "Deployed app",
  table: "Data table",
  message: "Sent message",
  external_change: "Change in an external app",
  metric: "Metric",
  offline: "Offline outcome",
};

/** The output type a result is, for its tile's type line; null when it holds nothing yet. */
export function resultTypeLabel(facts: ResultFacts): string | null {
  if (facts.detail) return RESULT_TYPE_LABEL[facts.detail.kind];
  if (facts.model) return RESULT_TYPE_LABEL.model;
  if (facts.link) return RESULT_TYPE_LABEL.link;
  if (facts.file) return RESULT_TYPE_LABEL.file;
  if (facts.mediaIds.length > 0) return RESULT_TYPE_LABEL.pictures;
  return null;
}

/** What a result's one link says it opens (LC-01): a site, a link, a file or a table; "Open" for the rest. */
export function resultOpenWord(facts: ResultFacts): string {
  const kind = facts.detail?.kind;
  if (kind === "deployed") return "Open site";
  if (kind === "table") return "Open table";
  if (!facts.detail && !facts.model && !facts.link && facts.file) return "Open file";
  if (facts.link && !facts.detail) return "Open link";
  return "Open";
}

/** Words as the eye compares them: no scheme, no "www.", no slash at the end, case and runs of white space ignored. */
const addressWords = (value: string): string =>
  value.trim().replace(/\s+/g, " ").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");

/**
 * LC-06 (R1): whether a result's title is the result itself: its address (host, or host and path), its file's name, its table's or
 * its audio's name. Then the title says it once, and the body under it leaves that name out. A title the maker wrote in other words
 * names something else, and the body keeps the address or name (R2).
 */
export function resultTitleSaysIt(title: string | null | undefined, facts: ResultFacts): boolean {
  const said = addressWords(title ?? "");
  if (!said) return false;
  const link = facts.link ?? (facts.detail?.kind === "deployed" ? facts.detail.link : null);
  if (link && [link.host, `${link.host}${link.path}`, link.url].some((each) => addressWords(each) === said)) return true;
  const name = facts.detail?.kind === "table" || facts.detail?.kind === "audio" ? facts.detail.name : !facts.detail && facts.file ? facts.file.name : null;
  return Boolean(name && addressWords(name) === said);
}

/** One line for what a result holds, for the rows that name it: never "text". */
export function resultHoldsWord(facts: ResultFacts): string {
  if (facts.detail) {
    const words: Record<ResultKindKey, string> = { text: "some text", audio: "an audio file", deployed: "a deployed app", table: "a data table", message: "a sent message", external_change: "a change in another app", metric: "a metric", offline: "an offline outcome" };
    return words[facts.detail.kind];
  }
  if (facts.model) return "a trained model";
  if (facts.link) return "a link";
  if (facts.file) return "a file";
  if (facts.mediaIds.length > 1) return `${facts.mediaIds.length} pictures`;
  if (facts.mediaIds.length === 1) return "a picture";
  return "Nothing added yet";
}

export type ResultInput = (
  | { kind: "link"; url: string }
  | { kind: "media"; mediaIds: readonly string[]; names: readonly string[] }
  | { kind: "file"; mediaId: string; name: string; size: number | null; mime: string | null }
  | { kind: "model"; baseModel: string; method: string }
  | { kind: "text"; text: string }
  | { kind: "audio"; mediaId: string; name: string; size: number | null; mime: string | null; seconds?: number | null }
  | { kind: "deployed"; url: string }
  | { kind: "table"; mediaId?: string | null; name?: string | null; size?: number | null; mime?: string | null; csv?: string; columns?: number | null }
  | { kind: "message"; channel: MessageChannel; message: string }
  | { kind: "external_change"; application: string; change: string }
  | { kind: "metric"; value: string; label: string; unit?: string; before?: string }
  | { kind: "offline"; description: string; photoId?: string | null }
) & { /** CA-15 P3: one line under the result; optional for every kind. */ caption?: string };

/** What a new result is called until its maker names it: the site, the file's name, "Trained model". */
export function resultSummaryOf(input: ResultInput): string {
  if (input.kind === "link") return resultLinkOf(input.url)?.site ?? input.url.trim();
  if (input.kind === "media") return input.names.length > 1 ? `${input.names[0]} and ${input.names.length - 1} more` : (input.names[0] ?? "Picture");
  if (input.kind === "file") return input.name;
  if (input.kind === "text") return firstLineOf(input.text) || "Text";
  if (input.kind === "audio") return input.name;
  if (input.kind === "deployed") return resultLinkOf(input.url)?.site ?? input.url.trim();
  if (input.kind === "table") return input.name?.trim() || "Data table";
  if (input.kind === "message") return `${MESSAGE_CHANNEL_LABEL[input.channel]}: ${firstLineOf(input.message, 60)}`;
  if (input.kind === "external_change") return `${input.application.trim()}: ${firstLineOf(input.change, 60)}`;
  if (input.kind === "metric") return input.label.trim() || "Metric";
  if (input.kind === "offline") return firstLineOf(input.description) || "Offline outcome";
  return "Trained model";
}

/** Why a result cannot be added, or null. */
export function resultRefusal(input: ResultInput): string | null {
  if ((input.caption ?? "").trim().length > RESULT_CAPTION_MAX) return `Caption: ${RESULT_CAPTION_MAX} characters max`;
  if (input.kind === "link") return resultLinkOf(input.url) ? null : "Add a URL, like example.com/page.";
  if (input.kind === "media") return input.mediaIds.length === 0 ? "Add an image or a video." : input.mediaIds.length > RESULT_MEDIA_MAX ? `Images and videos: ${RESULT_MEDIA_MAX} max` : null;
  if (input.kind === "file") return input.name.trim() && input.mediaId ? null : "Add a file.";
  if (input.kind === "text") return !input.text.trim() ? "Add the text." : input.text.length > RESULT_TEXT_MAX ? `Text: ${RESULT_TEXT_MAX} characters max` : null;
  if (input.kind === "audio") return input.name.trim() && input.mediaId ? null : "Add an audio file.";
  if (input.kind === "deployed") return resultLinkOf(input.url) ? null : "Add the URL of the deployed app or website.";
  if (input.kind === "table") {
    if ((input.csv ?? "").length > RESULT_CSV_MAX) return `Pasted CSV: ${RESULT_CSV_MAX.toLocaleString("en-GB")} characters max`;
    return (input.mediaId && input.name?.trim()) || (input.csv ?? "").trim() ? null : "Add a CSV file or paste the CSV.";
  }
  if (input.kind === "message") return !MESSAGE_CHANNELS.includes(input.channel) ? "Choose the channel." : !input.message.trim() ? "Add the message." : input.message.length > RESULT_TEXT_MAX ? `Message: ${RESULT_TEXT_MAX} characters max` : null;
  if (input.kind === "external_change") return !input.application.trim() ? "Say which application." : !input.change.trim() ? "Say what changed." : input.change.length > RESULT_LINE_MAX ? `What changed: ${RESULT_LINE_MAX} characters max` : null;
  if (input.kind === "metric") {
    if (!input.value.trim()) return "Add the value.";
    if (!input.label.trim()) return "Add the label.";
    if (input.value.trim().length > METRIC_VALUE_MAX || (input.before ?? "").trim().length > METRIC_VALUE_MAX) return `Value: ${METRIC_VALUE_MAX} characters max`;
    if (input.label.trim().length > METRIC_LABEL_MAX) return `Label: ${METRIC_LABEL_MAX} characters max`;
    return (input.unit ?? "").trim().length > METRIC_UNIT_MAX ? `Unit: ${METRIC_UNIT_MAX} characters max` : null;
  }
  if (input.kind === "offline") return !input.description.trim() ? "Add a description." : input.description.length > RESULT_TEXT_MAX ? `Description: ${RESULT_TEXT_MAX} characters max` : null;
  if (input.baseModel.trim().length > BASE_MODEL_MAX) return `Base model: ${BASE_MODEL_MAX} characters max`;
  if (input.method.trim().length > TRAINED_METHOD_MAX) return `Training method: ${TRAINED_METHOD_MAX} characters max`;
  return input.baseModel.trim() || input.method.trim() ? null : "Say what it is based on, or how it was trained.";
}

/** CA-12 P9, CA-15 P3: add a result that holds the thing itself: a link, pictures or video, a file, a model, or one of the newer kinds. */
export async function addResultTile(buildId: string, tree: readonly NodeTree[], input: ResultInput): Promise<BuildNode> {
  const why = resultRefusal(input);
  if (why) throw refuse("addResultTile", why);
  const out: Record<string, Json> = { summary: resultSummaryOf(input) };
  const put = (key: string, value: string | null | undefined) => {
    if (value && value.trim()) out[key] = value.trim();
  };
  if (input.kind === "link") out.url = resultLinkOf(input.url)?.url ?? input.url.trim();
  else if (input.kind === "media") {
    out.media_id = input.mediaIds[0];
    out.media_ids = [...input.mediaIds];
  } else if (input.kind === "file") {
    out.media_id = input.mediaId;
    out.file_name = input.name.trim();
    if (input.size !== null) out.file_size = input.size;
    if (input.mime) out.file_mime = input.mime;
  } else if (input.kind === "text") {
    out.kind = "text";
    out.text = input.text.trim();
  } else if (input.kind === "audio") {
    out.kind = "audio";
    out.media_id = input.mediaId;
    out.file_name = input.name.trim();
    if (input.size !== null) out.file_size = input.size;
    if (input.mime) out.file_mime = input.mime;
    if (typeof input.seconds === "number" && Number.isFinite(input.seconds) && input.seconds > 0) out.duration = Math.round(input.seconds);
  } else if (input.kind === "deployed") {
    out.kind = "deployed";
    out.url = resultLinkOf(input.url)?.url ?? input.url.trim();
  } else if (input.kind === "table") {
    out.kind = "table";
    if (input.mediaId && input.name?.trim()) {
      out.media_id = input.mediaId;
      out.file_name = input.name.trim();
      if (typeof input.size === "number") out.file_size = input.size;
      if (input.mime) out.file_mime = input.mime;
    } else put("csv", input.csv);
    if (typeof input.columns === "number" && Number.isInteger(input.columns) && input.columns > 0) out.columns = input.columns;
  } else if (input.kind === "message") {
    out.kind = "message";
    out.channel = input.channel;
    out.message = input.message.trim();
  } else if (input.kind === "external_change") {
    out.kind = "external_change";
    out.application = input.application.trim();
    out.change = input.change.trim();
  } else if (input.kind === "metric") {
    out.kind = "metric";
    out.value = input.value.trim();
    out.label = input.label.trim();
    put("unit", input.unit);
    put("before", input.before);
  } else if (input.kind === "offline") {
    out.kind = "offline";
    out.description = input.description.trim();
    if (input.photoId) out.media_id = input.photoId;
  } else {
    out.kind = TRAINED_MODEL;
    if (input.baseModel.trim()) out.base_model = input.baseModel.trim();
    if (input.method.trim()) out.method = input.method.trim();
  }
  put("caption", input.caption);
  return placeTopNode(buildId, tree, { type: RESULT_TYPE, title: null, payload: out as Json });
}

/** The payload without the fields left blank. */
function compact(fields: Record<string, string | undefined>): Json {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) if (typeof value === "string" && value.trim()) out[key] = value.trim();
  return out;
}

// --- how a tool was connected (CA-04 P5) ------------------------------------

/** CA-15 P4: nine ways a tool was connected. `app`, `mcp` and `code` keep their stored keys; `app` now reads "Native integration" and `code` "Custom code". */
export type ToolConnection = "app" | "mcp" | "code" | "extension" | "api_key" | "automation" | "plugin" | "cli" | "manual";
export type ToolRunsAt = "web" | "local";
export const TOOL_CONNECTIONS: readonly ToolConnection[] = ["mcp", "app", "code", "extension", "api_key", "automation", "plugin", "cli", "manual"];
export const TOOL_RUNS_AT: readonly ToolRunsAt[] = ["web", "local"];

/** How a tool was connected, and where an MCP server ran, as saved; null for what was never said. */
export function toolConnectionOf(node: Pick<BuildNode, "payload">): { connection: ToolConnection | null; runsAt: ToolRunsAt | null } {
  const payload = payloadOf(node);
  // AG-06: worked out from the four parts when only they were stored.
  const connection = TOOL_CONNECTIONS.includes(payload.connection as ToolConnection) ? (payload.connection as ToolConnection) : connectionOfParts(storedPartsOf(payload));
  const runsAt = connection === "mcp" ? (TOOL_RUNS_AT.includes(payload.runs_at as ToolRunsAt) ? (payload.runs_at as ToolRunsAt) : runsAtOfParts(storedPartsOf(payload))) : null;
  return { connection, runsAt };
}

/** AG-06: the four parts on an integration's payload, in place of any there. */
function putParts(payload: Payload, parts: ConnectionParts): void {
  const kept = storedPartsOf(parts as Record<string, unknown>);
  for (const key of PART_KEYS) {
    const value = kept[key];
    if (value) payload[key] = (typeof value === "string" ? value : redactEntry(value).entry) as unknown as Json;
    else delete payload[key];
  }
}

/** The tools an MCP server's tool was seen calling, with how many times (`payload.tools_used`), most used first. Never typed. */
export function toolsUsedOf(node: Pick<BuildNode, "payload">): { name: string; count: number }[] {
  const raw = payloadOf(node).tools_used;
  if (!isRecord(raw)) return [];
  return Object.entries(raw)
    .filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] > 0)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Say how a tool was connected: built into the app, an MCP server, or the maker's own code (`payload.connection`), and
 * for an MCP server whether it ran at a web address or on the maker's computer (`payload.runs_at`). Null takes the
 * answer off; `runs_at` goes when the tool is not an MCP server. AG-06: the connection's four parts are stored beside it, as
 * `parts` says them, else as the choice fills them.
 */
export async function setToolConnection(node: BuildNode, connection: ToolConnection | null, runsAt: ToolRunsAt | null = null, parts?: ConnectionParts): Promise<BuildNode> {
  if (node.type !== TOOL_TYPE) throw refuse("setToolConnection", "Only a tool is connected.");
  if (connection !== null && !TOOL_CONNECTIONS.includes(connection)) throw refuse("setToolConnection", "That is not a way to connect a tool.");
  if (runsAt !== null && !TOOL_RUNS_AT.includes(runsAt)) throw refuse("setToolConnection", "That is not where a server is hosted.");
  const payload = { ...payloadOf(node) };
  if (connection) payload.connection = connection;
  else delete payload.connection;
  if (connection === "mcp" && runsAt) payload.runs_at = runsAt;
  else delete payload.runs_at;
  // RT-04: only an MCP connection goes through a server.
  if (connection !== "mcp") delete payload.server;
  putParts(payload, parts ?? partsOfConnection(connection, runsAt, stringOf(payload.service)));
  return upsertNode(withPayload(node, payload));
}

// --- fields of a file, a tool and a result (UI-P66) ---------------------------

const FIELDS: Record<string, { keys: readonly string[]; required: string }> = {
  [FILE_TYPE]: { keys: ["title", "summary", "url"], required: "title" },
  [TOOL_TYPE]: { keys: ["service", "scopes", "notes"], required: "service" },
  // CA-05 P10: a result can be a trained model: `kind`, the model it is based on, and how it was trained.
  [RESULT_TYPE]: { keys: ["summary", "url", "media_id", "kind", "base_model", "method"], required: "summary" },
};

/** CA-05 P10: the one kind a result states outright; a link, a picture and a file are read from what the result holds. */
export const TRAINED_MODEL = "trained-model";
export const BASE_MODEL_MAX = 80;
export const TRAINED_METHOD_MAX = 200;

/** The longest each result key may be, for the keys that are not free text. */
const RESULT_LIMITS: Record<string, number> = { base_model: BASE_MODEL_MAX, method: TRAINED_METHOD_MAX };

export interface TrainedModel {
  /** The model it is based on, as saved; empty while not chosen. */
  baseModel: string;
  /** How it was trained: one line. */
  method: string;
  /** The file sent with it: the ratings or the examples. */
  trainedOn: { id: string; name: string; rows: number | null } | null;
}

/** Whether a result is a trained model. */
export const isTrainedModel = (node: Pick<BuildNode, "type" | "payload">): boolean => node.type === RESULT_TYPE && payloadOf(node).kind === TRAINED_MODEL;

/** A trained-model result's facts, read from the node and the file sent with it; null for any other node. */
export function trainedModelOf(node: Pick<NodeTree, "type" | "payload"> & { children?: readonly NodeTree[] }): TrainedModel | null {
  if (!isTrainedModel(node)) return null;
  const payload = payloadOf(node);
  const file = (node.children ?? []).find((child) => child.type === FILE_TYPE);
  const filePayload = file ? payloadOf(file) : {};
  return {
    baseModel: stringOf(payload.base_model)?.trim() ?? "",
    method: stringOf(payload.method)?.trim() ?? "",
    trainedOn: file
      ? {
          id: file.id,
          name: stringOf(filePayload.title)?.trim() ?? "Untitled file",
          rows: typeof filePayload.rows === "number" && Number.isInteger(filePayload.rows) && filePayload.rows > 0 ? filePayload.rows : null,
        }
      : null,
  };
}

/**
 * "A trained model, based on Muse Spark Open, trained on 1,200 rows of ratings.csv": the parts that exist. The file's
 * rows are said only when they were counted exactly; the model is said as `modelName` gives it.
 */
export function trainedModelLine(trained: TrainedModel, modelName: (raw: string) => string = (raw) => raw): string {
  const parts = ["A trained model"];
  if (trained.baseModel) parts.push(`based on ${modelName(trained.baseModel)}`);
  if (trained.trainedOn) parts.push(`trained on ${trained.trainedOn.rows ? `${trained.trainedOn.rows.toLocaleString("en-GB")} rows of ` : ""}${trained.trainedOn.name}`);
  return parts.join(", ");
}

/**
 * Change the text fields of a file, a tool or a result (DATA §2). A blank value
 * takes the field off; the one field the type requires cannot go blank.
 */
export async function setNodeFields(node: BuildNode, fields: Record<string, string | null>): Promise<BuildNode> {
  const allowed = FIELDS[node.type];
  if (!allowed) throw refuse("setNodeFields", "That has no fields to change.");
  const payload = { ...payloadOf(node) };
  for (const [key, value] of Object.entries(fields)) {
    if (!allowed.keys.includes(key)) throw refuse("setNodeFields", "That is not a field of this piece.");
    const trimmed = value?.trim() ?? "";
    if (!trimmed) {
      if (key === allowed.required) throw refuse("setNodeFields", "That field cannot be empty.");
      delete payload[key];
    } else {
      if (node.type === RESULT_TYPE && key === "kind" && trimmed !== TRAINED_MODEL) throw refuse("setNodeFields", "That is not a kind of result.");
      const limit = node.type === RESULT_TYPE ? RESULT_LIMITS[key] : undefined;
      if (limit && trimmed.length > limit) throw refuse("setNodeFields", `That field: ${limit} characters max`);
      if (node.type === RESULT_TYPE && key === "method" && /\n/.test(trimmed)) throw refuse("setNodeFields", "How it was trained is one line.");
      payload[key] = trimmed;
    }
  }
  return upsertNode(withPayload(node, payload));
}

/* ── Synth 09: titled text boxes ──
   A text box in a tile's window has an optional title. The titles are kept on the node as `payload.box_titles`, an object
   from the box's name (the field's label, as the window names it: "Instructions") to its title. A box with no title is not
   kept; the tile shows the titled ones as rows that open the box in the notepad. */

/** One titled text box: the field it is, and the title the maker gave it. */
export interface BoxTitle {
  field: string;
  title: string;
}

/** The longest a box's title is kept. */
export const BOX_TITLE_MAX = 120;

/** The titled boxes a payload holds, each title trimmed; untitled and malformed entries are left out. */
export function boxTitlesOf(payload: Record<string, unknown>): BoxTitle[] {
  const raw = payload.box_titles;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, unknown>).flatMap(([field, title]) =>
    typeof title === "string" && title.trim() && field.trim() ? [{ field, title: title.trim().slice(0, BOX_TITLE_MAX) }] : [],
  );
}

/** The payload with these titles merged over the ones it had: a blank title takes its box off; other keys are kept as read. */
export function withBoxTitles(payload: Record<string, unknown>, titles: Record<string, string>): Record<string, unknown> {
  const next: Record<string, string> = Object.fromEntries(boxTitlesOf(payload).map((box) => [box.field, box.title]));
  for (const [field, title] of Object.entries(titles)) {
    const trimmed = title.trim().slice(0, BOX_TITLE_MAX);
    if (trimmed) next[field] = trimmed;
    else delete next[field];
  }
  const out = { ...payload };
  if (Object.keys(next).length > 0) out.box_titles = next;
  else delete out.box_titles;
  return out;
}

/** Synth 09: write a tile's box titles (merged over what it had). Only `payload.box_titles` changes. */
export async function setNodeBoxTitles(node: BuildNode, titles: Record<string, string>): Promise<BuildNode> {
  return upsertNode(withPayload(node, withBoxTitles(payloadOf(node), titles) as Payload));
}

/** CL-07: the builder's answers about a result: whether it counts, whether it is the main one, and its kind. Null takes an answer off. */
export interface ResultMarksPatch {
  counts?: boolean | null;
  main?: boolean | null;
  built?: string | null;
}

export async function setNodeResultMarks(node: BuildNode, patch: ResultMarksPatch): Promise<BuildNode> {
  if (node.type !== RESULT_TYPE) throw refuse("setNodeResultMarks", "Only a result can count.");
  const payload = { ...payloadOf(node) };
  for (const key of ["counts", "main", "built"] as const) {
    const value = patch[key];
    if (value === undefined) continue;
    if (value === null || value === "") delete payload[key];
    else payload[key] = value;
  }
  return upsertNode(withPayload(node, payload));
}

/**
 * CA-06 P4: give a tile its colour ("#RRGGBB", any case or the short form, as `normaliseHex` reads it), or take it
 * off (null). Only `payload.colour` changes; the rest of the payload is written back as it was read.
 */
export async function setNodeColour(node: BuildNode, colour: string | null): Promise<BuildNode> {
  const payload = { ...payloadOf(node) };
  if (colour === null) delete payload.colour;
  else {
    const hex = normaliseHex(colour);
    if (!hex) throw refuse("setNodeColour", `${HEX_HINT}.`);
    payload.colour = hex;
  }
  return upsertNode(withPayload(node, payload));
}

/**
 * CA-15: set or clear the optional keys a tile's modal and Details write: a model's settings, a tool's permissions, a check's
 * method. Only the keys `cleanExtras` knows for the node's type are accepted; each is cleaned and range-checked there. A null
 * value takes the key off; every other key of the payload is written back as it was read.
 */
export async function setExtras(node: BuildNode, patch: Record<string, unknown>, tree?: readonly NodeTree[]): Promise<BuildNode> {
  // SV-27 P5: a role is only for an agent inside a team. SV-28: a handoff goes to another agent of the same team, a job is a
  // prompt inside an agent, an Approval step's blocked steps come after it (checked against the tree when the caller gives it).
  const notHere = agentFieldsRefusal(node, patch) ?? (node.type === DECISION_TYPE ? pipelinePatchRefusal(payloadOf(node), patch) : null) ?? (node.type === CHECK_TYPE ? (comparisonPatchRefusal(payloadOf(node), patch) ?? evalHarnessPatchRefusal(payloadOf(node), patch)) : null) ?? teamFieldsRefusal(node, patch, tree, tree ? topSteps(tree).map((step) => step.id) : undefined);
  if (notHere) throw refuse("setExtras", notHere);
  let cleaned: Record<string, Json | null>;
  try {
    cleaned = cleanExtras(node.type, patch);
  } catch (cause) {
    throw refuse("setExtras", cause instanceof Error ? cause.message : "That value is not allowed.");
  }
  const payload = { ...payloadOf(node) };
  for (const [key, value] of Object.entries(cleaned)) {
    if (value === null) delete payload[key];
    else payload[key] = value;
  }
  // RT-06: a prompt's models and its own model never say two things.
  return upsertNode(withPayload(node, node.type === PROMPT_TYPE ? withMainModel(payload, "models" in cleaned ? mainOf(cleaned.models) : null) : payload));
}

/**
 * SV-28: after a move or a removal, what no longer holds is taken off, through the node writer, in the same undo step: a handoff to
 * or from an agent that left its team, an example run's entry for it, who merges when that agent left, and a blocked step that now
 * comes before its Approval step. Resolves with the rows written and whether a blocked step was moved before its approval.
 */
export async function tidyTeamWork(tree: readonly NodeTree[]): Promise<{ rows: BuildNode[]; movedBeforeGate: boolean }> {
  const fixes = teamWorkFixes(tree, topSteps(tree).map((step) => step.id));
  const rows: BuildNode[] = [];
  for (const fix of fixes) {
    const node = locate(tree, fix.id)?.node;
    if (node) rows.push(await upsertNode(withPayload(node as unknown as BuildNode, fix.payload as Payload)));
  }
  return { rows, movedBeforeGate: fixes.some((fix) => fix.movedBeforeGate) };
}

// --- SV-27 P7: deployment tiles ------------------------------------------------------------------------------------------

/** A deployment tile to add: its kind, its payload (Part 3's fields), and its title, if the maker gave one. */
export interface DeploymentTileInput {
  kind: DeploymentKind;
  payload: Record<string, unknown>;
  title?: string | null;
}

/**
 * Add a deployment tile at the top level. Not a step: it takes no number (`isStepNode` leaves it out). Refused while its node type
 * is not live (the migration), and for any payload `deploymentRefusal` refuses (an address, a key, a relay with one agent).
 */
export async function addDeploymentTile(buildId: string, tree: readonly NodeTree[], input: DeploymentTileInput): Promise<BuildNode> {
  const type = typeOfKind(input.kind);
  if (input.kind !== "front_end") await requireLiveType("addDeploymentTile", type, `${DEPLOYMENT_KIND_NAME[input.kind]} is not available yet: its node type is not switched on in the database.`);
  // Part 3.4: a Memory tile for an agent that has the old Memory note takes the note into `keeps`, and the agent's note goes.
  const agentId = typeof input.payload.agent === "string" ? input.payload.agent : null;
  const agent = input.kind === "memory" && agentId ? flattenTree(tree).find((node) => node.id === agentId && node.type === AGENT_TYPE) : undefined;
  const moved = agent && typeof payloadOf(agent).memory === "string" ? moveMemoryNote(payloadOf(agent), input.payload) : null;
  let payload: Record<string, unknown>;
  try {
    payload = cleanDeployment(input.kind, moved ? moved.memory : input.payload) as unknown as Record<string, unknown>;
  } catch (cause) {
    throw refuse("addDeploymentTile", cause instanceof Error ? cause.message : "That value is not allowed.");
  }
  const created = await placeTopNode(buildId, tree, { type, title: titleOrNull(input.title), payload: payload as Json });
  if (agent && moved) await upsertNode(withPayload(agent, moved.agent as Payload));
  return created;
}

const flattenTree = (nodes: readonly NodeTree[]): NodeTree[] => nodes.flatMap((node) => [node, ...flattenTree(node.children ?? [])]);

/** Change a deployment tile's payload: checked as on add; the rest of the tile is kept. */
export async function setDeploymentTile(node: BuildNode, payload: Record<string, unknown>): Promise<BuildNode> {
  const kind = deploymentKindOf({ type: node.type, payload: { ...payloadOf(node), ...payload } });
  if (!kind) throw refuse("setDeploymentTile", "That is not part of the deployment.");
  let cleaned: Record<string, unknown>;
  try {
    cleaned = cleanDeployment(kind, { ...payloadOf(node), ...payload }) as unknown as Record<string, unknown>;
  } catch (cause) {
    throw refuse("setDeploymentTile", cause instanceof Error ? cause.message : "That value is not allowed.");
  }
  return upsertNode(withPayload(node, cleaned as unknown as Payload));
}
