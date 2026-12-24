/* RT-10 Part 2: what an imported session ran on, written the way the editor writes it.

   A reader says, for each prompt, which tools it called by name, when the model changed and which subagents it started
   (`_shared/intake/envelope.ts`). It knows names only; the registry is here, so this is where a name becomes a listed tool or
   model, or a custom entry.

   ROUTE. A step gets a route only when its own harness called something outside itself: an MCP server, or a tool the harness
   doesn't ship. The harness's own calls (Read, Bash) say nothing about how the work was reached, and a subagent's calls are the
   subagent's.

   MODELS. The session runs on the first model the source names. A step that starts on another one is a change of model from that
   step. Where the source says another model answered, the step has it as "Ran as". A model used only part way through a step is one of that step's other models.

   SUBAGENTS. Each is a subagent card inside the step that started it, or inside the subagent that did, at the place its log gives it.
   LP-08: a teammate is a session of its own, so its card holds what it was asked and is linked to that session once the build has it.

   WHAT SETS A LOOP UP. LP-08: a settings file or script the import holds lands with its versions when something in the session went
   round because of it: what the step that wrote it brought back, or, sent beside the log, a file of the session no step made.

   Pure: no I/O. `addSession.ts` writes it. */

import type { Json } from "@/integrations/supabase/types";
import { modelLabel } from "@/lib/models/registry";
import { toolFor } from "@/lib/tools/registry";

import { customEntryOf, CUSTOM_NAME_MAX } from "./customEntry";
import { PROMPT_TYPE } from "./composePrompts";
import { AGENT_TYPE, CODE_TYPE, FILE_TYPE, TOOL_TYPE } from "./graph";
import { importedFactsIn, type ImportedFacts } from "./importedFacts";
import type { GroupRows } from "./importGroups";
import type { ProposedNode, ProposedToolCall, TranscriptProposal } from "./intake";
import { SESSION_TITLE_MAX, isTypedSession, todayDay, type SessionMeta } from "./making";
import { MODEL_CHANGES_MAX, type ModelChange } from "./modelChanges";
import { ROUTE_MAX, refKey, toolRefOf, type RouteLink, type RouteRef } from "./routeShape";
import type { Captured } from "./sessionFacts";
import { subagentFactsOf, STEP_MODELS_MAX } from "./stepModels";
import { toolUsesOf } from "./toolsUsed";
import type { BuildNodeInsert, NodeTree } from "./types";

const TITLE_MAX = 120;

type Raw = Record<string, unknown>;
const said = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : []);

/** A model as the site names it. A provider's prefix (`anthropic/claude-…`) comes off when what is left is a model it knows. */
export function modelNameOf(raw: string): string {
  const label = modelLabel(raw);
  if (label !== raw || !raw.includes("/")) return label;
  const bare = raw.slice(raw.lastIndexOf("/") + 1);
  const known = modelLabel(bare);
  return known !== bare ? known : raw;
}

/** An MCP server's name as the registry writes it: `claude_ai_Gmail` is Gmail, `google_drive` is Google Drive. */
function listedServer(name: string): string | null {
  const bare = name.replace(/^claude_ai_/i, "");
  const trimmed = bare.replace(/^mcp[-_]/i, "").replace(/[-_](mcp|server|mcp-server)$/i, "");
  for (const candidate of [bare, trimmed, bare.replace(/_/g, " "), trimmed.replace(/_/g, " ")]) {
    const tool = candidate ? toolFor(candidate) : null;
    if (tool) return tool.id;
  }
  return null;
}

const customServer = (name: string): RouteRef | null => customEntryOf({ custom: true, name: name.replace(/^claude_ai_/i, "").slice(0, CUSTOM_NAME_MAX), kind: "server" });

/**
 * One call's link, or null when the harness made it itself. A name that is known to be outside and does not say through what
 * (`github_create_issue`) is read by its longest beginning that is a listed tool; else the whole name is a custom entry.
 */
