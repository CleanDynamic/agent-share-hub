/* UI-P66 — what is selected, as the Details panel's view of it.

   PURE. `selectedId` is whatever the List, the Sources panel or a chip handed
   to `onSelect`: a step's id, a session's key, or the id of a file, a tool or
   a result. Nothing is guessed: a field the build does not hold is left out,
   and a title the maker did not type stays the default. */

import { labelOf } from "@/lib/build/customEntry";
import { sessionReachOf, teamBehaviourOf } from "@/lib/build/agentPanel";
import { promptNodes, promptOrigin } from "@/lib/build/composePrompts";
import { codeVersionsOf } from "@/lib/build/codeVersions";
import type { BuildLink } from "@/lib/build/buildLinks";
import { sessionsToBringTogether } from "@/lib/build/joins";
import { branchNamesOf } from "@/lib/build/sessionBranches";
import { EDGES_COPY, kindOfPiece, usersOf, type EdgeContext } from "@/lib/build/stepEdges";
import { groupOutputs, parentNumberOf, stepGroupsOf, STEP_GROUP_COPY, type GroupOutput } from "@/lib/build/stepGroups";
import {
  CODE_TYPE,
  FILE_TYPE,
  groupKey,
  groupKind,
  groupOfStep,
  isCountedPrompt,
  shownGroups,
  CODE_PROMPT_NAME,
  isMakerUnknown,
  makersOf,
  RESULT_TYPE,
  COMMAND_TYPE,
  stepLabel,
  TEXT_TYPE,
  stepTitle,
  isUntitled,
  untitledWords,
  TOOL_TYPE,
  toolConnectionOf,
  toolsUsedOf,
  trainedModelOf,
  type SessionGroup,
  type Step,
} from "@/lib/build/graph";
import { COMMAND_COPY } from "@/lib/build/commandFacts";
import { TEXT_COPY } from "@/lib/build/textFacts";
import { listedIn } from "@/lib/build/triedWith";
import { refKindOf } from "@/lib/build/postRefs";
import { valueSourceOf } from "@/lib/build/valueSource";
import type { SessionPrompt } from "@/lib/build/sessions";
import type { NodeTree } from "@/lib/build/types";
import { modelLabel } from "@/lib/models/registry";
import { asksHowRun, modelRunLine } from "@/lib/build/modelRun";
import { runHostsOf } from "@/lib/build/deployment";
import { toolFor } from "@/lib/tools/registry";

import {
  fileSize,
  goesIntoRows,
  inputOptions,
  insideCounts,
  makesRows,
  sessionNumberOf,
  textLabel,
  inputRows,
  usedBy,
  type ChecklistRow,
  type InputOption,
  type InputPieces,
  type NamedPiece,
} from "./detailsModel";
import { readsOutsideContent } from "@/lib/build/outsideContent";
import { isSetupPayload, SETUP_KIND_LABEL, setupItemsOf, setupOfNode } from "@/lib/build/setup";
import { runtimeViewOf } from "./runtimeView";
import { draftFromFacts } from "@/lib/build/decisionDraft";
import { evalChoicesOf } from "@/lib/build/comparison";
import { testsChoicesOf } from "@/lib/build/placement";
import type { RetrievalView, AgentView, CheckView, DatasetView, DecisionView, CodeView, DetailsView, FileView, MadePieceView, ManualView, PromptView, RepoView, ResultView, SessionView, SystemPromptView, ToolView } from "./DetailsPanel";
import { lineCount } from "./codeModel";
import { codeInsideOf, earlierChoicesOf, manualCodeOf } from "@/lib/build/codeInside";
import type { RouteBuild } from "@/lib/build/route";
import { modelsLineOf, routeFactsOf, routeRowsOf } from "@/lib/build/routeView";
import type { BuildFacts } from "@/lib/build/tileSections";
import { shortDate, type SourceFile, type SourceSession } from "./sourcesModel";

export interface MediaFacts {
  name: string | null;
  bytes: number | null;
}

export interface ViewContext {
  selectedId: string | null;
  steps: readonly Step[];
  groups: readonly SessionGroup[];
  tree: readonly NodeTree[];
  sources: readonly SourceSession[];
  sourceFiles: readonly SourceFile[];
  /** A session's prompts once read, and whether reading them failed. */
  promptsState: (sessionId: string) => { prompts: readonly SessionPrompt[] | undefined; error: boolean };
  intoResult: ReadonlySet<string>;
  /** What is known of a stored file, by media id. */
  media: (mediaId: string) => MediaFacts | undefined;
  /** TR-10 Part 3: what each step brought back, by its id, and the numbers when the page was opened. */
  outputs?: Readonly<Record<string, readonly GroupOutput[]>>;
  opened?: ReadonlyMap<string, string> | null;
}

/** Every step, and (CA-04 P2) every tile sent with one, parents first. */
const noteOf = (tree: readonly NodeTree[], id: string): string | null => findNode(tree, id)?.note?.trim() || null;
const flatten = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatten(step.children), ...flatten(step.sentWith ?? [])]);

