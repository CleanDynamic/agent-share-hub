// =============================================================================
// buildgallery — steps and the pieces inside them (MC-11)
// =============================================================================
// The tile rule (`design/reference/tile-rule/README.md`), for readers of
// session logs. A step is a message the person sent. Everything the harness
// did in answer sits INSIDE that step, in the order the log recorded it:
//
//   a shell command it ran      -> a `command` node
//   a plan or to-do list        -> a `text` node, `variant: "plan"`
//   a file it wrote or edited   -> a `code` node; a later edit of the same path
//                                  is a new version linked to the earlier one
//   a subagent it started       -> an `agent_config` node, `subagent: true`
//                                  (RT-06), before the work the subagent did
//
// None of these is ever a step. A piece is tied to its step by
// `source_ref.index`: the step's own turn, which is how `materialiseProposal`
// already finds the event that covers a node. A piece recorded before any
// prompt has no step: it sits on the session with index 0, which covers no
// event ("Producing step not recorded").
//
// LINKS ARE LOCAL. At proposal time no node has an id, and the payload keys the
// tile rule names (`made_by`, `based_on`, `plan.revision_of`) hold node ids. So
// a link here is to a local id, under its own key (`based_on_local`,
// `plan.revision_of_local`), and `made_by` is left to the step tie above.
//
// Every string carried is the source's own, after secrets were removed from
// the bundle. Nothing is summarised, reworded or obeyed.
// =============================================================================

import type { ParseWarning, ProposedEvent, ProposedNode, SessionEvent, SourceRef } from "../envelope.ts";
import { createLocalIdMinter } from "../local-id.ts";
import { noteLoss } from "../reader.ts";
import type { ReaderReading } from "../reader.ts";
import { secretsIn, whereOf } from "./said.ts";

export { secretsIn, whereOf };

/** As the transcript and Lovable readers cut a reply. */
export const RESPONSE_SUMMARY_CHARS = 240;
/** RT-06: as the app cuts what a subagent returned (`RETURNED_MAX`). */
const RETURNED_CHARS = 300;
/** RT-10: the most different tools one step names, and the longest name. */
const TOOLS_PER_STEP = 40;
const TOOL_NAME_CHARS = 120;

/** The tile rule's three kinds of missing text, as stored per piece. */
export interface Completeness {
  cut_by_source?: { lines?: number; bytes?: number };
  secrets_removed?: { kind: string; count: number }[];
  unknown?: boolean;
}

export type CommandEnd = { kind: "exit"; code: number } | { kind: "interrupted" } | { kind: "not_recorded" };

export interface CommandPiece {
  command: string;
  shell?: string | null;
  /** The working folder as the log wrote it; turned into "project root" or a folder name, never a full path. */
  workdir?: string | null;
  tool: string;
  end: CommandEnd;
  duration_ms?: number | null;
  output?: string | null;
  /** Lines the log says it cut from the output, when it says. */
  cut_lines?: number | null;
  at: string | null;
  ref: Partial<SourceRef>;
  subagent?: string | null;
}

export interface PlanPiece {
  kind: "proposed_approach" | "task_list";
  heading?: string | null;
  text: string;
  items: { text: string; recorded_state?: string }[];
  states_from: string;
  at: string | null;
  ref: Partial<SourceRef>;
  subagent?: string | null;
}

/** RT-06: a subagent whose own transcript the source holds. */
export interface SubagentPiece {
  agent_id: string;
  title?: string | null;
  /** What it was asked to do, as the call gave it. */
  task?: string | null;
  model?: string | null;
  /** The first line of what it returned. */
  returned?: string | null;
  /** The messages in its own conversation: what was sent to it and what it wrote. */
  messages: number;
  at: string | null;
  ref: Partial<SourceRef>;
  /** The subagent that started it, when the step's own harness did not. */
  started_by?: string | null;
  /** LP-08: its place in the step, held when its call was read (`reserve`). Null: the log gives none, and none is guessed. */
  order?: number | null;
  /** LP-08: a teammate is a session of its own. This is the name that session's records give it, never its work. */
  teammate?: { team: string; name: string } | null;
}