function linkOf(call: ProposedToolCall): RouteLink | null {
  if (call.subagent) return null;
  if (call.server) {
    const ref = listedServer(call.server) ?? customServer(call.server);
    return ref ? { role: "tool", ref, connection: "mcp" } : null;
  }
  if (!call.outside) return null;
  const name = call.name.replace(/^mcp_/i, "");
  const cuts = [...name.matchAll(/[._]/g)].map((found) => found.index ?? 0).reverse();
  for (const cut of cuts) {
    const id = listedServer(name.slice(0, cut));
    if (id) return { role: "tool", ref: id };
  }
  const ref = toolRefOf(name.slice(0, CUSTOM_NAME_MAX), "tool");
  return ref ? { role: "tool", ref } : null;
}

/** A step's route: the harness, then each thing it called outside itself, once. Empty when it called nothing. */
export function routeOfCalls(harness: string | null, calls: readonly ProposedToolCall[] | undefined): RouteLink[] {
  const links: RouteLink[] = [];
  const seen = new Set<string>();
  for (const call of calls ?? []) {
    const link = linkOf(call);
    if (!link || seen.has(refKey(link.ref))) continue;
    seen.add(refKey(link.ref));
    links.push(link);
  }
  if (links.length === 0) return [];
  const own = toolRefOf(harness, "harness");
  return [...(own ? [{ role: "harness", ref: own } as RouteLink] : []), ...links].slice(0, ROUTE_MAX);
}

/**
 * AG-06: the harness's own tools one step called, or one of its subagents (`agent`), with how many calls each. Names and counts are
 * all a reader keeps. What it called outside itself is on its route.
 */
export function ownCallsOf(calls: readonly ProposedToolCall[] | undefined, agent: string | null = null): Record<string, Json> {
  const own = (calls ?? []).filter((call) => (call.subagent ?? null) === agent && !call.server && !call.outside);
  const uses = toolUsesOf(own.map((call) => ({ name: call.name, calls: call.calls, from: "import" })));
  return uses.length > 0 ? { tools_used: uses as unknown as Json } : {};
}

/** A subagent, before it has an id. `inside` is the subagent that started it, by its place in the list; null for the step itself. */
interface RunSubagent {
  localId: string;
  inside: string | null;
  title: string | null;
  payload: Record<string, Json>;
  /** LP-08: the session it has as its own, by its team and its name there. */
  teammate: Teammate | null;
}

export interface Teammate {
  team: string;
  name: string;
}

/** What one prompt of the session gets beyond its words and files. */
export interface StepRun {
  payload: Record<string, Json>;
  subagents: RunSubagent[];
  /** The model it started on, when that differs from the step before. */
  changedTo: string | null;
}

export interface ImportRun {
  /** The harness, by the site's id; null when the source does not say. */
  tool: string | null;
  /** The model the session started on, as the site names it. */
  model: string | null;
  title: string | null;
  /** The day of its first prompt; null when no prompt has a time. */
  day: string | null;
  captured: Captured | null;
  /** By the prompt's `source_ref.index`. */
  steps: ReadonlyMap<number, StepRun>;
  /** What is not a prompt and stands as a step of its own: the nodes of an n8n run, a workflow's file. */
  tiles: readonly { type: string; title: string | null; payload: Record<string, Json>; sourceRef: ProposedNode["source_ref"]; code?: LandedCode }[];
  /** LP-07: when it ran and where it worked, and what in it went round or was started: what groups are proposed from. */
  facts: ImportedFacts | null;
  repeats: NonNullable<TranscriptProposal["repeats"]>;
  starts: readonly RunLink[];
}

/** LP-08: where a landed piece of code came from: its id in the import, the version before it, and the turn that wrote it (null: none did). */
interface LandedCode {
  localId: string;
  basedOn: string | null;
  turn: number | null;
}

export function teammateOf(value: unknown): Teammate | null {
  const raw = (value && typeof value === "object" ? value : {}) as Raw;
  return said(raw.team) && said(raw.name) ? { team: said(raw.team), name: said(raw.name) } : null;
}

