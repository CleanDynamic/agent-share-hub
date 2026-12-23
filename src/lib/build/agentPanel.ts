/* AG-07 Part 2: what an agent's or a team's panel says first. PURE.

   Four blocks, always in this order: Setup, Access, Work, Output. Each answer has its source under it, only where one is stored or
   where the value is its session's or its team's: nothing is guessed. An answer nobody gave reads "Not recorded" to the builder and
   is left out for a reader; one answered with a state ("Not shared") says the state to both.

   `sectionsOf` (tileSections.ts) keeps its own order, which the build format reads. What these blocks say is taken out of it
   (`restOf`), and the rest stands behind one link that names it. The composer's panel and the build page's window read the same. */

import { ANSWER_COPY, answerFromsOf, answerStatesOf, fromLabel, hidesValue, type AnswerFrom, type ChosenState } from "@/lib/agents/answerSource";
import { AGENT_FILE_COPY, agentFileLabel, agentFileOf, builtInToolsOf } from "@/lib/agents/agentSource";
import { TOOL_OF_FORMAT } from "@/lib/agents/builtInTools";
import { modelLabel } from "@/lib/models/registry";
import { categoriesOf } from "@/lib/tools/builtInTools";
import { toolFor, toolName } from "@/lib/tools/registry";
import type { AgentSetupValue } from "@/pages/site/compose/AgentSetupFields";

import { ACCESS_COPY, accessLinesOf, type AccessLine, type SessionReach } from "./accessLines";
import { BEHAVIOUR_COPY, agentBehaviourOf, atOnceLimitOf, behaviourFromRuns, finishBeyondNormal, hasBehaviourKeys, mergeBehaviour, ownedOf, scheduleEndLabel, startLabel, type AgentBehaviour } from "./agentBehaviour";
import { VERSION_COPY, agentVersionsOf } from "./agentVersions";
import { groupOfStep, stepTitle, type Runs, type SessionGroup, type Step } from "./graph";
import { HARNESS_COPY } from "./harnessWords";
import { ROUTE_VIEW_COPY, routeFactsOf, routeRowsOf, type RouteRow } from "./routeView";
import { WORKSPACE_COPY, agentLabel, workspaceLine, workspaceOf } from "./teamFields";
import { TEAM_WORK_COPY, countWords, outputLine, sendsWorkBack, teamLinksOf, teamSentences } from "./teamLinks";
import { AGENT_PATTERN_LABEL, agentExtrasOf, patternOf } from "./tileExtras";
import { toolUsesOf } from "./toolsUsed";
import type { NodeTree } from "./types";