/** CA-04 P2: what a tile inside another says in its eyebrow. */
// TR-02: a tile inside a step says the step it is in: "Step 2".
const insideOf = (step: Step) => (step.inside ? { sentWithLine: parentNumberOf(step.number) ? STEP_GROUP_COPY.partOf(parentNumberOf(step.number) as string) : step.inside.label } : null);

/** A node at any depth. */
const findNode = (tree: readonly NodeTree[], id: string): NodeTree | null => {
  for (const node of tree) {
    if (node.id === id) return node;
    const inner = node.children?.length ? findNode(node.children, id) : null;
    if (inner) return inner;
  }
  return null;
};

const payloadOf = (node: Pick<NodeTree, "payload">): Record<string, unknown> =>
  node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {};

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** The build's files and tools as the pieces a step may use. */
export function pieces(tree: readonly NodeTree[], files: readonly SourceFile[], more: readonly NamedPiece[] = []): { files: NamedPiece[]; tools: NamedPiece[]; byId: Record<string, NamedPiece> } {
  const notes = new Map(files.map((file) => [file.id, file.note]));
  const fileRows: NamedPiece[] = [];
  const toolRows: NamedPiece[] = [];
  for (const node of tree) {
    // CA-04 P4: a session's setup is not a file or a tool a step uses.
    if (node.parent_id !== null || isSetupPayload(node.payload)) continue;
    const payload = payloadOf(node);
    if (node.type === FILE_TYPE) fileRows.push({ id: node.id, name: text(payload.title) || "Untitled file", note: `File · ${notes.get(node.id) ?? "added by you"}` });
    if (node.type === TOOL_TYPE) toolRows.push({ id: node.id, name: text(labelOf(payload.service)) || "Untitled tool", note: "Tool" });
  }
  const byId: Record<string, NamedPiece> = {};
  for (const piece of [...fileRows, ...toolRows, ...more]) byId[piece.id] = piece;
  return { files: fileRows, tools: toolRows, byId };
}

/** TR-04: what an input may name: the build's files and tools, every piece a step made, and each session's branch. */
function piecesOf(ctx: ViewContext): ReturnType<typeof pieces> {
  const made = Object.values(heldBy(ctx).outputs).flat().map((piece): NamedPiece => ({ id: piece.id, name: piece.name, note: [piece.number, piece.eyebrow?.split(" · ")[0]].filter(Boolean).join(" · ") }));
  const branches = Object.entries(branchNamesOf(ctx.groups)).map(([id, name]): NamedPiece => ({ id, name, note: EDGES_COPY.branch }));
  return pieces(ctx.tree, ctx.sourceFiles as SourceFile[], [...made, ...branches]);
}

const held = new WeakMap<readonly NodeTree[], InputPieces>();
/** TR-04: every piece the build's steps made, numbered, and which are versions of one file. Read once per tree. */
function heldBy(ctx: Pick<ViewContext, "steps" | "tree">): InputPieces {
  const known = held.get(ctx.tree);
  if (known) return known;
  const read: InputPieces = { outputs: groupOutputs(stepGroupsOf(ctx.steps, ctx.tree)), firstVersionOf: (id) => codeVersionsOf(ctx.tree, id).versions[0]?.id ?? id };
  held.set(ctx.tree, read);
  return read;
}

/**
 * LP-03 (picture 21): what a manual step about to be added after `afterId` can bring together: each session's branch and pieces, and a
 * step's own result where it made none. Empty unless more than one session has something: then there is nothing to bring together.
 * The sessions are in the order of `sessionsToBringTogether`, here only: a step's own inputs are picked from sessions in build order.
 * `session` is the one the step is added to, by key; left out, it is the one of the step before.
 */
export function bringTogetherOptions(ctx: Pick<ViewContext, "steps" | "groups" | "tree">, afterId: string | null, { session, links = [] }: { session?: string | null; links?: readonly BuildLink[] } = {}): InputOption[] {
  const held = heldBy(ctx);
  const at = afterId ? ctx.steps.findIndex((step) => step.id === afterId) + 1 : ctx.steps.length;
  const added = { id: "new-manual-step", number: "", kind: "manual", title: null, defaultTitle: "", text: "", uses: [], children: [] } as unknown as Step;
  const steps = [...ctx.steps.slice(0, at), added, ...ctx.steps.slice(at)];
  const options = inputOptions(added, steps, ctx.groups, [], [], makersOf(ctx.tree), held).filter((option) => option.group && !(option.use.kind === "output" && held.outputs[option.use.node_id]?.length));
  if (new Set(options.map((option) => option.group?.order)).size < 2) return [];
  const before = at > 0 ? ctx.steps[at - 1] : undefined;
  const home = ctx.groups.find((group) => groupKey(group) === session) ?? (before && groupOfStep(ctx.groups, before));
  const listed = sessionsToBringTogether(home, { steps: ctx.steps, groups: ctx.groups, names: branchNamesOf(ctx.groups), outputs: held.outputs }, links).map((group) => group.number);
  return options
    .map((option) => ({ ...option, ...(option.group ? { group: { ...option.group, order: listed.indexOf(option.group.order) } } : null) }))
    .sort((a, b) => (a.group?.order ?? 0) - (b.group?.order ?? 0));
}