function subagentOf(node: ProposedNode, known: ReadonlySet<string>, calls: readonly ProposedToolCall[] | undefined): RunSubagent {
  const raw = node.payload as Raw;
  const model = said(raw.model);
  const by = said(raw.started_by);
  const facts = subagentFactsOf({ returned: said(raw.returned), messages: raw.messages });
  return {
    localId: said(raw.agent_id) || node.local_id,
    inside: by && known.has(by) ? by : null,
    title: said(node.title).slice(0, TITLE_MAX) || null,
    teammate: teammateOf(raw.teammate),
    payload: { subagent: true, system_prompt: "", ...(typeof raw.order === "number" ? { order: raw.order } : null), ...(model ? { model: modelNameOf(model) } : null), ...facts, ...ownCallsOf(calls, said(raw.agent_id) || node.local_id) } as Record<string, Json>,
  };
}

/** LP-07: what a step's agents were started from, and whether a plan came first: a group the import can propose. */
interface RunLink {
  kind: "each" | "combines";
  turn: number;
  /** The setup every agent came from, by its name. */
  setup?: string;
  agents: number;
}

/** A step whose record holds a plan written before two or more of its subagents is a planner's; else each setup it started twice or more. */
function startsOf(proposal: TranscriptProposal): RunLink[] {
  const turns = proposal.events.filter((event) => event.kind === "prompt").map((event) => event.source_ref.index).sort((a, b) => a - b);
  return turns.flatMap((turn, at): RunLink[] => {
    const next = turns[at + 1] ?? Number.POSITIVE_INFINITY;
    const inside = proposal.nodes.filter((node) => node.source_ref.index >= turn && node.source_ref.index < next);
    const own = inside.filter((node) => isSubagent(node) && !said((node.payload as Raw).started_by));
    const orderOf = (node: ProposedNode): number => (typeof (node.payload as Raw).order === "number" ? ((node.payload as Raw).order as number) : Number.POSITIVE_INFINITY);
    const planned = inside.some((node) => node.type === "text" && (node.payload as Raw).variant === "plan" && !said((node.payload as Raw).subagent) && own.filter((agent) => orderOf(agent) > orderOf(node)).length > 1);
    // The review shows no plan, since none lands: then how many agents came after one is as the reader counted them.
    const after = (proposal.started ?? []).filter((one) => one.turn === turn).reduce((sum, one) => sum + (one.after_plan ?? 0), 0);
    if (planned || after > 1) return [{ kind: "combines", turn, agents: own.length }];
    return (proposal.started ?? []).filter((one) => one.turn === turn && one.setup && one.agents > 1).map((one) => ({ kind: "each", turn, setup: one.setup as string, agents: one.agents }));
  });
}

/** LP-08: the code that sets up what went round, with the versions before it, oldest first. Only text the import holds whole. */
function definingCode(proposal: TranscriptProposal): ProposedNode[] {
  const byId = new Map(proposal.nodes.map((node) => [node.local_id, node]));
  const keep = new Set<string>();
  for (const { by, times, defined_by } of proposal.repeats ?? []) {
    if (!defined_by || !("piece" in defined_by) || times < LOOP_TIMES[by]) continue;
    for (let node = byId.get(defined_by.piece); node && !keep.has(node.local_id) && isWhole(node); node = byId.get(said((node.payload as Raw).based_on_local))) keep.add(node.local_id);
  }
  return proposal.nodes.filter((node) => keep.has(node.local_id));
}
const isWhole = (node: ProposedNode): boolean => node.type === CODE_TYPE && said((node.payload as Raw).source) !== "" && !((node.payload as Raw).completeness as Raw | undefined)?.unknown;

function codeTile(node: ProposedNode): ImportRun["tiles"][number] {
  const raw = node.payload as Raw;
  const turn = node.source_ref.index > 0 ? node.source_ref.index : null;
  return {
    type: CODE_TYPE,
    title: null,
    payload: { filename: said(raw.filename), language: said(raw.language), source: raw.source as string, ...(turn && typeof raw.order === "number" ? { order: raw.order } : null) },
    sourceRef: node.source_ref,
    code: { localId: node.local_id, basedOn: said(raw.based_on_local) || null, turn },
  };
}

/** A Tool tile's name: the listed tool's, else a custom entry. */
const serviceRef = (name: string): Json => (toolFor(name)?.name ?? customEntryOf({ custom: true, name, kind: "tool" })) as Json;