export interface CodePiece {
  path: string;
  /** The whole file after the change, when the log records it or it can be worked out from a recorded base. */
  source: string | null;
  /** The change itself, when it is all the log holds. */
  change?: { old_text: string; new_text: string } | null;
  patch?: string | null;
  tool: string;
  at: string | null;
  ref: Partial<SourceRef>;
  subagent?: string | null;
  /** LP-08: its place in the step, when it was held before the piece could be read. */
  order?: number | null;
}

// -----------------------------------------------------------------------------
// Small readers of the source's own values
// -----------------------------------------------------------------------------

/** Lines the source says it left out of an output, read from the harnesses' own markers. */
export function cutLinesIn(text: string | null | undefined): number | null {
  if (!text) return null;
  const patterns = [
    /\[\.\.\.\s*omitted (\d+) of \d+ lines?\s*\.\.\.\]/i, // Codex
    /\.\.\.\s*\[(\d+) lines? truncated\]\s*\.\.\./i, // Claude Code
    /\[(\d+) more lines? truncated\]/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return Number(m[1]);
  }
  return null;
}

const lineCount = (text: string): number => (text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0));

/** The code registry's languages, from a file name's ending. */
export function languageOf(path: string): string {
  const ext = (path.split("/").pop() ?? "").split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "ts", mts: "ts", cts: "ts", tsx: "tsx", js: "js", mjs: "js", cjs: "js", jsx: "jsx",
    py: "python", sql: "sql", json: "json", jsonl: "json", yaml: "yaml", yml: "yaml",
    sh: "bash", bash: "bash", zsh: "bash", html: "html", htm: "html", css: "css",
  };
  return map[ext] ?? "other";
}

/** A file path shown inside the project: relative to the session's folder when under it, else its name. */
export function displayPath(path: string, sessionCwd: string | null): string {
  if (sessionCwd) {
    const c = sessionCwd.replace(/\/+$/, "");
    if (path.startsWith(`${c}/`)) return path.slice(c.length + 1);
  }
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path) || path.startsWith("~")) return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  return path;
}

// -----------------------------------------------------------------------------
// The session being read
// -----------------------------------------------------------------------------

/**
 * One session's steps and pieces, filled as a reader walks its log. Turns are
 * counted across the person's messages and the harness's replies, from 1, as
 * every other reader counts them.
 */
export class SessionDraft<Source extends string> {
  readonly events: ProposedEvent<Source, "prompt">[] = [];
  readonly nodes: ProposedNode<Source>[] = [];
  readonly sessionEvents: SessionEvent[] = [];
  readonly warnings: ParseWarning[] = [];
  userTurns = 0;
  assistantTurns = 0;
  /** The session's own working folder, once known. */
  cwd: string | null = null;

  #turn = 0;
  #step: ProposedEvent<Source, "prompt"> | null = null;
  /** LP-08: how many places each step has given out, by its turn. */
  #orders = new Map<number, number>();
  /** False while what is read has a sequence of its own, apart from the step's. */
  #ordered = true;
  #unplaced = 0;
  #mint = createLocalIdMinter();
  #codeByPath = new Map<string, string>();
  #lastPlan: Map<string, string> = new Map();
  #lastSession = new Map<SessionEvent["kind"], string | null>();

  constructor(
    readonly source: Source,
    readonly sessionId: string,
    readonly harness: string,
    readonly reading: ReaderReading,
  ) {}

  get turn(): number {
    return this.#turn;
  }

  get stepCount(): number {
    return this.events.length;
  }