const routeBuildOf = (ctx: ViewContext, all: ReturnType<typeof pieces>): RouteBuild => ({ steps: ctx.steps, groups: ctx.groups, names: Object.fromEntries(Object.values(all.byId).map((piece) => [piece.id, piece.name])) });

function promptView(step: Step, ctx: ViewContext, all: ReturnType<typeof pieces>): PromptView {
  const instructions = step.id.endsWith(":instructions");
  const group = groupOfStep(ctx.groups, step);
  const number = sessionNumberOf(step, ctx.groups);
  const tool = group?.tool ?? step.tool;
  const typed = !step.sessionId && !instructions;
  // CA-04 P1: a prompt typed into a session (one made here, or an imported one) reads as that session's.
  const inSession = Boolean(group) && groupKind(group as SessionGroup) !== "legacy";
  const model = step.model ? modelLabel(step.model) : null;
  // RT-08: its route, and every model it used, as the session's line names them.
  const facts = instructions ? null : routeFactsOf(step, routeBuildOf(ctx, all));
  const main = model ?? (inSession ? facts?.model : null) ?? null;
  const when = inSession && group ? shortDate(group.startedAt) : "";
  // SV-27 P4: the build's Host tiles, for Where and the line's GPUs.
  const hosts = runHostsOf(ctx.tree);
  const runHost = step.modelRun?.host ? (hosts.find((entry) => entry.id === step.modelRun?.host) ?? null) : null;
  return {
    kind: "prompt",
    ...insideOf(step),
    id: step.id,
    number: step.number,
    title: step.title,
    defaultTitle: step.defaultTitle,
    editable: !instructions,
    ...(instructions ? null : { place: [stepLabel(step.number), step.usedVersion].filter(Boolean).join(" · ") }),
    sessionLine: instructions ? "Instructions" : typed && !inSession ? (tool ?? "Prompt") : [number ? `Session ${number}` : "Session", tool].filter(Boolean).join(" · "),
    detailLine: instructions ? "" : [facts ? modelsLineOf(facts, main ? modelRunLine(main, step.modelRun, { host: runHost }) : null) : null, when].filter(Boolean).join(" · "),
    typed,
    model,
    ...(facts ? { route: routeRowsOf(facts) } : null),
    // CA-02 P8: the tool a typed prompt names, as saved, for its model menu and the note on a pair that breaks the rules.
    ...(typed ? { tool: step.tool } : null),
    text: step.text,
    words: step.words,
    ...(step.changes ? { changes: step.changes } : null),
    // CA-05 P8: asked of a prompt whose model runs on the maker's computer or has open weights.
    ...(!instructions && asksHowRun(tool, step.model) ? { modelRun: { run: step.modelRun ?? null, ...(hosts.length > 0 ? { hosts } : null) } } : null),
    uses: instructions ? [] : inputRows(step, ctx.steps, ctx.groups, all.byId),
    options: instructions ? [] : inputOptions(step, ctx.steps, ctx.groups, all.files, all.tools, makersOf(ctx.tree), heldBy(ctx)),
    goesInto: instructions ? [] : goesIntoRows(ctx.steps, step.id, ctx.intoResult),
    makes: instructions ? [] : makesRows(step.id, ctx.tree),
  };
}

/** "Team 3 · Copy team" for the team an agent sits in; null for anything at the top level. */
function parentLine(id: string, steps: readonly Step[]): string | null {
  const team = steps.find((candidate) => candidate.kind === "team" && candidate.children.some((child) => child.id === id));
  return team ? `Team ${team.number} · ${stepTitle(team)}` : null;
}

function manualView(step: Step, ctx: ViewContext, all: ReturnType<typeof pieces>): ManualView {
  const facts = step.mediaId ? ctx.media(step.mediaId) : undefined;
  return {
    kind: "manual",
    ...insideOf(step),
    id: step.id,
    number: step.number,
    title: step.title,
    defaultTitle: step.defaultTitle,
    tool: step.tool ?? "",
    ...(step.where ? { where: step.where } : null),
    text: step.text,
    picture: step.mediaId ? { id: step.mediaId, name: facts?.name ?? "Picture" } : null,
    ...(step.gate ? { gate: step.gate, steps: ctx.steps } : null),
    uses: inputRows(step, ctx.steps, ctx.groups, all.byId),
    options: inputOptions(step, ctx.steps, ctx.groups, all.files, all.tools, makersOf(ctx.tree), heldBy(ctx)),
    goesInto: goesIntoRows(ctx.steps, step.id, ctx.intoResult),
    makes: makesRows(step.id, ctx.tree),
    ...(step.kind === "manual" && manualCodeOf(ctx.tree, step.id).length > 0 ? { code: manualCodeOf(ctx.tree, step.id) } : null),
  };
}