function tilesOf(node: ProposedNode, tool: string | null): ImportRun["tiles"][number][] {
  const raw = node.payload as Raw;
  if (node.type === TOOL_TYPE) {
    const service = said(raw.service) || said(node.title);
    if (!service) return [];
    const models = list(raw.models).map(modelNameOf);
    const scopes = said(raw.scopes);
    const made = {
      type: TOOL_TYPE,
      title: said(node.title).slice(0, TITLE_MAX) || null,
      payload: {
        service: serviceRef(service),
        step: true,
        ...(scopes ? { scopes } : null),
        ...(models.length > 0 ? { models } : null),
      },
      sourceRef: node.source_ref,
    };
    // An agent node's tools ran too: each is a Tool tile after it.
    return [made, ...list(raw.tools).map((name) => ({ type: TOOL_TYPE, title: null, payload: { service: serviceRef(name), step: true }, sourceRef: node.source_ref }))];
  }
  if (node.type === FILE_TYPE && raw.workflow) {
    const name = said(raw.title) || said(node.title) || toolFor(tool ?? "")?.name || "";
    if (!name) return [];
    const { title: _title, ...rest } = raw;
    return [{ type: FILE_TYPE, title: null, payload: { ...(rest as Record<string, Json>), title: name, step: true }, sourceRef: node.source_ref }];
  }
  return [];
}

/**
 * What a proposal says the session ran on. `harness`: the tool its sender named, for an import whose reader could not tell. Null
 * for a proposal whose reader recorded none of it (a plain transcript, or one stored before RT-10), which lands as it always has.
 */
export function runOfProposal(proposal: TranscriptProposal, harness: string | null = null): ImportRun | null {
  const { capture } = proposal;
  if (!capture) return null;
  const tool = capture.harness ?? harness;

  const prompts = proposal.events.filter((event) => event.kind === "prompt").sort((a, b) => a.ordinal - b.ordinal);
  const models = (proposal.session_events ?? []).filter((event) => event.kind === "model" && said(event.value)).map((event) => ({ turn: event.turn, model: modelNameOf(said(event.value)) }));

  const ranAs = (proposal.session_events ?? []).filter((event) => event.kind === "ran_as").map((event) => ({ turn: event.turn, model: event.value ? modelNameOf(said(event.value)) : null }));

  const agents = proposal.nodes.filter((node) => node.type === AGENT_TYPE && isSubagent(node));
  const steps = new Map<number, StepRun>();
  const first = models[0]?.model ?? null;
  let now = first;
  prompts.forEach((event, at) => {
    const turn = event.source_ref.index;
    const next = prompts[at + 1]?.source_ref.index ?? Number.POSITIVE_INFINITY;
    // A model recorded on the turn before the next prompt was chosen for that prompt.
    const started = models.filter((found) => found.turn <= turn || (at > 0 && found.turn === turn - 1)).pop()?.model ?? first;
    const during = models.filter((found) => found.turn > turn && found.turn < next - 1).map((found) => found.model);
    const others = [...new Set(during)].filter((model) => model !== started).slice(0, STEP_MODELS_MAX - 1);

    // What answered its first reply, when that was not the model it asked for.
    const answered = ranAs.filter((found) => found.turn <= turn).pop()?.model ?? null;

    const route = routeOfCalls(tool, event.payload.tools);
    // A subagent stands on the turn that started it: its step's, or the reply after it.
    const mine = agents.filter((node) => node.source_ref.index >= turn && node.source_ref.index < next);
    const known = new Set(mine.map((node) => said((node.payload as Raw).agent_id) || node.local_id));
    steps.set(turn, {
      payload: {
        ...(route.length > 0 ? { route: route as unknown as Json } : null),
        ...ownCallsOf(event.payload.tools),
        ...(others.length > 0 ? { models: others.map((model) => ({ model, role: "other" })) as unknown as Json } : null),
        ...(answered && answered !== started ? { ran_as: answered } : null),
      },
      subagents: mine.map((node) => subagentOf(node, known, event.payload.tools)),
      changedTo: started && started !== now ? started : null,
    });
    now = started ?? now;
  });

  const title = proposal.summary.proposed_title;
  const day = prompts.map((event) => event.occurred_at).find((when) => when && !Number.isNaN(Date.parse(when)));
  return {
    tool,
    model: first,
    title: title && !title.inferred ? title.value.trim().slice(0, SESSION_TITLE_MAX) || null : null,
    day: day ? new Date(day).toISOString().slice(0, 10) : null,
    captured: { how: capture.kind, format: capture.format, ...(capture.version ? { version: capture.version } : null) },
    steps,
    tiles: [...proposal.nodes.flatMap((node) => tilesOf(node, tool)), ...definingCode(proposal).map(codeTile)],
    facts: importedFactsIn(proposal) ?? null,
    repeats: proposal.repeats ?? [],
    starts: startsOf(proposal),
  };
}