export const AGENT_PANEL_COPY = {
  blocks: { setup: "Setup", access: ACCESS_COPY.heading, work: "Work", output: "Output" },
  rows: { source: AGENT_FILE_COPY.source, harness: HARNESS_COPY.label, model: "Model", tools: "Tools", version: "Version", together: "How they worked together", workspace: WORKSPACE_COPY.label, starts: "Starts", scheduleEnds: "Schedule ends", finishes: "Ends each run", atOnce: BEHAVIOUR_COPY.ranAtOnce, atOnceLimit: BEHAVIOUR_COPY.atOnceLimit, instructions: "Instructions" },
  tasks: "Tasks",
  /** AG-08: a team's sentences. */
  happens: TEAM_WORK_COPY.what,
  agents: "Agents",
  limits: "Other limits",
  words: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "word" : "words"}`,
  showInstructions: "Show the instructions",
  hideInstructions: "Hide the instructions",
  answer: "Answer",
  fromSession: ACCESS_COPY.fromSession,
  fromTeam: (team: string) => `From ${team}`,
  changedIn: (step: string) => `Changed in Step ${step}`,
  /** "You said" is the builder's to read. */
  builderSaid: "The builder said",
  more: (names: readonly string[]) => `${names.length.toLocaleString("en-GB")} more: ${names.map(inLine).join(", ")}`,
  less: "Show less",
} as const;

/** "Sample transcript" inside a sentence: "sample transcript"; a name that is all capitals keeps them. */
function inLine(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

export type PanelBlock = keyof typeof AGENT_PANEL_COPY.blocks;
export const PANEL_BLOCKS: readonly PanelBlock[] = ["setup", "access", "work", "output"];

export interface PanelRow {
  key: string;
  label: string;
  value: string;
  /** Where the answer came from, or how a tool was connected: a muted line under it. */
  source?: string;
  /** Nobody gave this one. */
  missing?: true;
}

export interface AgentPanel {
  setup: PanelRow[];
  access: AccessLine[];
  work: { rows: PanelRow[]; instructions: string; /** An agent's tasks, or a team's agents. */ inside: { label: string; items: { id: string; number: string; name: string }[] } | null; limits: string[]; /** AG-08: how a team worked together, a sentence each. */ happens: string[] };
  output: PanelRow;
}

/** What the four blocks are read from: a part of the panel's own view, which a reader's window makes from the step. */
export interface AgentPanelFrom {
  kind: "agent" | "team";
  payload?: unknown;
  version?: number;
  instructions: string;
  insideRows: readonly { id: string; label: string }[];
  setup?: AgentSetupValue;
  /** What it ran in and on, as rows: its own, else its session's. */
  ran?: readonly RouteRow[];
  runs: Runs | null;
  sessionReach?: SessionReach | null;
  teamBehaviour?: { label: string; behaviour: AgentBehaviour } | null;
  deploymentTree?: readonly NodeTree[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const sentence = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);
const flat = (nodes: readonly NodeTree[]): NodeTree[] => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);
const wordsIn = (value: string): number => value.split(/\s+/).filter(Boolean).length;

export function agentPanelOf(view: AgentPanelFrom, { numberOf, reader = false }: { /** A step's number, for "Changed in Step 4". */ numberOf?: (id: string) => string | null | undefined; reader?: boolean } = {}): AgentPanel {
  const payload = isRecord(view.payload) ? view.payload : {};
  const team = view.kind === "team";
  const froms = answerFromsOf(payload);
  const states = answerStatesOf(payload);
  const { rows: L } = AGENT_PANEL_COPY;
  const said = (from: AnswerFrom | undefined): string | undefined =>
    !from ? undefined : from.from === "session" ? AGENT_PANEL_COPY.fromSession(from.session) : reader && from.from === "you" ? AGENT_PANEL_COPY.builderSaid : fromLabel(from);
  const session = view.sessionReach ? AGENT_PANEL_COPY.fromSession(view.sessionReach.number) : undefined;
  /** One row: the state in place of the value, else the value with its source, else "Not recorded". */
  const row = (key: string, label: string, value: string | null | undefined, source?: string, state?: ChosenState): PanelRow =>
    state && hidesValue(state)
      ? { key, label, value: ANSWER_COPY.state[state] }
      : value?.trim()
        ? { key, label, value: state === "partial" ? `${value.trim()} · ${ANSWER_COPY.state.partial}` : value.trim(), ...(source ? { source } : null) }
        : { key, label, value: ANSWER_COPY.notRecorded, missing: true };

  /** An agent of the team, by the name its row says. */
  const agentName = (id: string): string | null => {
    const label = view.insideRows.find((entry) => entry.id === id)?.label;
    return label ? label.split(" · ").slice(1).join(" · ") || label : null;
  };

  const setup: PanelRow[] = [];
  if (team) {
    const pattern = patternOf(payload.pattern);
    setup.push(row("together", L.together, pattern ? AGENT_PATTERN_LABEL[pattern] : null, said(froms.pattern), states.pattern));
  } else {
    const file = agentFileOf(payload);
    if (file) setup.push(row("source", L.source, agentFileLabel(file)));
    const ran = view.ran ?? [];
    const held = view.setup;
    if (states.where && hidesValue(states.where)) {
      setup.push(row("harness", L.harness, null, undefined, states.where), row("model", L.model, null, undefined, states.where));
    } else {
      // The answer's own source is the one it ran in closest to it: the innermost harness.
      const harnesses = ran.filter((entry) => entry.label === ROUTE_VIEW_COPY.harness);
      const own = held?.harness ? (toolName(held.harness) ?? held.harness) : held?.builtInCode ? HARNESS_COPY.builtInCode : null;
      if (harnesses.length > 0) harnesses.forEach((entry, at) => setup.push(row("harness", L.harness, entry.name, entry.note ?? (at === harnesses.length - 1 ? (said(froms.harness) ?? (own ? undefined : session)) : undefined))));
      else setup.push(row("harness", L.harness, own, said(froms.harness)));
      for (const entry of ran.filter((one) => one.label === ROUTE_VIEW_COPY.through)) setup.push(row("through", ROUTE_VIEW_COPY.through, entry.name, entry.note));
      const ownModels = (held?.models ?? []).filter((entry) => entry.model);
      const main = ownModels[0]?.model ? modelLabel(ownModels[0].model) || ownModels[0].model : null;
      const ranOn = ran.find((entry) => entry.label === ROUTE_VIEW_COPY.model && !entry.note)?.name ?? null;
      setup.push(row("model", L.model, main ?? ranOn, said(froms.model) ?? (main ? undefined : session), states.where));
      for (const entry of ownModels.slice(1)) setup.push(row("model", L.model, [modelLabel(entry.model as string) || entry.model, entry.role].filter(Boolean).join(" · ")));
      for (const label of [ROUTE_VIEW_COPY.ranAs, ROUTE_VIEW_COPY.servedBy, ROUTE_VIEW_COPY.subagents]) for (const entry of ran.filter((one) => one.label === label)) setup.push(row(label, label, entry.name, entry.note));
    }
    if (states.tools && hidesValue(states.tools)) setup.push(row("tools", L.tools, null, undefined, states.tools));
    else {
      const harness = toolFor(held?.harness ?? view.sessionReach?.harness)?.id ?? (file ? TOOL_OF_FORMAT[file.format] : null) ?? null;
      const own = categoriesOf(harness, [...builtInToolsOf(payload), ...toolUsesOf(payload.tools_used).map((use) => use.name)]);
      const through = new Set(setup.filter((entry) => entry.key === "through").map((entry) => entry.value.toLowerCase()));
      const apps = (held?.tools ?? []).filter((name) => !through.has(name.toLowerCase()));
      if (own.length > 0) setup.push(row("tools", L.tools, own.join(", "), ANSWER_COPY.from.built_in, states.tools));
      if (apps.length > 0) setup.push(row("tools", L.tools, apps.join(", "), froms.tools?.from === "built_in" ? undefined : said(froms.tools), own.length > 0 ? undefined : states.tools));
      if (own.length === 0 && apps.length === 0 && through.size === 0) setup.push(row("tools", L.tools, null, undefined, states.tools));
    }
    // The head already says a first version.
    if ((view.version ?? 1) > 1) {
      const from = agentVersionsOf(payload).previous.find((entry) => entry.version === (view.version as number) - 1)?.changedIn;
      const number = from ? numberOf?.(from) : null;
      setup.push(row("version", L.version, VERSION_COPY.short(view.version as number), number ? AGENT_PANEL_COPY.changedIn(number) : undefined));
    }
  }

  const nodes = flat(view.deploymentTree ?? []);
  const access = team ? teamAccessOf(payload, nodes, states.workspace) : accessLinesOf({ payload, session: view.sessionReach, nodes });

  const extras = agentExtrasOf(payload);
  const follows = !team && view.teamBehaviour ? view.teamBehaviour : null;
  const behaviour = hasBehaviourKeys(payload) ? (follows ? mergeBehaviour(agentBehaviourOf(payload), follows.behaviour, ownedOf(payload)) : agentBehaviourOf(payload)) : view.runs ? behaviourFromRuns(view.runs) : follows ? follows.behaviour : null;
  const starts = (behaviour?.starts ?? []).map((entry, at) => (at === 0 ? startLabel(entry) : inLine(startLabel(entry)))).join(" or ");
  // Returning its output is the normal case, and "All the time" already says it keeps running.
  const ends = finishBeyondNormal(behaviour);
  const owned = ownedOf(payload);
  const followed = (own: boolean): string | undefined => (follows && !own ? AGENT_PANEL_COPY.fromTeam(follows.label) : undefined);
  const stated = (state: ChosenState | undefined): boolean => Boolean(state && hidesValue(state));
  const atOnceState = states.at_once;
  const words = wordsIn(view.instructions);
  const work: AgentPanel["work"] = {
    rows: [
      row("starts", L.starts, starts, said(froms.starts) ?? followed(owned.starts), states.starts),
      ...(behaviour?.scheduleEnds || stated(states.schedule_ends) ? [row("scheduleEnds", L.scheduleEnds, behaviour?.scheduleEnds ? scheduleEndLabel(behaviour.scheduleEnds) : null, said(froms.schedule_ends) ?? followed(owned.starts), states.schedule_ends)] : []),
      ...(ends || stated(states.finishes) ? [row("finishes", L.finishes, ends, said(froms.finishes) ?? followed(owned.finishes), states.finishes)] : []),
      ...((behaviour && behaviour.atOnce !== null) || stated(atOnceState) ? [row("atOnce", L.atOnce, behaviour?.atOnce?.toLocaleString("en-GB"), said(froms.at_once) ?? followed(owned.atOnce), atOnceState)] : []),
      // AG-08: how many may run at once is kept apart from how many did.
      ...(atOnceLimitOf(payload.at_once_limit) !== null ? [row("atOnceLimit", L.atOnceLimit, sentence(countWords(atOnceLimitOf(payload.at_once_limit) as number | "run")))] : []),
      ...(stated(states.instructions) ? [row("instructions", L.instructions, null, undefined, states.instructions)] : words > 0 ? [row("instructions", L.instructions, AGENT_PANEL_COPY.words(words), said(froms.instructions), states.instructions)] : []),
    ],
    instructions: stated(states.instructions) ? "" : view.instructions.trim(),
    inside: view.insideRows.length === 0 ? null : { label: team ? AGENT_PANEL_COPY.agents : AGENT_PANEL_COPY.tasks, items: view.insideRows.map(({ id, label }) => ({ id, number: label.split(" · ")[0] ?? "", name: label.split(" · ").slice(1).join(" · ") || label })) },
    happens: team && !stated(states.pattern) ? teamSentences(payload, view.insideRows.map((row) => row.id), agentName) : [],
    limits: stated(states.limits) ? [] : (extras.limits ?? []),
  };

  const output = team ? row("output", AGENT_PANEL_COPY.blocks.output, outputLine(payload, agentName), said(froms.on_finish), states.on_finish) : row("output", AGENT_PANEL_COPY.blocks.output, extras.output, said(froms.output), states.output);

  const panel: AgentPanel = { setup, access, work, output };
  return reader ? { ...panel, setup: setup.filter(given), access: access.filter((line) => !line.missing || line.stated), work: { ...work, rows: work.rows.filter(given) } } : panel;
}

const given = (row: PanelRow): boolean => !row.missing;

/** A team's own access is where its agents worked. */
function teamAccessOf(payload: Record<string, unknown>, nodes: readonly NodeTree[], state: ChosenState | undefined): AccessLine[] {
  const label = WORKSPACE_COPY.label;
  if (state && hidesValue(state)) return [{ thing: "isolation", text: ACCESS_COPY.stated(label, state), missing: true, stated: true }];
  const workspace = workspaceOf(payload);
  if (!workspace) return [{ thing: "isolation", text: ACCESS_COPY.notRecorded(label), missing: true }];
  return [{ thing: "isolation", text: workspaceLine(workspace, (id) => agentLabel(nodes.find((node) => node.id === id))) }];
}

/** Whether a block has anything to draw: a reader's empty one is left out, heading and all. */
export function blockHolds(panel: AgentPanel, block: PanelBlock): boolean {
  if (block === "setup") return panel.setup.length > 0;
  if (block === "access") return panel.access.length > 0;
  if (block === "work") return panel.work.rows.length > 0 || panel.work.inside !== null || panel.work.happens.length > 0 || panel.work.limits.length > 0;
  return !panel.output.missing;
}
/** The blocks to draw, in order. The builder always sees all four. */
export const blocksOf = (panel: AgentPanel, reader: boolean): PanelBlock[] => PANEL_BLOCKS.filter((block) => !reader || blockHolds(panel, block));

/** The sections the four blocks say between them. */
const SAID_IN_BLOCKS = new Set(["model", "instructions", "tools", "starts", "limits", "output", "pattern", "inside"]);
/** What is left for the one link at the end. */
export const restOf = <T extends { key: string }>(sections: readonly T[]): T[] => sections.filter((section) => !SAID_IN_BLOCKS.has(section.key));

/* ── a step's session and team, read the one way ── */

/** AG-05: what its session says it could reach. */
export const sessionReachOf = (group: SessionGroup | undefined): SessionReach | null =>
  group && !group.implicit ? { number: group.number, harness: group.tool, mode: group.extras?.approval_mode ?? null, access: group.extras?.access, isolation: group.extras?.isolation } : null;

/** SW-07 P3: the team an agent sits in, and its answers to when it starts and what ends it; AG-09: and whether a reviewer in it sends work back. */
export function teamBehaviourOf(step: Step, steps: readonly Step[], tree: readonly NodeTree[]): { label: string; behaviour: AgentBehaviour; reviews?: true } | null {
  if (step.kind !== "agent") return null;
  const every = (list: readonly Step[]): Step[] => list.flatMap((entry) => [entry, ...every(entry.children)]);
  const team = every(steps).find((candidate) => candidate.kind === "team" && candidate.children.some((child) => child.id === step.id));
  if (!team) return null;
  const node = flat(tree).find((candidate) => candidate.id === team.id);
  const reviews = sendsWorkBack(teamLinksOf(node?.payload, team.children.filter((child) => child.kind === "agent").map((child) => child.id)));
  return { label: `Team ${team.number}`, behaviour: agentBehaviourOf(node?.payload ?? { runs: team.runs }), ...(reviews ? { reviews } : null) };
}

/** What the build page's window reads: the same facts as the composer's view, from the step and the build it is in. */
export function panelFromStep(step: Step, build: { steps: readonly Step[]; groups: readonly SessionGroup[]; names?: Readonly<Record<string, string>>; tree?: readonly NodeTree[] }): AgentPanelFrom {
  const tree = build.tree ?? [];
  return {
    kind: step.kind === "team" ? "team" : "agent",
    // With no tile to read (a piece drawn on its own), what the step itself says.
    payload: flat(tree).find((node) => node.id === step.id)?.payload ?? { limits: step.limits, output: step.output, ...step.teamWork, workspace: step.workspace, tools_used: step.toolsUsed },
    ...(step.kind === "agent" && !step.subagent ? { version: step.version ?? 1 } : null),
    instructions: step.kind === "agent" ? step.text : (step.teamInstructions ?? ""),
    insideRows: step.children.filter((child) => !child.id.endsWith(":instructions")).map((child) => ({ id: child.id, label: `${child.number} · ${stepTitle(child)}` })),
    ...(step.kind === "agent"
      ? {
          setup: { harness: step.harness ?? null, ...(step.builtInCode ? { builtInCode: true } : null), models: step.models?.length ? step.models.map((entry) => ({ ...entry })) : [{ model: step.model, role: "main" }], tools: (step.toolRefs ?? []).flatMap((ref) => build.names?.[ref] ?? []) },
          ran: routeRowsOf(routeFactsOf(step, build)),
        }
      : null),
    runs: step.runs,
    sessionReach: sessionReachOf(groupOfStep(build.groups, step)),
    teamBehaviour: teamBehaviourOf(step, build.steps, tree),
    deploymentTree: tree,
  };
}
