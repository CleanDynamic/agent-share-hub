/* UI-P48 — Prompts, as the page runs them.

   WHAT IS TYPED LEADS. Each prompt's text is held here as typed and written
   800ms after the last keystroke (as a title is), through the node queue. A
   prompt is never written empty: `payload.text` is required by the type.

   "WRITE ONE" adds a prompt that exists only on this page until the maker
   types something. On /compose/new that first keystroke makes the draft, as a
   title does. The row keeps its key when its node is made, so the field keeps
   its cursor. Pressing "write one" again while one such prompt is still empty
   only puts the cursor back in it.

   A PROMPT FROM A SESSION is refused when it is already in the build, and
   while it is on its way, so a double press adds it once. */

import type { AgentFile } from "@/lib/agents/agentSource";
import type { AnswerFroms, AnswerStates } from "@/lib/agents/answerSource";
import type { ReplyKind } from "@/lib/build/replyKind";
import type { ConnectionParts } from "@/lib/build/connectionParts";
import { definesOfPayload } from "@/lib/build/buildLinks";
import { DEPLOYMENT_KIND_NAME } from "@/lib/build/deployment";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { previousWithout, versionOf } from "@/lib/build/agentVersions";

import { addMadeWithTools, newSessionKey, setSessionMeta, type SessionMeta } from "@/lib/build/making";
import { toolName } from "@/lib/tools/registry";
import { deleteMedia, MEDIA_MAX_BYTES, mediaKindFor, uploadMedia } from "@/lib/build/media";
import { composeBuildQueryKey, SAVE_DEBOUNCE_MS } from "@/hooks/useComposeBuild";
import { deleteNode, type BuildNode, type NodeTree } from "@/lib/build";
import type { CommandInput } from "@/lib/build/commandFacts";
import type { TextInput } from "@/lib/build/textFacts";
import { filePayloadOf, type FileInput } from "@/lib/build/workflowFacts";
import {
  addSessionPrompt,
  addWrittenPrompt,
  isPromptAdded,
  movePrompt,
  promptModel,
  promptNodes,
  promptOrigin,
  promptText,
  savePromptText,
  setPromptChanges,
  setPromptReply,
  setPromptReplyKind,
  setPromptModel,
  takeSuggestion,
  takeSourceChange,
  addSentTile,
} from "@/lib/build/composePrompts";
import type { PastedPart } from "@/lib/build/completeness";
import { addAttachmentUses, addFile, addSentAgain, keepAsOwnStep, makeSetupOf, placeFile, removeSentAgain, MADE_FILE_NAME_MAX, orderAttachments, setFileMedia } from "@/lib/build/graph";
import { filesByHash, itemsOfPrompt, madeFilesNamed, madeNamesOfSession } from "@/lib/build/importGroups";
import { ATTACHMENTS_MAX, namedFilesOf, sentAgainOf, type SentAgain } from "@/lib/build/attachments";
import type { GroupPlan } from "@/lib/build/useThis";
import {
  addAgent,
  addSubagent,
  type SubagentInput,
  addAgentPrompt,
  addDecision,
  setDecision,
  setRunsWhen,
  setRuntimeFields,
  type RuntimePatch,
  type DecisionInput,
  addCheck,
  addCode,
  CHECK_TYPE,
  CODE_TYPE,
  TOOL_TYPE,
  addManualStep,
  addResult,
  addTeam,
  addMadeFile as writeMadeFile,
  addCommand as writeCommand,
  addText as writeText,
  orderPieces as writePieceOrder,
  setCommand as setNodeCommand,
  setFile as setNodeFile,
  setText as setNodeText,
  addTool,
  addToolTile as addToolStep,
  addDeploymentTile as addDeploymentStep,
  setDeploymentTile,
  type DeploymentTileInput,
  type ToolTileInput,
  addSystemPromptTile as addSystemPromptStep,
  addDatasetTile as addDatasetStep,
  addRetrieval as addRetrievalStep,
  type RetrievalInput,
  addRepoTile as addRepoStep,
  type SystemPromptInput,
  type DatasetInput,
  type RepoInput,
  addUse,
  buildSteps,
  inputRefusal,
  addRouteTool,
  dropRouteRefs,
  dismissSuggestion,
  madeFileNamesOf,
  makersOf,
  MANUAL_STEP_TYPE,
  moveStep,
  placeStepAfter,
  removeUse,
  setExtras,
  setNodeColour,
  setNodeResultMarks,
  type ResultMarksPatch,
  setNodeBoxTitles,
  setNodeFields,
  setInstructions,
  setManualFields,
  keepAgentVersion,
  setAgentSetup,
  setRuns,
  setStepSession,
  setAgentNotes,
  setNodeNote,
  setCheckRuns,
  setModelRun,
  setStepTitle,
  nestStep,
  settleSubagent,
  NEST_COPY,
  dismissSentWith,
  setToolConnection,
  type ToolConnection,
  type ManualWhere,
  type ToolRunsAt,
  toolNodeFor,
  usesOf,
  type AgentModel,
  setCheckCases,
  setCheckText,
  setTriedWith,
  setCodeSource,
  addVersion,
  codePatched,
  placeInStep,
  type CodeSourcePatch,
  type CheckTextPatch,
  addResultTile,
  type ResultInput,
  type CheckCase,
  type CheckInput,
  type Runs,
  type Step,
  type CheckRun,
  type Use,
} from "@/lib/build/graph";
import { keptCases } from "@/pages/site/compose/CheckCasesField";
import type { SessionPrompt, SessionSummary } from "@/lib/build/sessions";
import { codeWriteFor } from "@/lib/build/codePlaces";
import { dropFromChecks, dropFromRoutes } from "@/lib/build/removeNodes";
import type { CodeSuggestion } from "@/lib/build/sentWithSuggest";

import { addedToast, importNumbers, parsePromptDragData, promptSourceLine } from "./composeModel";
import type { ComposePromptRow, PromptFocus } from "./PromptsPanel";
import type { ChangeRange } from "@/lib/build/changes";
import type { RunsWhen } from "@/lib/build/decision";
import type { Helper } from "@/lib/build/helpers";
import type { AgentPattern } from "@/lib/build/tileExtras";
import { behaviourPatch, type AgentBehaviour } from "@/lib/build/agentBehaviour";
import type { AtOnceCounts } from "./AddAgentDialog";
import { swapAgents, withoutGone, workPatch, type TeamWork } from "@/lib/build/teamLinks";
import { agentsOfTeam, type Workspace } from "@/lib/build/teamFields";
import type { ApprovalMode, OwnMode } from "@/lib/build/agentFields";
import type { ModelRun } from "@/lib/build/modelRun";
import { rowOf, type ComposeNodes } from "./useComposeNodes";
import { showMadeWithIn } from "./useComposeSessions";
import { sayFailed } from "./draftStart";
import { screenError } from "@/lib/auth/authMessages";

/** The key a prompt written on this page carries until it is saved. */
const LOCAL = "local-";

/** What a file or code says, so that a change to it is a new version: its lines, or what it is and what a workflow does. */
const TEXT_KEYS = ["source", "summary", "workflow"] as const;
const findTop = (tree: readonly NodeTree[], id: string) => tree.find((node) => node.id === id) ?? null;

/** A node and everything inside it, as ids. */
const idsWithin = (node: NodeTree | null): string[] => (node ? [node.id, ...(node.children ?? []).flatMap(idsWithin)] : []);

const allNodes = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...allNodes(node.children ?? [])]);

/** A node at any depth: an agent's prompt or a team's agent as well as a top-level one. */
const findNode = (tree: readonly NodeTree[], id: string): NodeTree | null => {
  for (const node of tree) {
    if (node.id === id) return node;
    const inner = node.children?.length ? findNode(node.children, id) : null;
    if (inner) return inner;
  }
  return null;
};

/** Log a failed write with its cause, and say so in one line; `retry`, when there is one, is the toast's Retry. */
const failed = (line: string, retry?: () => void) => (cause: unknown) => {
  // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
  console.error("[Compose] prompt write failed", cause);
  sayFailed(cause, line, retry);
};

/** A code for the log, and only a code. */
function errorCode(error: unknown): string {
  for (const candidate of [error, (error as { cause?: unknown } | null)?.cause]) {
    if (candidate && typeof candidate === "object") {
      const { code } = candidate as { code?: unknown };
      if (typeof code === "string" && code.length > 0) return code;
    }
  }
  return "unknown";
}

/** CA-02 P5: what an agent ran in, its models and its tools, as the dialog and Details hand them over. */
/** WD-12: what Add code hands over: the code, and where it goes. */
export interface CodeStepsInput {
  steps: readonly { source: string; language: string; filename: string | null }[];
  tool: string | null;
  model: string | null;
  session?: string | null;
  place?: { role: "prompt" | "sent" | "made" | "manual"; stepId: string | null; stepNumber: string | null };
  together?: boolean;
  languageSet?: boolean;
  extras?: Record<string, unknown>;
  /** TR-09 Part 4: "I pasted only part of it", of the typed code (the first step). */
  part?: PastedPart;
}