function codeView(step: Step, ctx: ViewContext, all: ReturnType<typeof pieces>): CodeView {
  return {
    kind: "code",
    ...insideOf(step),
    id: step.id,
    number: step.number,
    title: step.title,
    defaultTitle: step.defaultTitle,
    language: step.language ?? null,
    filename: step.filename ?? null,
    source: step.text,
    lines: lineCount(step.text),
    tool: step.tool,
    model: step.model ? modelLabel(step.model) : null,
    uses: inputRows(step, ctx.steps, ctx.groups, all.byId),
    options: inputOptions(step, ctx.steps, ctx.groups, all.files, all.tools, makersOf(ctx.tree), heldBy(ctx)),
    goesInto: goesIntoRows(ctx.steps, step.id, ctx.intoResult),
    makes: makesRows(step.id, ctx.tree),
    ...(codeInsideOf(ctx.tree, step.id) ? { inside: codeInsideOf(ctx.tree, step.id) as NonNullable<ReturnType<typeof codeInsideOf>>, earlierChoices: earlierChoicesOf(ctx.tree, step.id) } : null),
  };
}

/** WD-13 Part 2: code a step made is its output, not a step: it opens as the code it is. */
function madeCodeView(node: NodeTree, ctx: ViewContext): CodeView | null {
  const inside = codeInsideOf(ctx.tree, node.id);
  const loose = isMakerUnknown(node, makersOf(ctx.tree));
  if (!loose && inside?.role !== "made") return null;
  const payload = payloadOf(node);
  const source = typeof payload.source === "string" ? payload.source : "";
  return {
    kind: "code",
    id: node.id,
    number: loose ? "" : (inside?.number ?? ""),
    title: node.title,
    defaultTitle: inside?.name ?? CODE_PROMPT_NAME,
    language: typeof payload.language === "string" ? payload.language : null,
    filename: typeof payload.filename === "string" ? payload.filename : null,
    source,
    lines: lineCount(source),
    tool: null,
    model: null,
    uses: [],
    options: [],
    goesInto: [],
    makes: [],
    ...(inside && !loose ? { inside } : null),
    earlierChoices: earlierChoicesOf(ctx.tree, node.id),
  };
}

/** CA-03 P5: a check: what it tested, what counts as passing, when it failed, and its runs. */
function checkView(step: Step, ctx: ViewContext, all: ReturnType<typeof pieces>): CheckView {
  return {
    kind: "check",
    ...insideOf(step),
    id: step.id,
    number: step.number,
    title: step.title,
    defaultTitle: step.defaultTitle,
    ...(step.usedVersion ? { usedVersion: step.usedVersion } : null),
    check: step.check ?? { tested: step.text, passing: "", onFail: null, passed: null, total: null, runAt: null },
    evalChoices: evalChoicesOf(ctx.steps, step.uses.find((use) => use.kind === "output")?.node_id),
    // SW-08 P3: what it can say it tested, with the build's numbers; never itself.
    testsChoices: testsChoicesOf(ctx.tree, ctx.groups, ctx.steps).filter((choice) => choice.value !== step.id),
    uses: inputRows(step, ctx.steps, ctx.groups, all.byId),
    options: inputOptions(step, ctx.steps, ctx.groups, all.files, all.tools, makersOf(ctx.tree), heldBy(ctx)),
    goesInto: goesIntoRows(ctx.steps, step.id, ctx.intoResult),
  };
}

/** SW-07 P2: the session's approvals, as an agent's window opens on them. */
const sessionApprovalOf = (group: SessionGroup | undefined): Pick<AgentView, "sessionApproval"> | null =>
  group?.extras?.approval_mode ? { sessionApproval: { number: group.number, mode: group.extras.approval_mode, harness: group.tool } } : null;