/** A conversation the session started; an agent read from an agent file is not one. */
const isSubagent = (node: ProposedNode): boolean => (node.payload as Raw).subagent === true;

/** Whether a proposal lands as a session of the composer: a harness's own session, or a workflow. */
export const landsAsSession = (proposal: TranscriptProposal): boolean => {
  const run = runOfProposal(proposal);
  return Boolean(run && (run.steps.size > 0 || run.tiles.length > 0));
};

export const RUN_COPY = {
  notAdded: (what: string, one: boolean) => `${what} ${one ? "is" : "are"} not added. ${one ? "It stays" : "They stay"} in your file.`,
  nouns: { code: ["code file", "code files"], command: ["command", "commands"], text: ["plan", "plans"], image: ["image", "images"] } as Readonly<Record<string, readonly [string, string]>>,
  other: ["other piece", "other pieces"] as const,
};

/**
 * A proposal as the review shows it when it lands as a session: only what the session holds, and one line saying what it doesn't.
 * The composer has no tray, so a piece that isn't a step, a subagent or a workflow has nowhere to go. The same proposal otherwise.
 */
export function sessionProposal(proposal: TranscriptProposal): TranscriptProposal {
  if (!landsAsSession(proposal)) return proposal;
  const defining = new Set(definingCode(proposal));
  const lands = (node: ProposedNode) => defining.has(node) || (node.type === AGENT_TYPE && isSubagent(node)) || tilesOf(node, null).length > 0;
  const left = proposal.nodes.filter((node) => !lands(node));
  if (left.length === 0) return proposal;
  const counts = new Map<readonly [string, string], number>();
  for (const node of left) {
    const noun = RUN_COPY.nouns[node.type] ?? RUN_COPY.other;
    counts.set(noun, (counts.get(noun) ?? 0) + 1);
  }
  const said = [...counts].map(([[one, many], n]) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`);
  const words = said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0];
  return { ...proposal, nodes: proposal.nodes.filter(lands), warnings: [...proposal.warnings, { code: "pieces_not_added", message: RUN_COPY.notAdded(words, left.length === 1) }] };
}

/**
 * The session's groups with what each step ran on, and after them the run's own tiles. The same groups when there is no run. `mateOf`: the
 * session of the build a teammate is.
 */
export function withRun(groups: readonly GroupRows[], run: ImportRun | null, newId: () => string = () => crypto.randomUUID(), mateOf: (mate: Teammate) => string | null = () => null): GroupRows[] {
  if (!run) return [...groups];
  const linkedTo = (mate: Teammate | null): Record<string, Json> => {
    const key = mate && mateOf(mate);
    return key ? { teammate_session: key } : {};
  };
  return groups.map((group) => {
    const step = run.steps.get((group.prompt.source_ref as { index?: number } | null)?.index ?? -1);
    if (!step) return group;
    const { model: _stamped, ...payload } = group.prompt.payload as Record<string, Json>;
    // The model is the session's, read from its entry and its changes, so a later change of it there reaches every step.
    const prompt: BuildNodeInsert = { ...group.prompt, payload: { ...(run.model ? payload : (group.prompt.payload as Record<string, Json>)), ...step.payload } as Json };
    const ids = new Map(step.subagents.map((agent) => [agent.localId, newId()]));
    const counts = new Map<string, number>();
    const inside = step.subagents.map((agent): BuildNodeInsert => {
      const parent = (agent.inside ? ids.get(agent.inside) : undefined) ?? (group.prompt.id as string);
      const position = (counts.get(parent) ?? 0) + 1;
      counts.set(parent, position);
      const { id: _id, parent_id: _parent, position: _position, type: _type, title: _title, payload: _payload, ...shared } = group.prompt;
      return { ...shared, id: ids.get(agent.localId), parent_id: parent, position, type: AGENT_TYPE, title: agent.title, payload: { ...agent.payload, ...linkedTo(agent.teammate) } as Json, ...(agent.teammate ? { source_ref: { ...(shared.source_ref as Record<string, Json> | null), teammate: { ...agent.teammate } } as Json } : null) };
    });
    return inside.length > 0 ? { ...group, prompt, inside: parentsFirst(inside) } : { ...group, prompt };
  });
}

/** A subagent before the ones it started. */
function parentsFirst(rows: BuildNodeInsert[]): BuildNodeInsert[] {
  const out: BuildNodeInsert[] = [];
  const own = new Set(rows.map((row) => row.id));
  let left = rows;
  while (left.length > 0) {
    const ready = left.filter((row) => !own.has(row.parent_id as string) || out.some((done) => done.id === row.parent_id));
    if (ready.length === 0) return [...out, ...left];
    out.push(...ready);
    left = left.filter((row) => !ready.includes(row));
  }
  return out;
}

/** A file the build already holds, word for word: a second session's copy of the same settings is that file, not another one. */
function heldCode(tree: readonly NodeTree[], filename: unknown, source: unknown): string | null {
  const isIt = (node: NodeTree): boolean => node.type === CODE_TYPE && (node.payload as Raw | null)?.filename === filename && (node.payload as Raw | null)?.source === source;
  return tree.find(isIt)?.id ?? null;
}

/**
 * The run's own tiles as rows, placed from `from`, in this session. `groups` are its steps' rows, which a piece of code names as what
 * wrote it; `tree` is the build it lands in, whose own copy of a file sent beside the log is used instead of a second one.
 */
export function runTiles(run: ImportRun | null, buildId: string, sessionKey: string, from: number, newId: () => string = () => crypto.randomUUID(), groups: readonly GroupRows[] = [], tree: readonly NodeTree[] = []): GroupRows[] {
  const prompts = landedOn(groups);
  const ids = new Map<string, string>();
  const out: GroupRows[] = [];
  for (const tile of run?.tiles ?? []) {
    const { code } = tile;
    const maker = code?.turn ? (prompts.get(code.turn)?.prompt.id ?? null) : null;
    const held = code && !maker ? heldCode(tree, tile.payload.filename, tile.payload.source) : null;
    if (code && held) {
      ids.set(code.localId, held);
      continue;
    }
    const id = newId();
    if (code) ids.set(code.localId, id);
    const earlier = code?.basedOn ? ids.get(code.basedOn) : undefined;
    const place: Record<string, Json> = !code ? {} : { ...(maker ? { made_by: maker } : { unplaced: true }), ...(earlier ? { based_on: earlier } : null) };
    out.push({
      prompt: { id, build_id: buildId, parent_id: null, position: from + out.length, type: tile.type, title: tile.title, payload: { ...tile.payload, ...place, session: sessionKey } as Json, source_ref: tile.sourceRef as unknown as Json },
      files: [],
      ...(code ? { localId: code.localId } : null),
    });
  }
  return out;
}

/** The rows the session's prompts landed as, by their turns. */
const landedOn = (groups: readonly GroupRows[]): Map<number, GroupRows> =>
  new Map(groups.flatMap((group) => (group.localId || group.prompt.type !== PROMPT_TYPE ? [] : [[(group.prompt.source_ref as { index?: number } | null)?.index ?? -1, group] as const])));
/** The pieces of code the session landed, by their ids in the import; one the build already held is its own. */
function landedCode(run: ImportRun, groups: readonly GroupRows[], tree: readonly NodeTree[]): Map<string, { id: string; basedOn: string | null }> {
  const rows = new Map(groups.flatMap((group) => (group.localId && group.prompt.id ? [[group.localId, group.prompt.id] as const] : [])));
  return new Map(
    run.tiles.flatMap(({ code, payload }) => {
      const id = code && (rows.get(code.localId) ?? heldCode(tree, payload.filename, payload.source));
      return code && id ? [[code.localId, { id, basedOn: code.basedOn }] as const] : [];
    }),
  );
}

/** How many times something has to have started a turn before it is a loop: a hook's first is already the second time round. */
const LOOP_TIMES = { hook: 1, loop: 2, schedule: 2, script: 2 } as const;

/** LP-07: the links this import can propose, over the rows its steps landed as, for `linkProposals.ts`. Nothing here is a group yet. */
function foundLinks(run: ImportRun, sessionKey: string, groups: readonly GroupRows[], tree: readonly NodeTree[]): Record<string, Json>[] {
  const landed = landedOn(groups);
  const code = landedCode(run, groups, tree);
  /** What sets it up, and every piece that holds that: each version of a file, or the step it was asked for in. */
  const designOf = (by: ImportRun["repeats"][number]["defined_by"]): object | null => {
    const versions: string[] = [];
    if (by && "piece" in by) for (let at = code.get(by.piece); at && !versions.includes(at.id); at = at.basedOn ? code.get(at.basedOn) : undefined) versions.unshift(at.id);
    const asked = by && "turn" in by ? landed.get(by.turn)?.prompt.id : null;
    if (asked) return { definition: { node: asked }, defines: [asked] };
    return versions.length > 0 ? { definition: { node: versions[versions.length - 1] }, defines: versions } : null;
  };
  const read = { source: "session", source_session: sessionKey, intent: "recorded" };
  const loops = run.repeats.flatMap(({ by, name, turns, times, defined_by }) => {
    const parts = turns.flatMap((turn) => (landed.get(turn)?.prompt.id ? [{ type: "step", node: landed.get(turn)?.prompt.id as string }] : []));
    return parts.length > 0 && times >= LOOP_TIMES[by] ? [{ kind: "repeats", parts, counts: { reported: times, included: parts.length }, found: by, ...(name ? { named: name } : null), ...designOf(defined_by), ...read }] : [];
  });
  const starts = run.starts.flatMap(({ kind, turn, setup, agents }): object[] => {
    const group = landed.get(turn);
    if (!group?.prompt.id) return [];
    const own = (group.inside ?? []).filter((row) => row.parent_id === group.prompt.id && row.id);
    if (kind === "combines") return own.length > 1 ? [{ kind, parts: own.map((row) => ({ type: "step", node: row.id as string })), found: "plan", ...read }] : [];
    return [{ kind, parts: [{ type: "step", node: group.prompt.id }], counts: { reported: agents, included: own.length }, found: "setup", named: setup as string, ...read }];
  });
  return [...loops, ...starts].map((link, at) => ({ id: `${sessionKey}:${at + 1}`, ...link }) as unknown as Record<string, Json>);
}

/** What the session's entry takes from the run. `groups` are the rows it was written with, which name the steps a model changed at; `tree` is the build they landed in. */
export function runMeta(run: ImportRun | null, sessionKey: string, groups: readonly GroupRows[], tree: readonly NodeTree[] = []): Partial<SessionMeta> {
  if (!run) return {};
  const changes: ModelChange[] = groups.flatMap((group) => {
    const step = run.steps.get((group.prompt.source_ref as { index?: number } | null)?.index ?? -1);
    return step?.changedTo && group.prompt.id ? [{ from_node_id: group.prompt.id, model: step.changedTo }] : [];
  });
  const links = foundLinks(run, sessionKey, groups, tree);
  const { worktree, branch } = run.facts ?? {};
  return {
    ...(run.facts ? { imported: run.facts } : null),
    ...(worktree ? { ownCopy: branch ?? worktree, isolation: "worktree" as const } : null),
    ...(links.length > 0 ? { proposed_links: links } : null),
    ...(run.tool ? { tool: run.tool } : null),
    ...(run.model ? { model: run.model } : null),
    ...(isTypedSession(sessionKey) ? { date: run.day ?? todayDay() } : null),
    ...(run.title ? { title: run.title } : null),
    ...(changes.length > 0 ? { model_changes: changes.slice(0, MODEL_CHANGES_MAX) } : null),
    ...(run.captured ? { captured: run.captured } : null),
  };
}