  #ref(index: number, extra: Partial<SourceRef>): SourceRef<Source> {
    const ref: SourceRef<Source> = { source: this.source, session_id: this.sessionId, index };
    if (extra.entry) ref.entry = extra.entry;
    if (extra.record_id) ref.record_id = extra.record_id;
    if (typeof extra.record_index === "number") ref.record_index = extra.record_index;
    return ref;
  }

  /** A message the person sent: a new step. */
  prompt(text: string, at: string | null, ref: Partial<SourceRef>): void {
    this.#turn += 1;
    this.userTurns += 1;
    const event: ProposedEvent<Source, "prompt"> = {
      ordinal: this.events.length + 1,
      kind: "prompt",
      visibility: "folded",
      occurred_at: at,
      payload: { text, response_summary: null },
      source_ref: this.#ref(this.#turn, ref),
      inferred: false,
      inferred_reason: null,
    };
    this.events.push(event);
    this.#step = event;
  }

  /**
   * The harness's prose. A new message is a turn; more prose from the same
   * message (`sameMessage`) is not counted again. The step's reply is its last
   * prose, cut as every reader cuts it.
   */
  reply(text: string, sameMessage = false): void {
    if (!sameMessage) {
      this.#turn += 1;
      this.assistantTurns += 1;
    }
    if (this.#step && text.trim()) this.#step.payload.response_summary = text.slice(0, RESPONSE_SUMMARY_CHARS);
  }

  /** RT-10: a tool the harness called in the open step, by name; the same tool again is counted. Nothing before the first prompt. */
  tool(name: string, from: { server?: string | null; outside?: boolean; subagent?: string | null } = {}): void {
    const said = name.trim().slice(0, TOOL_NAME_CHARS);
    if (this.#step === null || said === "") return;
    const server = from.server?.trim().slice(0, TOOL_NAME_CHARS) || undefined;
    const tools = (this.#step.payload.tools ??= []);
    const held = tools.find((t) => t.name === said && t.server === server && t.subagent === (from.subagent ?? undefined));
    if (held) held.calls += 1;
    else if (tools.length < TOOLS_PER_STEP) {
      tools.push({ name: said, calls: 1, ...(server ? { server } : {}), ...(!server && from.outside ? { outside: true as const } : {}), ...(from.subagent ? { subagent: from.subagent } : {}) });
    }
  }

  /** The step open now, to place a later piece in it (a subagent's work, read when its call returns). */
  get openStep(): ProposedEvent<Source, "prompt"> | null {
    return this.#step;
  }

  /**
   * Places what `fn` adds in `step` (or on the session, for null), then returns to the open step. `ordered: false` when the step's own log
   * does not say where in it the work fell: then no place is given.
   */
  within<T>(step: ProposedEvent<Source, "prompt"> | null, fn: () => T, { ordered = true }: { ordered?: boolean } = {}): T {
    const [open, was] = [this.#step, this.#ordered];
    this.#step = step;
    this.#ordered = ordered;
    try {
      return fn();
    } finally {
      this.#step = open;
      this.#ordered = was;
    }
  }

  /** LP-08: the open step's next place, held for a piece whose call is read now and whose content comes later. Null outside a step. */
  reserve(): number | null {
    if (this.#step === null || !this.#ordered) return null;
    const turn = this.#step.source_ref.index;
    const next = (this.#orders.get(turn) ?? 0) + 1;
    this.#orders.set(turn, next);
    return next;
  }

  /** A node already added, to fill in what its result recorded. */
  node(localId: string): ProposedNode<Source> | null {
    return this.nodes.find((n) => n.local_id === localId) ?? null;
  }

  /** Fills a command's end, output and duration from its result, once the result arrives. */
  completeCommand(localId: string, result: { end?: CommandEnd; output?: string | null; duration_ms?: number | null; cut_lines?: number | null; command?: string }): void {
    const node = this.node(localId);
    if (!node) return;
    const p = node.payload;
    if (result.end && (p.end as CommandEnd | undefined)?.kind !== "interrupted") p.end = result.end;
    if (typeof result.duration_ms === "number" && Number.isFinite(result.duration_ms) && p.duration_ms === undefined) p.duration_ms = Math.round(result.duration_ms);
    const output = result.output ?? null;
    if (output !== null && output !== "" && p.output === undefined) {
      p.output = { text: output, lines: lineCount(output) };
      const cut = result.cut_lines ?? cutLinesIn(output);
      const secrets = secretsIn(p.command as string, output);
      const completeness: Completeness = { ...((p.completeness as Completeness | undefined) ?? {}) };
      if (cut !== null) {
        completeness.cut_by_source = { lines: cut };
        noteLoss(this.reading, "output_cut_by_source");
      }
      if (secrets.length > 0) completeness.secrets_removed = secrets;
      if (Object.keys(completeness).length > 0) p.completeness = completeness;
    }
  }

  /** A setting recorded for the rest of the session, kept only when it changes. */
  session(kind: SessionEvent["kind"], value: string | null, at: string | null): void {
    if (kind !== "compaction" && this.#lastSession.get(kind) === value) return;
    // A compaction's boundary and its summary are one compaction.
    const last = this.sessionEvents[this.sessionEvents.length - 1];
    if (kind === "compaction" && last?.kind === "compaction" && last.turn === this.#turn) return;
    this.#lastSession.set(kind, value);
    this.sessionEvents.push({ turn: this.#turn, kind, value, at });
  }

  /** The step a piece goes in: its turn and the next order inside it, or the session with no order. */
  #place(held?: number | null): { index: number; order: number | null } {
    if (this.#step === null) {
      this.#unplaced += 1;
      return { index: 0, order: null };
    }
    return { index: this.#step.source_ref.index, order: held === undefined ? this.reserve() : held };
  }

  #completeness(c: Completeness): Completeness | undefined {
    const out: Completeness = {};
    if (c.cut_by_source) out.cut_by_source = c.cut_by_source;
    if (c.secrets_removed && c.secrets_removed.length > 0) out.secrets_removed = c.secrets_removed;
    if (c.unknown) out.unknown = true;
    return Object.keys(out).length > 0 ? out : undefined;
  }

  command(piece: CommandPiece): string {
    const { index, order } = this.#place();
    const output = piece.output ?? null;
    const cut = piece.cut_lines ?? cutLinesIn(output);
    if (cut !== null) noteLoss(this.reading, "output_cut_by_source");
    const completeness = this.#completeness({
      cut_by_source: cut !== null ? { lines: cut } : undefined,
      secrets_removed: secretsIn(piece.command, output),
    });
    const where = whereOf(piece.workdir, this.cwd);
    const payload: Record<string, unknown> = {
      order,
      command: piece.command,
      requested_by: "harness",
      harness: this.harness,
      tool: piece.tool,
      end: piece.end,
    };
    if (piece.shell) payload.shell = piece.shell;
    if (where) payload.where = where;
    if (typeof piece.duration_ms === "number" && Number.isFinite(piece.duration_ms)) payload.duration_ms = Math.round(piece.duration_ms);
    if (output !== null && output !== "") payload.output = { text: output, lines: lineCount(output) };
    if (completeness) payload.completeness = completeness;
    if (piece.subagent) payload.subagent = piece.subagent;
    if (piece.at) payload.recorded_at = piece.at;
    return this.#push("command", null, payload, index, piece.ref);
  }

  plan(piece: PlanPiece): string {
    const { index, order } = this.#place();
    const key = piece.subagent ?? "";
    const earlier = this.#lastPlan.get(key) ?? null;
    const plan: Record<string, unknown> = { kind: piece.kind, items: piece.items, states_from: piece.states_from };
    if (piece.at) plan.states_at = piece.at;
    if (earlier) plan.revision_of_local = earlier;
    const payload: Record<string, unknown> = { order, variant: "plan", text: piece.text, plan };
    if (piece.heading) payload.heading = piece.heading;
    const completeness = this.#completeness({ secrets_removed: secretsIn(piece.text) });
    if (completeness) payload.completeness = completeness;
    if (piece.subagent) payload.subagent = piece.subagent;
    const id = this.#push("text", piece.heading ?? null, payload, index, piece.ref);
    this.#lastPlan.set(key, id);
    return id;
  }

  code(piece: CodePiece): string {
    const { index, order } = this.#place(piece.order);
    const filename = displayPath(piece.path, this.cwd);
    const earlier = this.#codeByPath.get(piece.path) ?? null;
    const known = piece.source !== null;
    const payload: Record<string, unknown> = {
      order,
      filename,
      language: languageOf(piece.path),
      // The registry requires a source. When only the change is recorded, the
      // change's new text stands in and the piece says the rest is unknown.
      source: known ? piece.source : (piece.change?.new_text ?? piece.patch ?? ""),
      tool: piece.tool,
    };
    if (piece.change) payload.change = piece.change;
    if (piece.patch) payload.patch = piece.patch;
    if (earlier) payload.based_on_local = earlier;
    const completeness = this.#completeness({
      unknown: !known,
      secrets_removed: secretsIn(piece.source, piece.change?.new_text, piece.patch),
    });
    if (completeness) payload.completeness = completeness;
    if (piece.subagent) payload.subagent = piece.subagent;
    if (piece.at) payload.recorded_at = piece.at;
    const id = this.#push("code", filename, payload, index, piece.ref);
    this.#codeByPath.set(piece.path, id);
    return id;
  }

  subagent(piece: SubagentPiece): string {
    const { index, order } = this.#place(piece.order);
    const payload: Record<string, unknown> = { ...(order === null ? {} : { order }), subagent: true, agent_id: piece.agent_id, system_prompt: piece.task ?? "" };
    if (piece.model) payload.model = piece.model;
    if (piece.returned) payload.returned = piece.returned.slice(0, RETURNED_CHARS);
    if (piece.messages > 0) payload.messages = piece.messages;
    if (piece.started_by) payload.started_by = piece.started_by;
    if (piece.teammate) payload.teammate = piece.teammate;
    const completeness = this.#completeness({ secrets_removed: secretsIn(piece.task, piece.returned) });
    if (completeness) payload.completeness = completeness;
    if (piece.at) payload.recorded_at = piece.at;
    return this.#push("agent_config", piece.title ?? null, payload, index, piece.ref);
  }

  #push(type: string, title: string | null, payload: Record<string, unknown>, index: number, ref: Partial<SourceRef>): string {
    const local_id = this.#mint();
    this.nodes.push({
      local_id,
      type,
      title,
      note: null,
      payload,
      source_ref: this.#ref(index, ref),
      inferred: false,
      inferred_reason: null,
    });
    return local_id;
  }

  /** Closes the reading: the pieces no step holds are said once, as a doubt. */
  finish(): void {
    // A place held for a piece that never came leaves no gap.
    const places = new Map<number, ProposedNode<Source>[]>();
    for (const node of this.nodes) if (typeof node.payload.order === "number") places.set(node.source_ref.index, [...(places.get(node.source_ref.index) ?? []), node]);
    for (const inside of places.values()) [...inside].sort((a, b) => (a.payload.order as number) - (b.payload.order as number)).forEach((node, at) => { node.payload.order = at + 1; });
    if (this.#unplaced > 0) {
      this.reading.grouping_doubts.push(
        `${this.#unplaced} ${this.#unplaced === 1 ? "piece was" : "pieces were"} recorded before the first prompt: Producing step not recorded.`,
      );
      noteLoss(this.reading, "producing_step_not_recorded", this.#unplaced);
    }
  }
}

// -----------------------------------------------------------------------------
// Kinds the registry may not hold yet
// -----------------------------------------------------------------------------

/** The kinds this file produces that the tile rule adds (TR series), and which the registry may not hold yet. */
export const TILE_RULE_KINDS = ["command", "text"] as const;

/**
 * Holds back nodes whose type the registry does not hold yet, so a proposal
 * never asks the database for a type it would refuse. Pure; the caller says
 * which types are live. What is held is counted as a known loss, and stays in
 * the kept source, so a later reading carries it in.
 */
export function holdUnregistered<T extends { nodes: { type: string }[]; summary: { node_count: number } }>(
  envelope: T,
  liveTypes: ReadonlySet<string>,
  reading: ReaderReading,
): T {
  const kept = envelope.nodes.filter((node) => !(TILE_RULE_KINDS as readonly string[]).includes(node.type) || liveTypes.has(node.type));
  const held = envelope.nodes.length - kept.length;
  if (held === 0) return envelope;
  noteLoss(reading, "piece_kind_not_live", held);
  return { ...envelope, nodes: kept, summary: { ...envelope.summary, node_count: kept.length } };
}

/**
 * MC-15. The one line the review shows for what `holdUnregistered` held back,
 * headed by its count, or null when nothing was. `kept` says whether the send's
 * source was kept (MC-05's table is live): only then are the held pieces still
 * there for a later reading, and only then does the line say so. The TR series
 * replaces the line with the pieces themselves (TR-05 commands, TR-06 plans).
 */
export function heldPiecesWarning(
  before: { nodes: { type: string }[] },
  after: { nodes: { type: string }[] },
  kept: boolean,
): ParseWarning | null {
  const held = (type: string) =>
    before.nodes.filter((node) => node.type === type).length - after.nodes.filter((node) => node.type === type).length;
  const commands = held("command");
  const plans = held("text");
  const total = commands + plans;
  if (total <= 0) return null;
  const one = total === 1;
  const what = commands > 0 && plans > 0
    ? "commands and plans"
    : commands > 0
    ? (one ? "command" : "commands")
    : (one ? "plan" : "plans");
  const message = kept
    ? `${total} ${what} ${one ? "isn't" : "aren't"} shown yet. ${one ? "It's" : "They're"} kept with the session's source.`
    : `${total} ${what} ${one ? "isn't" : "aren't"} included.`;
  return { code: "piece_kind_not_live", message };
}