function agentView(step: Step, ctx: ViewContext, all: ReturnType<typeof pieces>): AgentView {
  // AG-07: what it ran in and on, its own or its session's, for the panel's Setup.
  const ran = step.kind === "agent" ? routeRowsOf(routeFactsOf(step, routeBuildOf(ctx, all))) : undefined;
  return {
    kind: step.kind === "team" ? "team" : "agent",
    ...insideOf(step),
    id: step.id,
    number: step.number,
    name: step.title,
    defaultName: step.defaultTitle,
    model: step.model ? modelLabel(step.model) : null,
    ...(step.kind === "agent" && !step.subagent ? { version: step.version ?? 1 } : null),
    ...(step.subagent || (step.kind === "agent" && step.route?.length) ? { route: ran } : null),
    ...(ran ? { ran } : null),
    ...(step.modelRun ? { modelRun: step.modelRun } : null),
    ...(runHostsOf(ctx.tree).length > 0 ? { runHosts: runHostsOf(ctx.tree) } : null),
    // SV-27: the build's tiles, for the agent's deployment fields, worked out in their own chunk when its window opens.
    deploymentTree: ctx.tree,
    ...(step.kind === "agent" && noteOf(ctx.tree, step.id) ? { note: noteOf(ctx.tree, step.id) as string } : null),
    ...(step.kind === "agent" && step.memoryTidy ? { memoryTidy: step.memoryTidy } : null),
    ...(step.kind === "agent" && step.changesEachRound ? { changesEachRound: step.changesEachRound } : null),
    runs: step.runs,
    uses: inputRows(step, ctx.steps, ctx.groups, all.byId),
    options: inputOptions(step, ctx.steps, ctx.groups, all.files, all.tools, makersOf(ctx.tree), heldBy(ctx)),
    goesInto: goesIntoRows(ctx.steps, step.id, ctx.intoResult),
    inside: insideCounts(step),
    ...(groupOfStep(ctx.groups, step)?.goal ? { sessionGoal: true } : null),
    // SW-07 P2, P3: what it follows until it changes it: its session's approvals, and (inside a team) the team's answers.
    ...sessionApprovalOf(groupOfStep(ctx.groups, step)),
    sessionReach: sessionReachOf(groupOfStep(ctx.groups, step)),
    teamBehaviour: teamBehaviourOf(step, ctx.steps, ctx.tree),
    // SV-28 P1: a team's instructions are its own (`payload.system_prompt`).
    instructions: step.kind === "agent" ? step.text : (step.teamInstructions ?? ""),
    parent: parentLine(step.id, ctx.steps),
    // CA-02 P5: what it ran in, its models and its tools, as the setup controls hold them.
    ...(step.kind === "agent"
      ? {
          setup: {
            harness: step.harness ?? null,
            ...(step.builtInCode ? { builtInCode: true } : null),
            models: step.models && step.models.length > 1 ? step.models.map((row) => ({ ...row })) : [{ model: step.model, role: "main" }],
            tools: (step.toolRefs ?? []).map((ref) => all.byId[ref]?.name).filter((name): name is string => Boolean(name)),
            ...(step.memory ? { memory: step.memory } : null),
          },
          // CA-03 P7: the tools it can use that read content it doesn't control.
          outside: readsOutsideContent(step, ctx.tree),
        }
      : null),
    // An agent's instructions are its own row; only what can be taken out is listed.
    insideRows: step.children.filter((child) => !child.id.endsWith(":instructions")).map((child) => ({ id: child.id, label: `${child.number} · ${stepTitle(child)}` })),
  };
}

function sessionView(source: SourceSession, ctx: ViewContext): SessionView {
  const group = ctx.groups.find((candidate) => groupKey(candidate) === source.key);
  const real = !source.key.startsWith("typed-");
  const mine = flatten(ctx.steps).filter((step) => isCountedPrompt(step) && (real ? step.sessionId === source.key : source.prompts.some((p) => p.id === step.id)));

  let checklist: ChecklistRow[];
  let total: number | null;
  let status: SessionView["status"] = "ready";
  if (real) {
    const state = ctx.promptsState(source.key);
    const added = new Map<number, string>();
    for (const node of promptNodes(ctx.tree)) {
      const origin = promptOrigin(node);
      if (origin?.importSessionId === source.key) added.set(origin.index, node.id);
    }
    status = state.error ? "error" : state.prompts ? "ready" : "loading";
    checklist = (state.prompts ?? []).map((prompt) => {
      const stepId = added.get(prompt.sourceRef.index) ?? null;
      const step = stepId ? mine.find((candidate) => candidate.id === stepId) : undefined;
      return { ordinal: prompt.ordinal, label: step?.title ?? textLabel(prompt.text), stepId };
    });
    total = state.prompts ? state.prompts.length : null;
  } else {
    checklist = mine.map((step, at) => ({ ordinal: at, label: stepTitle(step), stepId: step.id }));
    total = mine.length;
  }
  const [model, ...rest] = (group ? [group.model ?? ""] : source.detail.split(" · ")) as string[];
  return {
    kind: "session",
    key: source.key,
    number: source.number,
    tool: group?.tool ?? source.tool,
    ...(source.pickTool ? { pickTool: source.pickTool } : null),
    model: model || "",
    ...(group?.ownModel ? { ownModel: true } : null),
    date: group ? (groupKind(group) !== "legacy" ? shortDate(group.startedAt) : "") : rest.join(" · "),
    inBuild: checklist.filter((row) => row.stepId !== null).length,
    total,
    status,
    checklist,
    // CA-04 P6: what it worked until.
    ...(group?.goal ? { goal: group.goal } : null),
    // CA-05: cost, background and the rest.
    ...(group?.extras ? { extras: group.extras } : null),
    ...(group?.run ? { run: group.run } : null),
    // CA-05 P5: the other sessions it could have run beside; an old build's run of typed prompts has no stable key to name.
    ...(shownGroups(ctx.groups).filter((other) => groupKey(other) !== source.key && groupKind(other) !== "legacy").length > 0
      ? { others: shownGroups(ctx.groups).filter((other) => groupKey(other) !== source.key && groupKind(other) !== "legacy").map((other) => ({ key: groupKey(other), label: `Session ${other.number}${other.tool ? ` · ${other.tool}` : ""}` })) }
      : null),
    // CA-04 P4: its setup, in the order it was added.
    setup: setupItemsOf(ctx.tree, source.key).map((item) => ({ id: item.id, kind: SETUP_KIND_LABEL[item.kind], name: item.name, description: item.description, notShared: item.notShared, loaded: item.loaded })),
    // CA-04 P1: a session made here, or an old build's typed prompts, can have its tool and day changed.
    ...(group && !real
      ? { editable: { tool: group.tool ? (toolFor(group.tool)?.id ?? group.tool) : null, date: groupKind(group) === "typed" ? (group.startedAt ?? "") : "" } }
      : null),
  };
}