export interface AgentSetupInput {
  /** The main model. */
  model: string;
  harness?: string | null;
  /** SV-27: Built in code (no harness); absent or false with no harness is Not sure. */
  builtInCode?: boolean;
  /** Every model with its role, the main one first; only when there is more than one. */
  models?: AgentModel[];
  /** Tool ids or typed names: each becomes a reference to the build's integration node for it, made when missing. */
  tools?: readonly string[];
  /** CA-03 P6: what it remembers; empty takes it off. */
  memory?: string | null;
}

export interface AgentInput extends AgentSetupInput {
  /** CA-13 P6: the helper models an agent used. */
  helpers?: Helper[];
  kind: "agent" | "team";
  name: string | null;
  instructions?: string;
  /** CA-12 P11: how it starts; absent for "When I ask". */
  runs?: Runs;
  /** CA-04 P1: the session it was added to. */
  session?: string | null;
  /** CA-15 P7: what it must not do, where its output goes, a pasted sample run, a trace link, and (a team) its orchestration pattern. */
  limits?: string[];
  output?: string;
  sample?: string;
  traceUrl?: string;
  pattern?: AgentPattern;
  /** SW-07 P2: what it is for, when it starts and finishes and how many at once, and its own approvals. */
  purpose?: string;
  behaviour?: AgentBehaviour | null;
  /** AG-08: how many were allowed at once, and whether one at a time was said. */
  counts?: AtOnceCounts;
  approval?: ApprovalMode | null;
  /** AG-05: the same answer as its harness names it. */
  ownMode?: OwnMode | null;
  /** AG-03: its harness's own tools, and the file it was read from. */
  builtInTools?: string[];
  file?: AgentFile;
  /** AG-04: where each answer came from, and the questions answered with a state. */
  from?: AnswerFroms;
  states?: AnswerStates;
  /** SW-08 P1: an agent added inside this team. */
  parentId?: string | null;
}

/** SW-08 P1: a team, with every agent in it, in order, and the team's own answers. */
export interface TeamInput {
  name: string | null;
  purpose?: string;
  instructions?: string;
  /** Each with the key its team's sentences name it by (AG-08). */
  agents: readonly (AgentInput & { key?: string })[];
  pattern?: AgentPattern | null;
  work?: TeamWork;
  workspace?: Workspace | null;
  behaviour?: AgentBehaviour | null;
  /** AG-04. */
  from?: AnswerFroms;
  states?: AnswerStates;
  session?: string | null;
}

export interface ComposePrompts {
  rows: ComposePromptRow[];
  focus: PromptFocus | null;
  setText: (key: string, text: string) => void;
  move: (key: string, direction: -1 | 1) => void;
  remove: (key: string) => void;
  write: () => void;
  /** + on a session prompt, or a drop. */
  add: (sessionId: string, ordinal: number) => void;
  drop: (data: string) => void;
  /** Already in the build, or on its way. */
  isAdded: (sessionId: string, index: number) => boolean;
  /** Name the model on every prompt from this session. */
  relabel: (sessionId: string, model: string | null) => void;
  /** Write every pending edit now; resolves once the queue is empty. */
  flush: () => Promise<void>;
  /** UI-P65: add a prompt the maker wrote, now, with the tool and model it names. Resolves true once it is saved. */
  addNow: (input: { text: string; tool: string | null; model: string | null; session?: string | null; id?: string }) => Promise<boolean>;
  /** UI-P65: name a step ("" puts its default name back). */
  rename: (id: string, title: string) => void;
  /** CA-05 P9: how an agent tidies its notes and what it changes each round. */
  setAgentNotes: (id: string, notes: { memoryTidy?: string; changesEachRound?: string }) => void;
  /** SW-09: a step's note, written once it is added (Describe it's description). */
  setNote: (id: string, note: string) => Promise<void>;
  /** AG-02: a line added under a step's note. */
  addNote: (id: string, line: string) => Promise<void>;
  /** CA-05 P8: how a model was run; null takes it off. */
  setModelRun: (id: string, run: ModelRun | null) => void;
  /** CA-05 P7: the runs of a check. */
  setCheckRuns: (id: string, runs: readonly CheckRun[]) => void;
  /** CA-05 P1: say which words of a prompt a reader changes. */
  setChanges: (id: string, ranges: readonly ChangeRange[]) => void;
  setReply: (id: string, reply: string) => void;
  /** WD-05: Verbatim or Summary. */
  setReplyKind: (id: string, kind: ReplyKind) => void;
  /** CA-15: set or clear a tile's optional keys (a prompt's settings and variables, a tool's permissions ...); null clears one. */
  setExtras: (id: string, patch: Record<string, unknown>) => void;
  /** LP-06: exactly these pieces hold this link's design. */
  setDefines: (link: string, ids: readonly string[]) => Promise<void>;
  /** CA-15 P2: replace a prompt's text now (the window's "Mark selection as a variable"), keeping everything else it carries. */
  setTextOf: (id: string, text: string) => void;
  setCheckCases: (id: string, cases: readonly CheckCase[]) => void;
  /** CA-18: a check's test description, pass criteria, failure notes and last run date. */
  setCheckText: (id: string, patch: CheckTextPatch) => void;
  /** CA-18: a piece of code's lines and language. */
  /** LP-09: `after`: a turn of a loop used this version, so new lines are a new one, after that piece. Resolves with its id, or null. */
  setCodeSource: (id: string, patch: CodeSourcePatch, after?: string | null) => Promise<string | null>;
  /** UI-P65: take a suggested input. */
  accept: (id: string, use: Use, steps: readonly Step[]) => void;
  /** UI-P65: keep a suggestion from coming back; `key` is "<kind>:<node_id>". */
  dismiss: (id: string, key: string) => void;
  /** UI-P66: take an input off a step. */
  removeUse: (id: string, use: Use) => void;
  /** UI-P66: how an agent or a team runs; null is "Runs once". */
  setRuns: (id: string, runs: Runs | null) => void;
  /** UI-P66: name the model of a prompt written by hand; null clears it. */
  setModel: (id: string, model: string | null) => void;
  /** CS-08: take a suggestion into a step: its words, model and tool, and the credit. Resolves once written. */
  takeSuggestion: (id: string, words: { text?: string; model?: string | null; tool?: string | null }, credit: Record<string, unknown>) => Promise<void>;
  /** SW-03a P2: only what was taken of a suggestion to a group: its words, the tiles it adds, the tiles it takes out. One call, so one history step around it is one Undo. */
  takeGroupSuggestion: (id: string, plan: GroupPlan, credit: Record<string, unknown>) => Promise<void>;
  /** CN-02 H22: a rebuild's answer to its source's change: the words taken (null: kept) and the answer. Resolves once written. */
  takeSourceChange: (id: string, words: { text?: string; model?: string | null; tool?: string | null } | null, answer: Record<string, unknown>) => Promise<void>;
  /** UI-P66: change the text fields of a file, a tool or a result. */
  setFields: (id: string, fields: Record<string, string | null>) => void;
  /** CL-07: whether results count, which is the main one, and their kinds. */
  setResultMarks: (patches: readonly { id: string; patch: ResultMarksPatch }[]) => Promise<void>;
  /** CA-06 P4: a tile's colour, "#RRGGBB", or null to take it off. */
  setColour: (id: string, colour: string | null) => void;
  /** Synth 09: the titles of a tile's text boxes, by box name, merged over what it had; a blank title takes one off. */
  setBoxTitles: (id: string, titles: Record<string, string>) => Promise<void>;
  /** UI-P66: take a node out of an agent or a team. */
  removeInside: (id: string) => void;
  /** A prompt's attachments in a new order (File node ids). */
  orderAttachments: (promptId: string, order: readonly string[]) => void;
  /** An attachment goes: out of the prompt's inputs, its File node and its stored media. */
  /** SW-04a: with the prompt, a file that prompt only links to (sent again) is unlinked; the original is never touched. */
  removeAttachment: (fileId: string, promptId?: string) => void;
  /** An attached picture replaced by a new upload (crop or blur): the node points at it (`replacePicture` deletes the old object). */
  replaceAttachmentMedia: (fileId: string, media: { id: string; size?: number | null; mime?: string | null }) => Promise<boolean>;
  /** TF-08: name a file a step makes; resolves its id, or null if it failed. */
  addMadeFile: (stepId: string, name: string) => Promise<string | null>;
  /** TR-06 Part 5: a text or a plan a step came back with. Resolves the new text's id, or null if it failed. */
  addText: (stepId: string, input: TextInput) => Promise<string | null>;
  /** TR-10: a command a step's harness ran, typed in; it becomes the last piece of that step. */
  addCommand: (stepId: string, input: CommandInput) => Promise<string | null>;
  /** TR-10: change a command that is there. */
  setCommand: (id: string, input: CommandInput) => void;
  /** TR-10: the pieces a step brought back, in the builder's order. Resolves true when it was saved. */
  orderPieces: (stepId: string, ids: readonly string[]) => Promise<boolean>;
  /** TR-06 Part 4: the words, items and links of a text that is there. */
  setWritten: (id: string, input: TextInput) => void;
  /** TR-07: a file's name, what it is, and its To use it rows when it is a workflow. */
  setFileOf: (id: string, input: FileInput, after?: string | null) => Promise<string | null>;
  /** TR-08: the commands a Check was tried with, whole. */
  setTried: (id: string, ids: readonly string[]) => void;
  /** TF-08: take a made file out of the build and out of the steps that use it. */
  removeMadeFile: (fileId: string) => void;
  /** UI-P66: add a tool or a result, then say which node it is (null if it failed). CA-02 P6: a tool comes named. */
  /** CA-12 P9: a result that holds the thing itself. Resolves its id, or null if it failed. */
  addResultOf: (input: ResultInput) => Promise<string | null>;
  addPiece: (kind: "tool" | "result", name?: string) => Promise<string | null>;
  /** CA-12 P7: a tool as a tile in a session: the app, how it was connected, what it did. Resolves the new node's id. */
  addToolTile: (input: ToolTileInput) => Promise<string | null>;
  /** RT-06: a subagent inside a step; resolves with its id. */
  addSubagentTo: (parentId: string, input: SubagentInput) => Promise<string | null>;
  /** SV-27 P7: a deployment tile (Host, Memory, Channel ...); resolves its id, or null if it failed. */
  addDeploymentTile: (input: DeploymentTileInput) => Promise<string | null>;
  /** SV-27 P7: change a deployment tile's fields. */
  setDeployment: (id: string, payload: Record<string, unknown>) => void;
  /** CA-15 P9: a system prompt, a dataset and a GitHub repository as tiles; each resolves its id, or null if it failed. */
  addSystemPromptTile: (input: SystemPromptInput) => Promise<string | null>;
  addDatasetTile: (input: DatasetInput) => Promise<string | null>;
  /** SV-29 P2: a Retrieval tile. */
  addRetrievalTile: (input: RetrievalInput) => Promise<string | null>;
  addRepoTile: (input: RepoInput) => Promise<string | null>;
  /** UI-P69: add an agent, or a team holding one agent; resolves the new step's id (null if it failed). */
  addAgentOrTeam: (input: AgentInput) => Promise<string | null>;
  addTeamOf: (input: TeamInput) => Promise<string | null>;
  /** AG-08: agents added to a team that is there, then the sentences that name them. */
  addTeamAgentsOf: (teamId: string, agents: TeamInput["agents"], work: Partial<TeamWork> | null) => Promise<void>;
  /** CA-02 P5: change what an agent ran in, its models or the tools it can use. */
  setAgent: (id: string, setup: AgentSetupInput) => void;
  /** AG-01: keep the setup an agent had before a save, with the step that changed it. */
  keepVersion: (id: string, before: unknown, changedIn: string | null) => Promise<number | null>;
  /** AG-01: takes a kept version out, as it is stored now. */
  removeVersion: (id: string, version: number) => Promise<void>;
  /** CA-13 P2: Add › Decision. Resolves the new tile's id, or null if it failed. */
  addDecisionTile: (input: DecisionInput) => Promise<string | null>;
  /** CA-13 P2: change a decision's settings. */
  setDecision: (id: string, input: DecisionInput) => void;
  /** CA-13 P3: set or clear when a runtime tile runs. */
  setRunsWhen: (id: string, steps: readonly Step[], runsWhen: RunsWhen | null) => void;
  /** CA-13 P5 to P8: a tile's helpers, "defined in", trace link, install line, answer shape and costs. */
  setRuntime: (id: string, patch: RuntimePatch) => void;
  /** UI-P69: add an agent inside a team. */
  addAgentTo: (teamId: string, model: string) => Promise<string | null>;
  /** UI-P69: a further prompt inside an agent. Resolves true once it is saved. */
  addPromptTo: (agentId: string, text: string) => Promise<boolean>;
  /** UI-P69: an agent's instructions (its system prompt). */
  setInstructions: (agentId: string, text: string) => void;
  /** UI-P70: add a manual step, with its picture if given, straight after step `afterId` (the end when null). Resolves its id, or null if it failed. */
  addManual: (input: { /** TR-10: the command it ran by hand. */ command?: CommandInput; tool?: string; text?: string; where?: ManualWhere | null; lines?: readonly string[]; file: File | null; afterId: string | null; session?: string | null; gate?: object; who?: object; outcome?: object; /** LP-03: the branches and pieces it brought together. */ uses?: readonly Use[] }) => Promise<string | null>;
  /** UI-P70: change a manual step's tool, its line or its picture (`media_id: null` takes it off). */
  setManual: (id: string, fields: { tool?: string; text?: string; media_id?: string | null; where?: ManualWhere | null; lines?: readonly string[] }) => void;
  /** UI-P70: store a picture and put it on a manual step, in place of any it had. */
  setManualPicture: (id: string, file: File) => Promise<boolean>;
  /** CA-02 P7: add code steps, one for each piece, in order, written with the tool and model given. Resolves the first one's id, or null if none was added. */
  addCodeSteps: (input: CodeStepsInput) => Promise<string | null>;
  /** CA-03 P5: add a check, using the step it tested. Resolves its id, or null if it failed. */
  addCheckStep: (input: CheckInput) => Promise<string | null>;
  /**
   * CA-04 P1: save an old build's run of typed prompts (read as `typed-legacy-<n>`) as a session made here: its
   * entry in `making.sessions_meta`, then `payload.session` on each of its steps. Resolves the new key, or null if it
   * failed. Only ever called when the maker changes that session.
   */
  claimSession: (stepIds: readonly string[], meta: SessionMeta) => Promise<string | null>;
  /** CA-04 P1: put a top-level step into a session (null: none). */
  setSessionOf: (id: string, session: string | null) => void;
  /**
   * CA-04 P2: put a tile inside a step, sent with it, at `index` among what it holds (`parentId`), or make it its own
   * step at `index` among the top-level steps (null). Resolves true once it is written; a refusal is said as written.
   */
  nest: (id: string, parentId: string | null, index: number) => Promise<boolean>;
  settleFile: (id: string) => Promise<void>;
  /** TR-09 Part 3: a piece whose producing step was not recorded, moved into the step it came from. Its id stays. */
  placeInStep: (id: string, stepId: string) => Promise<void>;
  /** SW-04a, SW-05a: "Leave as its own step" for a tile under "Not sent with a step" (a file, or a model-context repository). */
  keepOwnStep: (id: string) => Promise<void>;
  makeSetup: (id: string, session: string, kind: "repo" | "instructions" | "skill" | "server" | "rule" | "workflow" | "plugin") => Promise<void>;
  /** CA-04 P2: Accept on a block sent with an imported prompt: a code tile inside it. */
  keepSentWith: (suggestion: CodeSuggestion) => void;
  /** CA-04 P2: Ignore on one: it is not offered again. */
  ignoreSentWith: (stepId: string, key: string) => void;
  /** CA-04 P5: how a tool was connected, and where an MCP server ran. */
  setConnection: (id: string, connection: ToolConnection | null, runsAt: ToolRunsAt | null) => void;
}