/** UX-02 P9: what kind of file it is, from its name's extension, else its media type: "MD", "PDF", "text/csv". */
export function fileTypeOf(name: string, mime: string | null): string | null {
  const ext = /\.([a-z0-9]{1,8})$/i.exec(name)?.[1];
  if (ext) return ext.toUpperCase();
  return mime?.trim() || null;
}

function fileView(node: NodeTree, ctx: ViewContext): FileView {
  const payload = payloadOf(node);
  const mediaId = text(payload.media_id);
  const facts = mediaId ? ctx.media(mediaId) : undefined;
  const source = ctx.sourceFiles.find((file) => file.id === node.id);
  // A file a step makes is made by running the step: it has nothing to download.
  const maker = makersOf(ctx.tree).get(node.id) ?? null;
  const number = maker ? flatten(ctx.steps).find((step) => step.id === maker)?.number : undefined;
  // UX-02 P9: a File step tile's place: its session and its place in it, and its step on the published page.
  const step = ctx.steps.find((candidate) => candidate.id === node.id);
  const group = step ? ctx.groups.find((candidate) => candidate.stepNumbers.includes(step.number)) : undefined;
  const place = step && group ? { session: group.number, at: group.stepNumbers.indexOf(step.number) + 1, step: step.number } : null;
  return {
    kind: "file",
    id: node.id,
    name: text(payload.title) || "Untitled file",
    from: number ? `Made in step ${number}` : (source?.note ?? "added by you"),
    size: fileSize(facts?.bytes),
    type: fileTypeOf(text(payload.title), text(payload.mime) || null),
    place,
    canDownload: !maker && Boolean(mediaId || text(payload.url)),
    usedBy: usedBy(ctx.steps, { kind: "file", node_id: node.id }),
  };
}

function toolView(node: NodeTree, ctx: ViewContext): ToolView {
  const payload = payloadOf(node);
  return {
    kind: "tool",
    id: node.id,
    service: text(labelOf(payload.service)) || "Untitled tool",
    scopes: text(payload.scopes),
    usedBy: usedBy(ctx.steps, { kind: "tool", node_id: node.id }),
    // CA-04 P5: how it was connected, and the tools it was seen calling.
    ...toolConnectionOf(node),
    toolsUsed: toolsUsedOf(node),
  };
}

function resultView(node: NodeTree, ctx: ViewContext): ResultView {
  const payload = payloadOf(node);
  const mediaId = text(payload.media_id);
  const facts = mediaId ? ctx.media(mediaId) : undefined;
  // CA-05 P10: only a trained model is stated; a link, a picture and a file are read from what the result holds.
  const trained = trainedModelOf(node);
  const isPicture = Boolean(mediaId) && (!facts?.name || /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(facts.name));
  return {
    kind: "result",
    id: node.id,
    summary: text(payload.summary),
    url: text(payload.url),
    pictures: mediaId ? [{ id: mediaId, name: facts?.name ?? "Picture" }] : [],
    what: trained ? "trained-model" : mediaId ? (isPicture ? "picture" : "file") : "link",
    ...(trained ? { trained } : null),
  };
}

/** CA-04 P4: a setup item: its file, its server as a tool, or its rule as the code it runs, named in its eyebrow. */
function setupView(node: NodeTree, ctx: ViewContext): DetailsView | null {
  const [item] = setupItemsOf([node]);
  if (!item) return null;
  const eyebrow = `Setup · ${SETUP_KIND_LABEL[item.kind]}`;
  if (node.type === FILE_TYPE) return { ...fileView(node, ctx), name: item.name === "Skill" ? fileView(node, ctx).name : item.name, sentWithLine: eyebrow };
  if (node.type === TOOL_TYPE) return toolView(node, ctx);
  if (!item.rule) return null;
  return {
    kind: "code",
    id: node.id,
    number: "",
    title: node.title,
    defaultTitle: item.rule.when || SETUP_KIND_LABEL.rule,
    sentWithLine: [eyebrow, item.rule.when, item.rule.filter].filter(Boolean).join(" · "),
    language: "bash",
    filename: null,
    source: item.rule.command,
    lines: lineCount(item.rule.command),
    tool: null,
    model: null,
    uses: [],
    options: [],
    goesInto: [],
    makes: [],
  };
}

/** CA-13 rule 1, 4: a decision as the Details panel edits it. */
function decisionView(step: Step, ctx: ViewContext): DecisionView | null {
  if (!step.decision) return null;
  return {
    kind: "decision",
    ...insideOf(step),
    id: step.id,
    number: step.number,
    title: step.title,
    defaultTitle: step.defaultTitle,
    draft: draftFromFacts(step.decision, step.title),
    codeTiles: ctx.steps.filter((candidate) => candidate.kind === "code").map((candidate) => ({ id: candidate.id, label: candidate.filename ?? candidate.title ?? candidate.defaultTitle, source: candidate.text })),
    stepChoices: ctx.steps.filter((candidate) => candidate.kind !== "decision" && candidate.id !== step.id).map((candidate) => ({ id: candidate.id, label: `${candidate.number} · ${stepTitle(candidate)}` })),
  };
}

/** CA-15 P11: a system prompt, a dataset or a GitHub repository: its name, its fields from its payload, and what it uses and goes into. */
function sourceView(step: Step, ctx: ViewContext, all: ReturnType<typeof pieces>): SystemPromptView | DatasetView | RepoView | RetrievalView | null {
  const node = findNode(ctx.tree, step.id);
  if (!node) return null;
  const base = {
    ...insideOf(step),
    id: step.id,
    number: step.number,
    title: step.title,
    defaultTitle: step.defaultTitle,
    payload: payloadOf(node),
    uses: inputRows(step, ctx.steps, ctx.groups, all.byId),
    options: inputOptions(step, ctx.steps, ctx.groups, all.files, all.tools, makersOf(ctx.tree), heldBy(ctx)),
    goesInto: goesIntoRows(ctx.steps, step.id, ctx.intoResult),
  };
  if (step.kind === "system_prompt") {
    const prompts = flatten(ctx.steps).filter((candidate) => candidate.kind === "prompt" && !candidate.summary && !candidate.id.endsWith(":instructions") && !candidate.inside);
    return { ...base, kind: "system_prompt", appliesTo: step.systemPrompt?.appliesTo ?? 0, prompts: prompts.map((prompt) => ({ id: prompt.id, label: `${prompt.number} ${stepTitle(prompt)}` })), session: step.session ?? null };
  }
  return { ...base, kind: step.kind === "dataset" ? "dataset" : step.kind === "retrieval" ? "retrieval" : "repo" } as DatasetView | RepoView | RetrievalView;
}

/** TR-10 Part 3: a command's or a text's view: what it says, who asked for it, how it ended, and where it is listed or used. */
function madePieceView(id: string, ctx: ViewContext): MadePieceView | null {
  const maker = flatten(ctx.steps).find((step) => ctx.outputs?.[step.id]?.some((output) => output.id === id));
  const output = maker && ctx.outputs?.[maker.id]?.find((one) => one.id === id);
  const piece = output?.step;
  if (!maker || !output || !piece || (piece.kind !== "command" && piece.kind !== "text")) return null;
  const from = stepLabel(maker.number);
  const base = { kind: piece.kind, id, number: output.number, name: output.name };
  if (piece.kind === "command" && piece.command) {
    const { harness, end, time, line } = piece.command;
    const checks = listedIn(ctx.steps, id, true).map((check) => [stepLabel(check.number), refKindOf(check)].join(" · "));
    return { ...base, words: line, facts: [[COMMAND_COPY.requestedBy, [harness, from].filter(Boolean).join(" · ")], [COMMAND_COPY.end, end], [COMMAND_COPY.duration, time ?? COMMAND_COPY.notRecorded], ...(checks.length ? [[COMMAND_COPY.listedIn, checks.join(", ")] as const] : [])] };
  }
  const written = piece.written;
  const used = usersOf({ steps: ctx.steps, names: {}, outputs: ctx.outputs }, id);
  return {
    ...base,
    words: piece.text,
    facts: [
      [TEXT_COPY.kind, written?.plan ? (written.plan.kind ? TEXT_COPY.kinds[written.plan.kind] : TEXT_COPY.plan) : TEXT_COPY.text],
      [TEXT_COPY.cameBackFrom, from],
      ...(used.length ? [["Used in", used.map((number) => stepLabel(number)).join(", ")] as const] : []),
    ],
  };
}

/** The view of what is selected, or null when nothing is, or what was selected is gone. */
export function resolveView(ctx: ViewContext): DetailsView | null {
  const view = resolveNow(ctx);
  // TR-10 Part 3: a piece whose number changed since the page was opened says the one it had.
  if (!view || !ctx.selectedId || !("number" in view) || typeof view.number !== "string" || !view.number.includes(".")) return view;
  const was = ctx.opened?.get(ctx.selectedId);
  return was && was !== view.number ? { ...view, was } : view;
}