export function useComposePrompts({
  buildId,
  nodes,
  ensureBuild,
  sessions,
  sessionPrompts,
  onSessionUsed,
}: {
  buildId: string | undefined;
  nodes: ComposeNodes;
  ensureBuild: () => Promise<string>;
  /** The sessions a prompt can come from (the creator's library), oldest first, as Your sessions numbers them. */
  sessions: readonly SessionSummary[];
  /** A session's prompts, once read. */
  sessionPrompts: (sessionId: string) => readonly SessionPrompt[] | undefined;
  /** A prompt from this session was just added to the build. */
  onSessionUsed?: (sessionId: string) => void;
}): ComposePrompts {
  const [texts, setTexts] = useState<Record<string, string>>({});
  const textsRef = useRef(texts);
  /** Keys of prompts written here and not saved yet, in order. */
  const [drafts, setDrafts] = useState<string[]>([]);
  /** Removed, while the delete is on its way. */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  /** "{importId}:{index}" of session prompts on their way in. */
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set());
  const addingRef = useRef(adding);
  addingRef.current = adding;
  const [focus, setFocus] = useState<PromptFocus | null>(null);

  /** Node id → the key it was written under here; and back. */
  const aliasOf = useRef(new Map<string, string>());
  const nodeOf = useRef(new Map<string, string>());
  const timers = useRef(new Map<string, number>());
  const counter = useRef(0);

  const latest = useRef({ buildId, ensureBuild });
  latest.current = { buildId, ensureBuild };

  const idOf = (key: string) => nodeOf.current.get(key) ?? (key.startsWith(LOCAL) ? undefined : key);

  /* A different build is a different list. */
  const previous = useRef(buildId);
  useEffect(() => {
    const before = previous.current;
    previous.current = buildId;
    if (!before || before === buildId) return;
    for (const timer of timers.current.values()) window.clearTimeout(timer);
    timers.current.clear();
    textsRef.current = {};
    setTexts({});
    setDrafts([]);
    setHidden(new Set());
  }, [buildId]);

  const { run, current, record, settled } = nodes;
  const queryClient = useQueryClient();

  /**
   * A step names a tool: put it into Made with, and show it on the Card at once.
   * The step is already saved, so a failure is logged with a code and the build
   * id and never blocks it.
   */
  const noteTool = (build: string | undefined, tool: string | null | undefined) => {
    const value = tool?.trim();
    if (!build || !value) return;
    addMadeWithTools(build, [toolName(value) ?? value]).then(
      (state) => showMadeWithIn(queryClient, build, state),
      // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
      (cause) => console.warn("[Compose] Made with not updated", { code: errorCode(cause), buildId: build }),
    );
  };

  const save = useCallback(
    (key: string) =>
      run(async () => {
        const text = textsRef.current[key];
        if (text === undefined || !text.trim()) return;
        const id = nodeOf.current.get(key) ?? (key.startsWith(LOCAL) ? undefined : key);
        if (id) {
          const node = findTop(current(), id);
          if (!node || promptText(node) === text) return;
          record(node.id, await savePromptText(rowOf(node), text));
          return;
        }
        const build = await latest.current.ensureBuild();
        const created = await addWrittenPrompt({ buildId: build, tree: current(), text });
        aliasOf.current.set(created.id, key);
        nodeOf.current.set(key, created.id);
        record(created.id, created);
        setDrafts((list) => list.filter((draft) => draft !== key));
      }),
    [run, current, record],
  );

  /** Save a typed prompt; when it fails, "Couldn't save the prompt. Try again." says so with Retry, which saves it again. */
  const saveAgain = useCallback(
    function again(key: string): void {
      save(key).catch(failed("Couldn't save the prompt. Try again.", () => again(key)));
    },
    [save],
  );

  const flushKey = useCallback(
    (key: string) => {
      const timer = timers.current.get(key);
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timers.current.delete(key);
      saveAgain(key);
    },
    [saveAgain],
  );

  const flush = useCallback(() => {
    for (const key of [...timers.current.keys()]) flushKey(key);
    return settled();
  }, [flushKey, settled]);

  /* Leaving mid-pause must not lose the last words typed, in a build that exists. */
  useEffect(
    () => () => {
      if (!latest.current.buildId) return;
      for (const [key, timer] of timers.current) {
        window.clearTimeout(timer);
        save(key).catch(() => undefined);
      }
      timers.current.clear();
    },
    // `save` is stable: it reads everything it needs through refs.
    [save],
  );

  const setText = (key: string, text: string) => {
    textsRef.current = { ...textsRef.current, [key]: text };
    setTexts(textsRef.current);
    // The first words of a prompt written on /compose/new make the draft, as a title does.
    if (!latest.current.buildId && text.trim()) latest.current.ensureBuild().catch(() => undefined);
    const timer = timers.current.get(key);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.set(
      key,
      window.setTimeout(() => {
        timers.current.delete(key);
        saveAgain(key);
      }, SAVE_DEBOUNCE_MS),
    );
  };

  const move = (key: string, direction: -1 | 1) => {
    const id = idOf(key);
    if (!id) return;
    // Every pending text first: a reorder rewrites the rows it reads.
    for (const pending of [...timers.current.keys()]) flushKey(pending);
    void attempt("Couldn't move the step. Try again.", async () => {
      const build = latest.current.buildId;
      if (!build) return;
      // CA-21 P1: every kind of tile swaps with the step next to it, whatever either is.
      for (const step of await moveStep(build, nodes.current(), id, direction)) {
        const node = findTop(nodes.current(), step.id);
        if (node) nodes.record(node.id, { ...rowOf(node), position: step.position });
      }
    }, undefined);
  };

  /** A file goes: it comes out of every step's uses first, so no step is left naming a file that is gone. */
  const dropFile = async (fileId: string) => {
    const use: Use = { kind: "file", node_id: fileId };
    for (const user of allNodes(nodes.current())) {
      if (!usesOf(user).some((entry) => entry.kind !== "tool" && entry.node_id === use.node_id)) continue;
      const fresh = findNode(nodes.current(), user.id);
      if (fresh) nodes.record(fresh.id, await removeUse(rowOf(fresh), use));
    }
    await dropFromChecks(nodes, [fileId]);
    await deleteNode(fileId);
    nodes.record(fileId, null);
  };

  /** Before a step goes: what it brought back goes too (TR-02: files, code, commands and text), and (RT-05) every route lets go of the Tool tiles going with it. */
  const dropMadeFiles = async (stepId: string) => {
    const within = new Set(idsWithin(findNode(nodes.current(), stepId)));
    await dropFromRoutes(nodes, [...within]);
    await dropFromChecks(nodes, [...within]);
    for (const [fileId, maker] of makersOf(nodes.current())) {
      if (within.has(maker) && !within.has(fileId)) await dropFile(fileId);
    }
  };

  const remove = (key: string) => {
    const timer = timers.current.get(key);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(key);
    }
    setHidden((current) => new Set(current).add(key));
    nodes
      .run(async () => {
        const id = nodeOf.current.get(key) ?? (key.startsWith(LOCAL) ? undefined : key);
        if (id) {
          await dropMadeFiles(id);
          await deleteNode(id);
          nodes.record(id, null);
        }
        setDrafts((list) => list.filter((draft) => draft !== key));
        const { [key]: _gone, ...rest } = textsRef.current;
        textsRef.current = rest;
        setTexts(rest);
      })
      .then(
        () => setHidden((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        }),
        (cause) => {
          setHidden((current) => {
            const next = new Set(current);
            next.delete(key);
            return next;
          });
          failed("Couldn't remove the prompt. Try again.", () => remove(key))(cause);
        },
      );
  };

  const write = () => {
    const empty = drafts.find((key) => !hidden.has(key) && !(textsRef.current[key] ?? "").trim());
    const key = empty ?? `${LOCAL}${++counter.current}`;
    if (!empty) setDrafts((list) => [...list, key]);
    setFocus({ key, at: Date.now() });
  };

  const isAdded = (sessionId: string, index: number) =>
    adding.has(`${sessionId}:${index}`) || isPromptAdded(nodes.tree, sessionId, index);

  const add = (sessionId: string, ordinal: number) => {
    const session = sessions.find((candidate) => candidate.id === sessionId);
    const prompt = sessionPrompts(sessionId)?.find((candidate) => candidate.ordinal === ordinal);
    if (!session || !prompt) return;
    const tag = `${sessionId}:${prompt.sourceRef.index}`;
    if (addingRef.current.has(tag) || isPromptAdded(nodes.current(), sessionId, prompt.sourceRef.index)) return;
    addingRef.current = new Set(addingRef.current).add(tag);
    setAdding(addingRef.current);

    nodes
      .run(async () => {
        if (isPromptAdded(nodes.current(), sessionId, prompt.sourceRef.index)) return null;
        const build = await latest.current.ensureBuild();
        const node = await addSessionPrompt({ buildId: build, tree: nodes.current(), importSessionId: sessionId, model: session.modelName, prompt });
        nodes.record(node.id, node);
        // SW-04: the turn's group. Sent with it: placeholders on the prompt, in order, each filled in place when attached. Made by
        // it: its outputs. A file the reader could not place: a tile of its own in the session. The items say which; a proposal
        // stored before they did reads the names the turn's marker left.
        const items = prompt.items ?? itemsOfPrompt({ text: prompt.text });
        const sent = items.filter((item) => item.role === "sent").slice(0, ATTACHMENTS_MAX);
        // CN-07 (H34): what an earlier step made and this one reads, by content or by name: an input, as a whole session's import has it.
        const reads = new Set(madeFilesNamed(namedFilesOf(prompt.text).text, madeNamesOfSession(nodes.current(), sessionId), sent.map((item) => item.name)));
        const made = makersOf(nodes.current());
        const takes = (fileId: string) => inputRefusal(node.id, [], { kind: "file", node_id: fileId }, buildSteps(nodes.current()), made) === null;
        if (sent.length > 0) {
          const ids: string[] = [];
          // SW-04a: a file this build already holds (the same content), sent again: a link to it, never a second copy.
          const known = filesByHash(nodes.current());
          const links: SentAgain[] = [];
          for (const [at, item] of sent.entries()) {
            const first = item.hash ? known.get(item.hash) : undefined;
            if (first && made.has(first) && takes(first)) {
              reads.add(first);
              continue;
            }
            if (first) {
              links.push({ node_id: first, at });
              continue;
            }
            const file = await addFile(build, nodes.current(), { title: item.name, attached: true, size: item.size, mime: item.mime, contentHash: item.hash });
            nodes.record(file.id, file);
            ids.push(file.id);
            if (item.hash) known.set(item.hash, file.id);
          }
          let fresh = findNode(nodes.current(), node.id);
          if (fresh && ids.length > 0) nodes.record(node.id, await addAttachmentUses(rowOf(fresh), ids));
          fresh = findNode(nodes.current(), node.id);
          if (fresh && links.length > 0) nodes.record(node.id, await addSentAgain(rowOf(fresh), links));
        }
        for (const id of reads) {
          const fresh = takes(id) ? findNode(nodes.current(), node.id) : null;
          if (fresh) nodes.record(node.id, await addUse(rowOf(fresh), { kind: "file", node_id: id }, buildSteps(nodes.current()), made));
        }
        for (const item of items.filter((candidate) => candidate.role === "made")) {
          const file = await writeMadeFile(build, nodes.current(), { stepId: node.id, name: item.name.slice(0, MADE_FILE_NAME_MAX) });
          nodes.record(file.id, file);
        }
        for (const item of items.filter((candidate) => candidate.role === "loose")) {
          const file = await addFile(build, nodes.current(), { title: item.name, tile: true, session: sessionId, size: item.size, mime: item.mime, contentHash: item.hash });
          nodes.record(file.id, file);
        }
        return promptNodes(nodes.current()).findIndex((candidate) => candidate.id === node.id) + 1;
      })
      .then((n) => {
        if (!n) return;
        toast(addedToast(n));
        onSessionUsed?.(sessionId);
      })
      .catch(failed("Couldn't add the prompt. Try again.", () => add(sessionId, ordinal)))
      .finally(() => {
        const next = new Set(addingRef.current);
        next.delete(tag);
        addingRef.current = next;
        setAdding(next);
      });
  };

  const drop = (data: string) => {
    const parsed = parsePromptDragData(data);
    if (parsed) add(parsed.importId, parsed.ordinal);
  };

  const relabel = (sessionId: string, model: string | null) => {
    const affected = promptNodes(nodes.current()).filter(
      (node) => promptOrigin(node)?.importSessionId === sessionId && promptModel(node) !== model,
    );
    for (const { id } of affected) {
      void attempt("Model not named", async () => {
        const node = findTop(nodes.current(), id);
        if (node) nodes.record(node.id, await setPromptModel(rowOf(node), model));
      }, undefined);
    }
  };

  const addNow = ({ text, tool, model, session, id }: { text: string; tool: string | null; model: string | null; session?: string | null; id?: string }) =>
    attempt("Couldn't add the prompt. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await addWrittenPrompt({ buildId: build, tree: nodes.current(), text, tool, model, session, id });
      nodes.record(created.id, created);
      noteTool(build, tool);
      return true;
    }, false);

  /**
   * One write in the node queue. When it fails the maker is told in one line ("Couldn't add the prompt. Try again.") with Retry, which runs the same
   * write again, and what the write would have made comes back as `fallback`.
   */
  const attempt = <T,>(line: string | ((cause: unknown) => string), task: () => Promise<T>, fallback: T): Promise<T> =>
    nodes.run(task).catch((cause) => {
      failed(typeof line === "function" ? line(cause) : line, () => void attempt(line, task, fallback))(cause);
      return fallback;
    });

  /** A write to one node: read it as the queue left it, write, keep the result. */
  const writeStep = (id: string, line: string, change: (node: BuildNode) => Promise<BuildNode>): Promise<void> =>
    attempt(
      line,
      async () => {
        const node = findNode(nodes.current(), id);
        if (node) nodes.record(node.id, await change(rowOf(node)));
      },
      undefined,
    );

  const rename = (id: string, title: string) => void writeStep(id, "Couldn't rename the step. Try again.", (node) => setStepTitle(node, title));
  const setChanges = (id: string, ranges: readonly ChangeRange[]) =>
    void writeStep(id, "Couldn't save the words. Try again.", (node) => setPromptChanges(node, ranges));
  const setReply = (id: string, reply: string) =>
    void writeStep(id, "Couldn't save the response. Try again.", (node) => setPromptReply(node, reply.trim() || null));
  const setReplyKindOf = (id: string, kind: ReplyKind) =>
    void writeStep(id, "Couldn't save the response. Try again.", (node) => setPromptReplyKind(node, kind));
  const setExtrasOf = (id: string, patch: Record<string, unknown>) =>
    void writeStep(id, "Couldn't save the optional fields. Try again.", (node) => setExtras(node, patch, nodes.current()));
  /** LP-06: exactly these pieces hold a link's design: it is put on the ones that did not say so and taken off the ones that no longer do. */
  const setDefines = (link: string, ids: readonly string[]): Promise<void> =>
    attempt(
      "Couldn't save which files define it. Try again.",
      async () => {
        for (const node of allNodes(nodes.current())) {
          const now = definesOfPayload((node.payload ?? {}) as Record<string, unknown>);
          if (now.includes(link) === ids.includes(node.id)) continue;
          nodes.record(node.id, await setExtras(rowOf(node), { defines: ids.includes(node.id) ? [...now, link] : now.filter((id) => id !== link) }, nodes.current()));
        }
      },
      undefined,
    );
  const setDeployment = (id: string, payload: Record<string, unknown>) =>
    void writeStep(id, "Couldn't save the deployment. Try again.", (node) => setDeploymentTile(node, payload));
  const setTextOf = (id: string, text: string) =>
    void writeStep(id, "Couldn't save the prompt. Try again.", (node) => savePromptText(node, text));
  const setCasesOf = (id: string, cases: readonly CheckCase[]) =>
    void writeStep(id, "Couldn't save the test cases. Try again.", (node) => setCheckCases(node, keptCases(cases)));
  const setCheckTextOf = (id: string, patch: CheckTextPatch) =>
    void writeStep(id, "Couldn't save the check. Try again.", (node) => setCheckText(node, patch));
  const setTriedOf = (id: string, ids: readonly string[]) =>
    void writeStep(id, "Couldn't link the command. Try again.", (node) => setTriedWith(node, ids, nodes.current()));
  /** LP-09: a file's or code's new payload: over the piece, or as a new version where its text changed after a turn used it (`after`). */
  const writeVersioned = (id: string, line: string, after: string | null | undefined, next: (node: BuildNode) => Record<string, unknown>, write: (node: BuildNode) => Promise<BuildNode>): Promise<string | null> =>
    attempt(line, async () => {
      const found = findNode(nodes.current(), id);
      if (!found) return null;
      const node = rowOf(found);
      const textIn = (payload: unknown): string => JSON.stringify(TEXT_KEYS.map((key) => (payload as Record<string, unknown> | null)?.[key] ?? null));
      const payload = after ? next(node) : null;
      if (!after || !payload || textIn(payload) === textIn(node.payload)) {
        nodes.record(id, await write(node));
        return null;
      }
      const created = await addVersion(await latest.current.ensureBuild(), nodes.current(), node, after, payload);
      nodes.record(created.id, created);
      return created.id;
    }, null);
  const setCodeSourceOf = (id: string, patch: CodeSourcePatch, after?: string | null) =>
    writeVersioned(id, "Couldn't save the code. Try again.", after, (node) => codePatched(node, patch), (node) => setCodeSource(node, patch));
  const setAgentNotesOf = (id: string, notes: { memoryTidy?: string; changesEachRound?: string }) =>
    void writeStep(id, "Couldn't save the notes. Try again.", (node) => setAgentNotes(node, notes));
  const addNote = (id: string, line: string) => writeStep(id, "Couldn't save the note. Try again.", (node) => setNodeNote(node, [node.note?.trim(), line].filter(Boolean).join("\n")));
  const setNoteOf = (id: string, note: string) => writeStep(id, "Couldn't save the note. Try again.", (node) => setNodeNote(node, note));
  const setModelRunOf = (id: string, run: ModelRun | null) =>
    void writeStep(id, "Couldn't save how the model was set up. Try again.", (node) => setModelRun(node, run));
  const setCheckRunsOf = (id: string, runs: readonly CheckRun[]) =>
    void writeStep(id, "Couldn't save the rounds. Try again.", (node) => setCheckRuns(node, runs));
  const accept = (id: string, use: Use, steps: readonly Step[]) =>
    void writeStep(id, "Couldn't add the input. Try again.", (node) => addUse(node, use, steps, makersOf(nodes.current()), madeFileNamesOf(nodes.current())));
  const dismiss = (id: string, key: string) =>
    void writeStep(id, "Couldn't dismiss the suggestion. Try again.", (node) => dismissSuggestion(node, key));

  const removeUseFrom = (id: string, use: Use) =>
    void writeStep(id, "Couldn't remove the input. Try again.", (node) => removeUse(node, use));
  const setRunsOf = (id: string, runs: Runs | null) =>
    void writeStep(id, "Couldn't change when it starts. Try again.", (node) => setRuns(node, runs));
  const setModelOf = (id: string, model: string | null) =>
    void writeStep(id, "Couldn't change the model. Try again.", (node) => setPromptModel(node, model));
  const takeSuggestionOf = (id: string, words: { text?: string; model?: string | null; tool?: string | null }, credit: Record<string, unknown>) =>
    writeStep(id, "Couldn't use the suggestion. Try again.", (node) => takeSuggestion(node, words, credit));
  const takeSourceChangeOf = (id: string, words: { text?: string; model?: string | null; tool?: string | null } | null, answer: Record<string, unknown>) =>
    writeStep(id, "Couldn't answer the change. Try again.", (node) => takeSourceChange(node, words, answer));
  const takeGroupSuggestionOf = (id: string, plan: GroupPlan, credit: Record<string, unknown>) =>
    attempt("Couldn't use the suggestion. Try again.", async () => {
      const head = findNode(nodes.current(), id);
      if (!head) return;
      if (plan.words) nodes.record(head.id, await takeSuggestion(rowOf(head), plan.words, credit));
      for (const tile of plan.add) {
        const parent = findNode(nodes.current(), id);
        if (!parent) break;
        const made = await addSentTile(parent, tile, credit);
        nodes.record(made.id, made);
      }
      for (const out of plan.remove) {
        if (!findNode(nodes.current(), out.id)) continue;
        if (out.attachment) {
          const media = mediaOfFile(out.id);
          await dropFile(out.id);
          if (media) await deleteMedia(media);
        } else {
          await dropMadeFiles(out.id);
          await deleteNode(out.id);
          nodes.record(out.id, null);
        }
      }
    }, undefined);
  const setFields = (id: string, fields: Record<string, string | null>) =>
    void writeStep(id, "Couldn't save the fields. Try again.", (node) => setNodeFields(node, fields));
  /** CL-07: the Classification window's Results rows. One change may touch two results (the main one moves), as one step to undo. */
  const setResultMarks = (patches: readonly { id: string; patch: ResultMarksPatch }[]): Promise<void> =>
    attempt(
      "Couldn't save the results. Try again.",
      async () => {
        for (const { id, patch } of patches) {
          const node = findNode(nodes.current(), id);
          if (node) nodes.record(node.id, await setNodeResultMarks(rowOf(node), patch));
        }
      },
      undefined,
    );
  const setColour = (id: string, colour: string | null) => void writeStep(id, "Couldn't save the colour. Try again.", (node) => setNodeColour(node, colour));
  const setBoxTitles = (id: string, titles: Record<string, string>) => writeStep(id, "Couldn't save the box titles. Try again.", (node) => setNodeBoxTitles(node, titles));

  const removeInside = (id: string) => {
    void attempt("Couldn't remove the step. Try again.", async () => {
      await dropMadeFiles(id);
      await deleteNode(id);
      nodes.record(id, null);
    }, undefined);
  };

  const orderAttachmentsOf = (promptId: string, order: readonly string[]) =>
    void writeStep(promptId, "Couldn't move the attachment. Try again.", (node) => orderAttachments(node, order));

  const mediaOfFile = (fileId: string): string | null => {
    const payload = findNode(nodes.current(), fileId)?.payload as Record<string, unknown> | null | undefined;
    return typeof payload?.media_id === "string" ? payload.media_id : null;
  };

  const removeAttachment = (fileId: string, promptId?: string) => {
    const prompt = promptId ? findNode(nodes.current(), promptId) : undefined;
    if (prompt && sentAgainOf(prompt.payload).some((link) => link.node_id === fileId)) {
      void writeStep(promptId as string, "Couldn't remove the attachment. Try again.", (node) => removeSentAgain(node, fileId));
      return;
    }
    removeFile(fileId);
  };

  const removeFile = (fileId: string) =>
    void attempt("Couldn't remove the attachment. Try again.", async () => {
      const media = mediaOfFile(fileId);
      await dropFile(fileId);
      if (media) await deleteMedia(media);
    }, undefined);

  const replaceAttachmentMedia = (fileId: string, media: { id: string; size?: number | null; mime?: string | null }) =>
    attempt("Couldn't save the picture. Try again.", async () => {
      const node = findNode(nodes.current(), fileId);
      if (!node) return false;
      nodes.record(node.id, await setFileMedia(rowOf(node), media));
      return true;
    }, false);

  /** TF-08: name a file `stepId` makes. Resolves the new file's id, or null if it failed. */
  const addMadeFile = (stepId: string, name: string) =>
    attempt("Couldn't add the file. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await writeMadeFile(build, nodes.current(), { stepId, name });
      nodes.record(created.id, created);
      return created.id;
    }, null);

  const addText = (stepId: string, input: TextInput) =>
    attempt("Couldn't add the text. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await writeText(build, nodes.current(), { stepId, ...input });
      nodes.record(created.id, created);
      return created.id;
    }, null);
  const addCommand = (stepId: string, input: CommandInput) =>
    attempt("Couldn't add the command. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await writeCommand(build, nodes.current(), { stepId, ...input });
      nodes.record(created.id, created);
      return created.id;
    }, null);
  const setCommandOf = (id: string, input: CommandInput) => void writeStep(id, "Couldn't save the command. Try again.", (node) => setNodeCommand(node, input));
  const orderPieces = (stepId: string, ids: readonly string[]) =>
    attempt("Couldn't move it. Try again.", async () => {
      for (const row of await writePieceOrder(nodes.current(), stepId, ids)) nodes.record(row.id, row);
      return true;
    }, false);
  const setWritten = (id: string, input: TextInput) => void writeStep(id, "Couldn't save the text. Try again.", (node) => setNodeText(node, input));
  const setFileOf = (id: string, input: FileInput, after?: string | null) =>
    writeVersioned(id, "Couldn't save the file. Try again.", after, (node) => filePayloadOf(input, (node.payload ?? {}) as Record<string, unknown>), (node) => setNodeFile(node, input));

  /** TF-08: take a made file out of the build, and out of the steps that use it. Anything that is not a made file is left alone. */
  const removeMadeFile = (fileId: string) =>
    void attempt("Couldn't remove the file. Try again.", async () => {
      if (makersOf(nodes.current()).has(fileId)) await dropFile(fileId);
    }, undefined);

  const addPiece = (kind: "tool" | "result", name?: string) =>
    attempt(`Couldn't add the ${kind}. Try again.`, async () => {
      const build = await latest.current.ensureBuild();
      const created =
        kind === "tool"
          ? await addTool(build, nodes.current(), { service: name?.trim() || "Untitled tool" })
          : await addResult(build, nodes.current(), { summary: "Untitled result" });
      nodes.record(created.id, created);
      return created.id;
    }, null);

  const addResultOf = (input: ResultInput) =>
    attempt("Couldn't add the result. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await addResultTile(build, nodes.current(), input);
      nodes.record(created.id, created);
      return created.id;
    }, null);

  /** CA-15 P9: one queued write for a tile whose writer is `write`; the id of what it made, or null with the reason said. */
  const addSourceTile = <Input,>(write: (build: string, tree: readonly NodeTree[], input: Input) => Promise<BuildNode>, failure: string) => (input: Input) =>
    attempt(failure, async () => {
      const build = await latest.current.ensureBuild();
      const created = await write(build, nodes.current(), input);
      nodes.record(created.id, created);
      return created.id;
    }, null);
  const addSystemPromptTile = addSourceTile(addSystemPromptStep, "Couldn't add the system prompt. Try again.");
  const addDatasetTile = addSourceTile(addDatasetStep, "Couldn't add the dataset. Try again.");
  const addRepoTile = addSourceTile(addRepoStep, "Couldn't add the repository. Try again.");
  const addRetrievalTile = addSourceTile(addRetrievalStep, "Couldn't add the retrieval. Try again.");

  const addToolTile = (input: ToolTileInput) =>
    attempt("Couldn't add the tool. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await addToolStep(build, nodes.current(), input);
      nodes.record(created.id, created);
      return created.id;
    }, null);

  /** SV-27 P7: Add › Deployment: one queued write through the composer's node writer. */
  const addDeploymentTile = (input: DeploymentTileInput) =>
    attempt(`Couldn't add the ${DEPLOYMENT_KIND_NAME[input.kind].toLowerCase()}. Try again.`, async () => {
      const build = await latest.current.ensureBuild();
      const created = await addDeploymentStep(build, nodes.current(), input);
      nodes.record(created.id, created);
      return created.id;
    }, null);

  /** The build's integration node for each tool, made when there is none yet (CA-02 P5). Runs inside the queue. */
  const toolRefsFor = async (build: string, tools: readonly string[]): Promise<string[]> => {
    const refs: string[] = [];
    for (const tool of tools) {
      const existing = toolNodeFor(nodes.current(), tool);
      if (existing) {
        refs.push(existing);
        continue;
      }
      const created = await addTool(build, nodes.current(), { service: toolName(tool) ?? tool.trim() });
      nodes.record(created.id, created);
      refs.push(created.id);
    }
    return refs;
  };

  /** The setup keys an agent is made with: only the keys given, so an agent made without them is written exactly as before. */
  const agentSetupOf = ({ instructions, harness, builtInCode, models, memory, runs }: AgentInput, toolRefs: readonly string[], session: string | null | undefined) => ({
    ...(instructions ? { instructions } : null),
    ...(harness ? { harness } : builtInCode ? { builtInCode: true } : null),
    ...(models && models.length > 1 ? { models } : null),
    ...(toolRefs.length ? { toolRefs: [...toolRefs] } : null),
    ...(memory?.trim() ? { memory } : null),
    ...(runs ? { runs } : null),
    ...(session ? { session } : null),
  });
  /** SW-07 P2: what the step is for, and when it starts and finishes. */
  const saidOf = ({ purpose, behaviour, counts }: Pick<AgentInput, "purpose" | "behaviour" | "counts">) => ({
    ...(purpose?.trim() ? { purpose: purpose.trim() } : null),
    ...(behaviour ? Object.fromEntries(Object.entries(behaviourPatch(behaviour)).filter(([, value]) => value !== null)) : null),
    ...(counts?.one ? { at_once: 1 } : null),
    ...(counts && counts.limit !== null ? { at_once_limit: counts.limit } : null),
  });
  const answersOf = ({ from, states }: Pick<AgentInput, "from" | "states">) => ({ ...(from && Object.keys(from).length > 0 ? { answer_from: from } : null), ...(states && Object.keys(states).length > 0 ? { answer_state: states } : null) });
  /** CA-13 P6, CA-15 P7: what an agent says beyond its setup, written to the agent itself (the one that leads a team, too). */
  const dressAgent = async (agent: BuildNode, input: AgentInput, own: boolean): Promise<BuildNode> => {
    const { helpers, traceUrl, limits, output, sample, approval, ownMode, builtInTools, file } = input;
    const answers = answersOf(input);
    let made = agent;
    if (helpers?.length || traceUrl) made = await setRuntimeFields(made, { ...(helpers?.length ? { helpers } : null), ...(traceUrl ? { traceUrl } : null) });
    const extras = { ...(limits?.length ? { limits } : null), ...(output?.trim() ? { output } : null), ...(sample?.trim() ? { sample } : null), ...(approval ? { approval_mode: approval } : null), ...(ownMode ? { own_mode: ownMode } : null), ...(builtInTools?.length ? { built_in_tools: builtInTools } : null), ...(file ? { agent_file: file } : null), ...answers, ...(own ? saidOf(input) : null) };
    return Object.keys(extras).length > 0 ? setExtras(made, extras) : made;
  };

  const addAgentOrTeam = (input: AgentInput) =>
    attempt(`Couldn't add the ${input.kind}. Try again.`, async () => {
      const { kind, name, model, harness, tools, session, pattern, parentId } = input;
      const build = await latest.current.ensureBuild();
      const toolRefs = await toolRefsFor(build, tools ?? []);
      const setup = agentSetupOf(input, toolRefs, session);
      if (kind === "agent") {
        // SW-08 P1: an agent added from the Team progression goes inside its team.
        const created = await dressAgent(await addAgent(build, nodes.current(), { name, model, ...(parentId ? { parentId } : null), ...setup }), input, true);
        nodes.record(created.id, created);
        noteTool(build, harness);
        return created.id;
      }
      const { team, agent } = await addTeam(build, nodes.current(), { name, model, ...setup });
      await dressAgent(agent, input, false);
      const teamExtras = { ...(pattern ? { pattern } : null), ...saidOf(input) };
      const made = Object.keys(teamExtras).length > 0 ? await setExtras(team, teamExtras) : team;
      noteTool(build, harness);
      nodes.record(made.id, made);
      return made.id;
    }, null);

  /** SW-08 P1: Add › Agent › Multi-agent team: the team and its first agent, then each agent inside it, then the team's own answers. */
  const addTeamOf = ({ name, purpose, instructions, agents, pattern, work, workspace, behaviour, from, states, session }: TeamInput) =>
    attempt("Couldn't add the team. Try again.", async () => {
      const [first, ...others] = agents;
      if (!first) return null;
      const build = await latest.current.ensureBuild();
      const firstRefs = await toolRefsFor(build, first.tools ?? []);
      const { team, agent } = await addTeam(build, nodes.current(), { name, model: first.model, agentName: first.name, ...agentSetupOf(first, firstRefs, session) });
      const teamExtras = {
        ...(pattern ? { pattern } : null),
        ...(instructions?.trim() ? { system_prompt: instructions.trim() } : null),
        ...(workspace ? { workspace } : null),
        ...saidOf({ purpose, behaviour }),
        ...answersOf({ from, states }),
      };
      const made = Object.keys(teamExtras).length > 0 ? await setExtras(team, teamExtras) : team;
      nodes.record(made.id, made);
      const dressed = await dressAgent(agent, first, true);
      nodes.record(dressed.id, dressed);
      noteTool(build, first.harness);
      const ids = new Map(first.key ? [[first.key, dressed.id]] : []);
      for (const other of others) {
        const refs = await toolRefsFor(build, other.tools ?? []);
        const placed = await dressAgent(await addAgent(build, nodes.current(), { name: other.name, model: other.model, parentId: made.id, ...agentSetupOf(other, refs, null) }), other, true);
        nodes.record(placed.id, placed);
        noteTool(build, other.harness);
        if (other.key) ids.set(other.key, placed.id);
      }
      // AG-08: how they worked together, once every agent its sentences name is there.
      const said = work ? workPatch(swapAgents(work, (id) => ids.get(id) ?? id)) : {};
      const there = findNode(nodes.current(), made.id);
      if (Object.keys(said).length > 0) nodes.record(made.id, await setExtras(there ? rowOf(there) : made, said, nodes.current()));
      return made.id;
    }, null);

  /** AG-08: agents added in the Team window, one after another, then what the team says that names them. Each is its own write, so
      one never waits for the queue it is in. */
  const addTeamAgentsOf = async (teamId: string, agents: TeamInput["agents"], work: Partial<TeamWork> | null): Promise<void> => {
    const ids = new Map<string, string>();
    for (const agent of agents) {
      const id = await addAgentOrTeam({ ...agent, kind: "agent", parentId: teamId });
      if (id && agent.key) ids.set(agent.key, id);
    }
    if (!work) return;
    await writeStep(teamId, "Couldn't save how they worked together. Try again.", (team) => {
      // An agent that could not be added leaves its sentences out: nothing points at nobody.
      const members = agentsOfTeam(nodes.current(), teamId).map((agent) => agent.id);
      return setExtras(team, withoutGone(swapAgents(work, (id) => ids.get(id) ?? id) as Record<string, unknown>, members), nodes.current());
    });
  };

  /** CA-13 P2: Add › Decision. */
  const addDecisionTile = (input: DecisionInput) =>
    attempt("Couldn't add the decision. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await addDecision(build, nodes.current(), input);
      nodes.record(created.id, created);
      return created.id;
    }, null);

  const setDecisionOf = (id: string, input: DecisionInput) => void writeStep(id, "Couldn't save the decision. Try again.", (node) => setDecision(node, input));
  const setRunsWhenOf = (id: string, steps: readonly Step[], runsWhen: RunsWhen | null) =>
    void writeStep(id, "Couldn't change the trigger. Try again.", (node) => setRunsWhen(node, steps, runsWhen));

  const setRuntimeOf = (id: string, patch: RuntimePatch) => void writeStep(id, "Couldn't save the runtime. Try again.", (node) => setRuntimeFields(node, patch));

  const addAgentTo = (teamId: string, model: string) =>
    attempt("Couldn't add the agent. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      return (await addAgent(build, nodes.current(), { model, parentId: teamId })).id;
    }, null);

  const addPromptTo = (agentId: string, text: string) =>
    attempt("Couldn't add the prompt. Try again.", async () => {
      const agent = findNode(nodes.current(), agentId);
      if (!agent) return false;
      await addAgentPrompt(rowOf(agent), nodes.current(), text);
      return true;
    }, false);

  const setAgent = (id: string, { model, harness, builtInCode, models, tools, memory }: AgentSetupInput) =>
    void attempt("Couldn't save the agent. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const toolRefs = await toolRefsFor(build, tools ?? []);
      const node = findNode(nodes.current(), id);
      if (!node) return;
      nodes.record(node.id, await setAgentSetup(rowOf(node), { model, harness: harness ?? null, builtInCode: !harness && builtInCode === true, models: models ?? [], toolRefs, ...(memory !== undefined ? { memory } : null) }));
      noteTool(build, harness);
    }, undefined);

  /** AG-01: the last write of a save that changed an agent's setup: the setup it had is kept when it matters. Resolves with the version kept. */
  const keepVersion = (id: string, before: unknown, changedIn: string | null): Promise<number | null> =>
    attempt("Couldn't keep the version before this one. Try again.", async () => {
      const node = findNode(nodes.current(), id);
      if (!node) return null;
      const kept = versionOf(node.payload);
      const rows = await keepAgentVersion(rowOf(node), nodes.current(), before, changedIn);
      for (const row of rows) nodes.record(row.id, row);
      return rows.length > 0 ? kept : null;
    }, null);
  const removeVersion = (id: string, version: number) =>
    writeStep(id, "Couldn't remove the version. Try again.", (node) => setExtras(node, { previous: previousWithout(node.payload, version) }, nodes.current()));

  const setInstructionsOf = (agentId: string, text: string) =>
    void writeStep(agentId, "Couldn't save the instructions. Try again.", (node) => setInstructions(node, text));

  const addManual = ({ tool, text, where, lines, file, afterId, session, gate, who, outcome, command, uses }: { /** LP-03: what it brought together. */ uses?: readonly Use[]; command?: CommandInput; tool?: string; text?: string; where?: ManualWhere | null; lines?: readonly string[]; file: File | null; afterId: string | null; session?: string | null; gate?: object; who?: object; outcome?: object }) =>
    attempt("Couldn't add the manual step. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      let mediaId: string | undefined;
      if (file) mediaId = (await uploadMedia({ buildId: build, file })).id;
      // `addManualStep` places it last; then it moves straight after the selected step.
      const placed = await addManualStep(build, nodes.current(), { tool, text, where, lines, media_id: mediaId, session, gate, command, uses });
      // SW-08 P2: who did it and what came of it, written beside the keys it was made with, only when said.
      const answers = { ...(who ? { who } : null), ...(outcome ? { outcome } : null) };
      const created = Object.keys(answers).length > 0 ? await setExtras(placed, answers) : placed;
      nodes.record(created.id, created);
      if (where?.kind === "app" && where.name) noteTool(build, where.name);
      else if (tool) noteTool(build, tool);
      if (afterId) {
        for (const step of await placeStepAfter(build, nodes.current(), created.id, afterId)) {
          const node = findTop(nodes.current(), step.id);
          if (node) nodes.record(node.id, { ...rowOf(node), position: step.position });
        }
      }
      return created.id;
    }, null);

  const addCodeSteps = ({ steps, tool, model, session, place, together, languageSet, extras, part }: CodeStepsInput) =>
    attempt((cause) => (cause instanceof Error && /100,000/.test(cause.message) ? "Code: 100,000 characters max" : "Couldn't add the code. Try again."), async () => {
      const build = await latest.current.ensureBuild();
      let first: string | null = null;
      for (const step of steps) {
        // WD-12 (Decisions 18, 25): where it goes decides how it is written. A code prompt is a step; several files kept together are
        // that step's tiles; sent code sits in its prompt, made code is its output, written code sits in a manual step.
        const { parentId, madeBy: made } = codeWriteFor(place, together, first);
        const created = await addCode(build, nodes.current(), { ...step, tool, model, session, ...(parentId ? { parentId } : null), ...(made ? { madeBy: made } : null), ...(languageSet ? { languageSet } : null), ...(first === null && extras ? { extras } : null), ...(first === null && part ? { part } : null) });
        nodes.record(created.id, created);
        first ??= created.id;
      }
      if (first) noteTool(build, tool);
      return first;
    }, null);

  const addCheckStep = (input: CheckInput) =>
    attempt(
      (cause) => {
        // A refusal is said in its own plain words (G4: through the one mapper); anything else, once.
        return screenError(cause, "Couldn't add the check. Try again.", false);
      },
      async () => {
        const build = await latest.current.ensureBuild();
        const created = await addCheck(build, nodes.current(), input);
        nodes.record(created.id, created);
        return created.id;
      },
      null,
    );

  const claimSession = (stepIds: readonly string[], meta: SessionMeta) =>
    attempt("Couldn't save the session. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const key = newSessionKey();
      await setSessionMeta(build, key, meta);
      for (const id of stepIds) {
        const node = findTop(nodes.current(), id);
        if (node) nodes.record(node.id, await setStepSession(rowOf(node), key));
      }
      await queryClient.invalidateQueries({ queryKey: composeBuildQueryKey(build) });
      return key;
    }, null);

  /** SW-04a: a file the reader could not place, settled: sent with a step or left as its own; it leaves "Not sent with a step". */
  const settleFile = (id: string) => writeStep(id, "Couldn't move the file. Try again.", (node) => placeFile(node));
  const placeInStepOf = (id: string, stepId: string) => writeStep(id, "Couldn't move it into the step. Try again.", (node) => placeInStep(node, nodes.current(), stepId));
  const keepOwnStep = (id: string) => writeStep(id, "Couldn't keep it as its own step. Try again.", (node) => keepAsOwnStep(node));
  /** SW-05a Part 1: the drop menu's "Add to Session 2 setup", once the tile is at the top. */
  const makeSetup = (id: string, session: string, kind: Parameters<typeof makeSetupOf>[2]) => writeStep(id, "Couldn't add it to the setup. Try again.", (node) => makeSetupOf(node, session, kind));

  const setSessionOf = (id: string, session: string | null) =>
    void writeStep(id, "Couldn't move the step. Try again.", (node) => setStepSession(node, session));

  const nest = (id: string, parentId: string | null, index: number) =>
    attempt(
      (cause) => {
        // A refusal is one of the guards' own sentences; anything else is said once.
        const said = cause instanceof Error ? Object.values(NEST_COPY).find((line) => cause.message.includes(line)) : undefined;
        return said ?? "Couldn't move the step. Try again.";
      },
      async () => {
        const build = latest.current.buildId;
        if (!build) return false;
        const moved = findNode(nodes.current(), id);
        for (const move of await nestStep(build, nodes.current(), id, parentId, index)) {
          const node = findNode(nodes.current(), move.id);
          if (node) nodes.record(node.id, { ...rowOf(node), parent_id: move.parent_id, position: move.position });
        }
        const settled = parentId && moved?.parent_id !== parentId ? await settleSubagent(nodes.current(), id) : null;
        if (settled) nodes.record(settled.id, settled);
        // RT-05: a Tool tile moved in or out of a step joins or leaves that step's own route.
        if (moved?.type === TOOL_TYPE && moved.parent_id !== parentId) {
          const from = moved.parent_id ? findNode(nodes.current(), moved.parent_id) : null;
          if (from && !usesOf(from).some((use) => use.node_id === id)) nodes.record(from.id, await dropRouteRefs(rowOf(from), new Set([id])));
          const to = parentId ? findNode(nodes.current(), parentId) : null;
          if (to) nodes.record(to.id, await addRouteTool(rowOf(to), id));
        }
        return true;
      },
      false,
    );

  const keepSentWith = ({ stepId, source, language, filename }: CodeSuggestion) =>
    void attempt("Couldn't keep the step inside. Try again.", async () => {
      const build = latest.current.buildId;
      if (!build) return;
      const created = await addCode(build, nodes.current(), { source, language, filename, parentId: stepId });
      nodes.record(created.id, created);
    }, undefined);
  const ignoreSentWith = (stepId: string, key: string) => void writeStep(stepId, "Suggestion not ignored", (node) => dismissSentWith(node, key));

  /** RT-06: a subagent inside the step that started it. */
  const addSubagentTo = (parentId: string, input: SubagentInput) =>
    attempt("Couldn't add the subagent. Try again.", async () => {
      const build = await latest.current.ensureBuild();
      const created = await addSubagent(build, nodes.current(), parentId, input);
      nodes.record(created.id, created);
      return created.id;
    }, null);

  const setConnection = (id: string, connection: ToolConnection | null, runsAt: ToolRunsAt | null, parts?: ConnectionParts) =>
    void writeStep(id, "Couldn't save the connection. Try again.", (node) => setToolConnection(node, connection, runsAt, parts));

  const setManual = (id: string, fields: { tool?: string; text?: string; media_id?: string | null; where?: ManualWhere | null; lines?: readonly string[] }) =>
    void writeStep(id, "Couldn't save the manual step. Try again.", async (node) => {
      const saved = await setManualFields(node, fields);
      noteTool(latest.current.buildId, fields.tool);
      return saved;
    });

  const setManualPicture = (id: string, file: File) =>
    attempt(`Couldn't add ${file.name}. Try again.`, async () => {
      if (mediaKindFor(file.type) !== "image" || file.size > MEDIA_MAX_BYTES) throw new Error("not a picture that can be added");
      const build = await latest.current.ensureBuild();
      const media = await uploadMedia({ buildId: build, file });
      const node = findNode(nodes.current(), id);
      if (node) nodes.record(node.id, await setManualFields(rowOf(node), { media_id: media.id }));
      return true;
    }, false);

  const rows = useMemo<ComposePromptRow[]>(() => {
    const prompts = promptNodes(nodes.tree);
    const numberOf = importNumbers(prompts, sessions);
    const saved = prompts
      .map((node) => ({ node, key: aliasOf.current.get(node.id) ?? node.id }))
      .filter(({ key }) => !hidden.has(key))
      .map(({ node, key }) => ({ key, text: texts[key] ?? promptText(node), source: promptSourceLine(node, sessions, numberOf), saved: true }));
    const local = drafts
      .filter((key) => !hidden.has(key))
      .map((key) => ({ key, text: texts[key] ?? "", source: "Written by you", saved: false }));
    return [...saved, ...local];
  }, [nodes.tree, hidden, texts, drafts, sessions]);

  return { setDefines, addText, addCommand, setCommand: setCommandOf, orderPieces, placeInStep: placeInStepOf, setWritten, setFileOf, setTried: setTriedOf, rows, focus, setText, move, remove, write, add, drop, isAdded, relabel, flush, addNow, rename, setChanges, setReply, setReplyKind: setReplyKindOf, setExtras: setExtrasOf, setTextOf, setCheckRuns: setCheckRunsOf, setCheckCases: setCasesOf, setCheckText: setCheckTextOf, setCodeSource: setCodeSourceOf, setModelRun: setModelRunOf, setAgentNotes: setAgentNotesOf, setNote: setNoteOf, accept, dismiss, removeUse: removeUseFrom, setRuns: setRunsOf, setModel: setModelOf, takeSuggestion: takeSuggestionOf, setFields, setResultMarks, setColour, setBoxTitles, removeInside, orderAttachments: orderAttachmentsOf, removeAttachment, replaceAttachmentMedia, addMadeFile, removeMadeFile, addPiece, addResultOf, addToolTile, addDeploymentTile, setDeployment, addSystemPromptTile, addDatasetTile, addRepoTile, addRetrievalTile, addAgentOrTeam, addTeamOf, addTeamAgentsOf, addDecisionTile, setDecision: setDecisionOf, setRuntime: setRuntimeOf, setRunsWhen: setRunsWhenOf, setAgent, keepVersion, removeVersion, addNote, addAgentTo, addSubagentTo, addPromptTo, setInstructions: setInstructionsOf, addManual, setManual, setManualPicture, addCodeSteps, addCheckStep, claimSession, setSessionOf, nest, settleFile, keepOwnStep, makeSetup, keepSentWith, ignoreSentWith, setConnection, takeGroupSuggestion: takeGroupSuggestionOf, takeSourceChange: takeSourceChangeOf };
}