function resolveNow(ctx: ViewContext): DetailsView | null {
  const found = resolveBase(ctx);
  if (!found) return null;
  // CA-15 P11: what the node stores, for the Optional rows a tile shows.
  const node = ctx.selectedId ? findNode(ctx.tree, ctx.selectedId) : null;
  const view = node && found.kind !== "session" ? { ...found, payload: payloadOf(node), ...(found.kind === "code" ? { cameFrom: valueSourceOf(node.payload, node.source_ref) } : null) } : found;
  // CA-13: a runtime tile also carries when it runs.
  const step = flatten(ctx.steps).find((candidate) => candidate.id === ctx.selectedId);
  const all = piecesOf(ctx);
  const runtime = step && step.kind !== "file" && step.kind !== "tool" && step.kind !== "system_prompt" && step.kind !== "dataset" && step.kind !== "repo" ? runtimeViewOf(step, ctx.steps, Object.fromEntries(Object.entries(all.byId).map(([id, piece]) => [id, piece.name])), all.files.map((file) => file.name)) : undefined;
  return runtime ? { ...view, runtime } : view;
}

function resolveBase(ctx: ViewContext): DetailsView | null {
  const id = ctx.selectedId;
  if (!id) return null;
  const all = piecesOf(ctx);

  // CA-04 P4: a setup item opens as a file, a tool or its rule does.
  const setupNode = ctx.tree.find((candidate) => candidate.id === id && candidate.parent_id === null && setupOfNode(candidate));
  if (setupNode) return setupView(setupNode, ctx);

  const step = flatten(ctx.steps).find((candidate) => candidate.id === id);
  if (step?.kind === "file") {
    const node = findNode(ctx.tree, id);
    return node ? { ...fileView(node, ctx), ...insideOf(step), number: step.number } : null;
  }
  if (step?.kind === "tool") {
    // CA-12 P7: a tool tile opens as the tool it is.
    const node = findNode(ctx.tree, id);
    return node ? { ...toolView(node, ctx), ...insideOf(step), number: step.number } : null;
  }
  if (step) {
    if (step.kind === "decision") return decisionView(step, ctx);
    if (step.kind === "system_prompt" || step.kind === "dataset" || step.kind === "repo" || step.kind === "retrieval") return sourceView(step, ctx, all);
    if (step.kind === "prompt") return promptView(step, ctx, all);
    if (step.kind === "agent" || step.kind === "team") return agentView(step, ctx, all);
    if (step.kind === "code") return codeView(step, ctx, all);
    if (step.kind === "check") return checkView(step, ctx, all);
    return manualView(step, ctx, all);
  }
  const source = ctx.sources.find((candidate) => candidate.key === id);
  if (source) return sessionView(source, ctx);

  const node = ctx.tree.find((candidate) => candidate.id === id && candidate.parent_id === null);
  if (node?.type === CODE_TYPE) return madeCodeView(node, ctx);
  if (node?.type === FILE_TYPE) {
    const number = Object.values(ctx.outputs ?? {}).flat().find((output) => output.id === id)?.number;
    return { ...fileView(node, ctx), ...(number ? { number } : null) };
  }
  if (node?.type === COMMAND_TYPE || node?.type === TEXT_TYPE) return madePieceView(id, ctx);
  if (node?.type === TOOL_TYPE) return toolView(node, ctx);
  if (node?.type === RESULT_TYPE) return resultView(node, ctx);
  return null;
}


const KIND_WORD: Record<string, string> = {
  prompt: "Prompt",
  agent: "Agent",
  team: "Team",
  manual: "Manual step",
  code: "Code",
  check: "Check",
  decision: "Decision",
  system_prompt: "System prompt",
  dataset: "Dataset",
  repo: "GitHub repository",
  file: "File",
  tool: "Tool",
};

/** CA-18: how Details names the other tiles a section points at: their number, kind and session. */
export function buildFactsOf({ steps, groups, names, outputs = {}, results = [] }: { steps: readonly Step[]; groups: readonly SessionGroup[]; names: Readonly<Record<string, string>>; /** TR-04: every piece a step made, so an input is named by its own number. */ outputs?: EdgeContext["outputs"]; results?: readonly { id: string; title: string }[] }): BuildFacts {
  const all = flatten(steps);
  const pieces = new Map(Object.values(outputs).flat().map((piece) => [piece.id, piece]));
  return {
    ref: (id) => {
      const step = all.find((candidate) => candidate.id === id);
      if (step) {
        const group = groupOfStep(groups, step);
        const dated = group && groupKind(group) !== "legacy";
        /* LC-04 Decision 4: the badge says the step's number, so an untitled prompt is named by its first words. */
        return { id, number: step.number, name: isUntitled(step) ? untitledWords(step) : stepTitle(step), kind: KIND_WORD[step.kind] ?? null, session: dated && group ? `Session ${group.number}` : null };
      }
      const result = results.find((candidate) => candidate.id === id);
      if (result) return { id, number: null, name: result.title, kind: "Result", session: null };
      const piece = pieces.get(id);
      if (piece) return { id, number: piece.number, name: piece.name, kind: kindOfPiece(piece), session: null };
      return names[id] ? { id, number: null, name: names[id], kind: null, session: null } : null;
    },
  };
}
