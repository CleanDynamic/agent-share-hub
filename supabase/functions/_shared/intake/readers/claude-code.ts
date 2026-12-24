// =============================================================================
// buildgallery — the Claude Code reader (MC-11)
// =============================================================================
// Reads a Claude Code session: the JSON Lines log Claude Code saves under
// `~/.claude/projects/<project>/<session>.jsonl`, with the companions the
// plugin bundles beside it (`subagents/agent-<id>.jsonl`, `tool-results/…`),
// and, as a separate profile, the `--output-format stream-json` stream.
// Research 02, section 9.1 is the specification.
//
// THE RULES, each held by a test:
//
//   - A message the person sent is a step. A tool result is never a prompt,
//     even inside a user-shaped record. Neither is a meta record (`isMeta`), a
//     compaction summary, a local command's output, an interruption notice, or
//     a record whose `origin` names something other than the person.
//   - Tool calls and results are paired by id (`tool_use.id` and
//     `tool_result.tool_use_id`), never by position.
//   - What the harness did sits inside the step whose prompt led to it, by the
//     tile rule (`pieces.ts`): `Bash` is a command; `Write`, `Edit` and
//     `MultiEdit` are code; `TodoWrite`, `ExitPlanMode` and a write to Claude
//     Code's plans folder are a plan. Other tool calls stay in the source.
//   - A subagent's log becomes part of the step that started it, and only if
//     the bundle holds it. A subagent's own prompt is the tool's input, not
//     the person's, so it is never a step.
//   - A spilled output ("Full output saved to: …/tool-results/x.txt") is read
//     only from the bundle's own `tool-results/x.txt`. The path in the record
//     is never opened.
//   - The model, the folder, the branch, the version and the permission mode
//     are session events at the turn they changed.
//   - A message Claude Code saved as several records (one per block, sharing a
//     `message.id`) is one message; a stream's partial events are skipped
//     because the complete message follows. Nothing is counted twice.
//   - Token and cost fields are never added up: a subagent's usage may cover
//     only its last request.
//   - Thinking is not carried. A record type the reader does not know is kept
//     in the source and counted, never dropped silently.
//
// Pure: a bundle in, an envelope out. Nothing here acts on what it reads.
// =============================================================================

import type { ParseOptions, ParseResult, ProposedEvent, ProposedItem, SourceRef } from "../envelope.ts";
import { entryNamed, entryText } from "../bundle.ts";
import type { BundleEntry, SourceBundle } from "../bundle.ts";
import { sha256Text } from "../content-hash.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import { lossWarnings } from "../losses.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderReading, ReaderResult, SchemaProvenance } from "../reader.ts";
import { noteLag, placeOf, RepeatLog, StartLog } from "./beside.ts";
import { SessionDraft } from "./pieces.ts";
import { mcpName } from "./session-file.ts";
import type { CommandEnd } from "./pieces.ts";

export const READER_VERSION = "1.1.0";

const SOURCE = "claude-code";
type Source = typeof SOURCE;
type DetectedFormat = "claude_code_transcript" | "claude_code_stream";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "claude_code_transcript",
    source:
      "Claude Code's saved session log, ~/.claude/projects/<project>/<session>.jsonl, with subagents/ and tool-results/ beside it: storage documented at code.claude.com/docs/en/claude-directory; record shapes observed in Claude Code 2.1.353 (the entry format is documented as internal and may change)",
    identifier: "Claude Code 2.1.353",
    read_on: "2026-12-19",
  },
  {
    format: "claude_code_stream",
    source: "Claude Code's --output-format stream-json output (code.claude.com/docs/en/headless and agent-sdk/streaming-output): system init, assistant, user, result and stream_event records",
    identifier: null,
    read_on: "2026-12-19",
  },
];

// -----------------------------------------------------------------------------
// Records
// -----------------------------------------------------------------------------

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

interface Line {
  rec: Rec;
  index: number;
}

/** Each line that decodes to an object, with its line number; the count of lines that do not. */
export function jsonLines(text: string): { lines: Line[]; unreadable: number } {
  const lines: Line[] = [];
  let unreadable = 0;
  text.split("\n").forEach((raw, i) => {
    const t = raw.trim();
    if (!t) return;
    try {
      const v = JSON.parse(t);
      if (isRec(v)) lines.push({ rec: v, index: i + 1 });
      else unreadable += 1;
    } catch {
      unreadable += 1;
    }
  });
  return { lines, unreadable };
}

const TRANSCRIPT_TYPES = new Set(["user", "assistant", "system", "summary", "file-history-snapshot", "attachment", "progress", "queue-operation", "custom-title", "tag"]);

function profileOf(lines: Line[]): { format: DetectedFormat; score: number; seen: string } | null {
  let transcript = 0;
  let stream = 0;
  let codexLike = 0;
  for (const { rec } of lines.slice(0, 400)) {
    const type = str(rec.type);
    if (isRec(rec.payload) && typeof rec.timestamp === "string") codexLike += 1;
    if (type && TRANSCRIPT_TYPES.has(type) && typeof rec.sessionId === "string" && (typeof rec.uuid === "string" || type === "summary" || type === "file-history-snapshot")) transcript += 1;
    if (typeof rec.session_id === "string" && (type === "assistant" || type === "user" || type === "result" || type === "stream_event" || (type === "system" && rec.subtype === "init"))) stream += 1;
  }
  if (codexLike > transcript && codexLike > stream) return null;
  if (transcript > 0 && transcript >= stream) {
    return { format: "claude_code_transcript", score: 0.95, seen: `${transcript} records carrying sessionId and uuid` };
  }
  if (stream > 0) return { format: "claude_code_stream", score: 0.9, seen: `${stream} stream records carrying session_id` };
  return null;
}

// -----------------------------------------------------------------------------
// Content
// -----------------------------------------------------------------------------

/** The text of a tool result's content: a string, or text blocks joined. */
function resultText(content: unknown): string {
  if (typeof content === "string") return content;
  return arr(content)
    .filter((b) => isRec(b) && b.type === "text" && typeof b.text === "string")
    .map((b) => (b as Rec).text as string)
    .join("\n");
}

/** What the person typed in a user record's content; null when it holds none. */
function personText(content: unknown): string | null {
  if (typeof content === "string") return content;
  const texts = arr(content).filter((b) => isRec(b) && b.type === "text" && typeof b.text === "string").map((b) => (b as Rec).text as string);
  return texts.length > 0 ? texts.join("\n\n") : null;
}

function imagesOf(content: unknown): ProposedItem[] {
  const items: ProposedItem[] = [];
  arr(content).forEach((b) => {
    if (!isRec(b) || b.type !== "image" || !isRec(b.source)) return;
    const data = str(b.source.data);
    items.push({
      role: "sent",
      name: `image-${items.length + 1}`,
      text: null,
      mime: str(b.source.media_type),
      size: data ? Math.floor((data.length * 3) / 4) : null,
      hash: data ? sha256Text(data) : null,
    });
  });
  return items;
}

/** Not the person's words, though shaped as a user message. */
function notAPrompt(rec: Rec, text: string): string | null {
  if (rec.isMeta === true) return "meta";
  if (rec.isCompactSummary === true) return "compaction_summary";
  if (rec.isVisibleInTranscriptOnly === true) return "transcript_only";
  const origin = isRec(rec.origin) ? str(rec.origin.kind) : str(rec.origin);
  if (origin && !["user", "human", "person", "prompt"].includes(origin)) return "not_from_person";
  const t = text.trimStart();
  if (t.startsWith("<local-command-stdout>") || t.startsWith("<local-command-stderr>")) return "local_command_output";
  if (t.startsWith("[Request interrupted by user")) return "interruption";
  if (t.startsWith("<system-reminder>") && t.trimEnd().endsWith("</system-reminder>")) return "reminder";
  return null;
}

const SPILLED = /(?:saved to|Full output (?:saved|written) to)[:\s]+(\S*\/tool-results\/([^\s/]+))/i;

function exitOf(text: string, isError: boolean, interrupted: boolean): CommandEnd {
  if (interrupted) return { kind: "interrupted" };
  const m = text.match(/^Exit code (\d+)/m);
  if (m) return { kind: "exit", code: Number(m[1]) };
  if (!isError && /^Exit code 0\b/m.test(text)) return { kind: "exit", code: 0 };
  return { kind: "not_recorded" };
}

/** The file after an edit, when the record keeps the file before it and the edit applies exactly. */
function applyEdits(original: string | null, edits: { old: string; neu: string; all: boolean }[]): string | null {
  if (original === null) return null;
  let text = original;
  for (const e of edits) {
    if (e.old === "") return null;
    const first = text.indexOf(e.old);
    if (first < 0) return null;
    if (e.all) text = text.split(e.old).join(e.neu);
    else {
      if (text.indexOf(e.old, first + e.old.length) >= 0) return null;
      text = text.slice(0, first) + e.neu + text.slice(first + e.old.length);
    }
  }
  return text;
}

function planItems(text: string): { text: string }[] {
  return text
    .split("\n")
    .map((l) => l.match(/^\s{0,3}(?:[-*+]|\d+[.)])\s+(.*\S)\s*$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ text: m[1] }));
}

const agentIdOf = (entry: BundleEntry): string => entry.name.replace(/^subagents\/agent-/, "").replace(/\.jsonl$/, "");

const headingOf = (text: string): string | null => text.split("\n").map((l) => l.match(/^#{1,3}\s+(.*\S)/)).find(Boolean)?.[1] ?? null;

// -----------------------------------------------------------------------------
// The walk
// -----------------------------------------------------------------------------

interface Pending {
  localId: string | null;
  name: string;
  input: Rec;
  /** The step open when the call was made: what the call produces goes there. */
  step: ProposedEvent<Source, "prompt"> | null;
  /** The place in it the call was made at, held for what it produces. */
  order: number | null;
}

/** LP-08: what a record says started a subagent: the call, or the message its step begins with. */
interface ParentLink {
  call?: string;
  prompt?: string;
}

interface WalkContext {
  draft: SessionDraft<Source>;
  bundle: SourceBundle;
  entry: string;
  subagent: string | null;
  stream: boolean;
  pending: Map<string, Pending>;
  seenBlocks: Set<string>;
  readSubagents: Set<string>;
  repeats: RepeatLog;
  started: StartLog;
  /** The team the session was in, when its records name one, and its own name there. */
  team: { name: string | null; agent: string | null };
  /** Every call that starts an agent, by its id, for a log that is only found by what names it. */
  calls: Map<string, Pending & { by: string | null }>;
  /** A stream carries a subagent's messages itself, each naming the call that started it: by that call's id. */
  streamed: Map<string, Line[]>;
  /** What the records say started each subagent, by its id. */
  parents: Map<string, ParentLink>;
  counts: { replayed: number; meta: number; toolResults: number; otherTools: number; partial: number; thinking: number; spilledFound: number; spilledMissing: number; subagentMissing: number; teammates: number };
}

function ref(ctx: WalkContext, line: Line, recordId?: string | null): Partial<SourceRef> {
  return { entry: ctx.entry, record_index: line.index, ...(recordId ? { record_id: recordId } : {}) };
}

function onToolUse(ctx: WalkContext, line: Line, block: Rec, at: string | null): void {
  const id = str(block.id);
  const name = str(block.name) ?? "";
  const input = isRec(block.input) ? block.input : {};
  const { draft } = ctx;
  const r = ref(ctx, line, id);
  const sub = ctx.subagent;
  let localId: string | null = null;
  let order: number | null = null;
  const filePath = str(input.file_path) ?? str(input.notebook_path);
  if (name === "Bash" && typeof input.command === "string") {
    localId = draft.command({ command: input.command, shell: "bash", tool: name, end: { kind: "not_recorded" }, at, ref: r, subagent: sub });
  } else if (name === "Write" && filePath && typeof input.content === "string") {
    if (/\/\.claude\/plans\/[^/]+\.md$/.test(filePath)) {
      localId = draft.plan({ kind: "proposed_approach", heading: headingOf(input.content), text: input.content, items: planItems(input.content), states_from: "Claude Code's plan file", at, ref: r, subagent: sub });
    } else {
      localId = draft.code({ path: filePath, source: input.content, tool: name, at, ref: r, subagent: sub });
    }
  } else if ((name === "Edit" || name === "MultiEdit") && filePath) {
    order = draft.reserve(); // written when its result arrives: the result keeps the file before the edit
  } else if (name === "NotebookEdit" && filePath && typeof input.new_source === "string") {
    localId = draft.code({ path: filePath, source: null, change: { old_text: "", new_text: input.new_source }, tool: name, at, ref: r, subagent: sub });
  } else if (name === "TodoWrite" && Array.isArray(input.todos)) {
    const items = input.todos.filter(isRec).map((t) => ({ text: str(t.content) ?? "", ...(str(t.status) ? { recorded_state: str(t.status) as string } : {}) }));
    localId = draft.plan({ kind: "task_list", text: items.map((i) => `- ${i.text}`).join("\n"), items, states_from: "Claude Code's to-do list", at, ref: r, subagent: sub });
  } else if (name === "ExitPlanMode" && typeof input.plan === "string") {
    localId = draft.plan({ kind: "proposed_approach", heading: headingOf(input.plan), text: input.plan, items: planItems(input.plan), states_from: "Claude Code's plan mode", at, ref: r, subagent: sub });
  } else if (AGENT_CALLS.has(name)) {
    order = draft.reserve();
  } else {
    ctx.counts.otherTools += 1;
  }
  if (sub === null) {
    const turn = turnOf(ctx);
    if (AGENT_CALLS.has(name) && !teammateIn(input)) ctx.started.add(turn, str(input.subagent_type));
    if (localId && draft.node(localId)?.payload.variant === "plan") ctx.started.plan(turn);
    // A job set to run once goes round nothing.
    if (name === "CronCreate" && input.recurring !== false) ctx.repeats.set("schedule", name, str(input.prompt), turn === null ? null : { turn });
  }
  // RT-10: every call by its name; an MCP tool with the server its name carries.
  const mcp = mcpName(name);
  draft.tool(mcp?.name ?? name, { server: mcp?.server, subagent: sub });
  if (id) {
    const call: Pending = { localId, name, input, step: draft.openStep, order };
    ctx.pending.set(id, call);
    if (AGENT_CALLS.has(name)) ctx.calls.set(id, { ...call, by: sub });
  }
}

const AGENT_CALLS = new Set(["Task", "Agent"]);

/** A call that adds a teammate, whose work is a session of its own. */
function teammateIn(input: Rec): { team: string; name: string } | null {
  const [team, name] = [str(input.team_name)?.trim(), str(input.name)?.trim()];
  return team && name ? { team, name } : null;
}

/** LP-08: what the records say of who started whom, wherever they stand: a result, a progress record or a hook's own fields. */
function parentsIn(lines: Line[], into: Map<string, ParentLink>): void {
  for (const { rec } of lines) {
    const message = isRec(rec.message) ? rec.message : {};
    const result = isRec(rec.toolUseResult) ? rec.toolUseResult : {};
    // A message's own `agentId` is who wrote it, not whom it started.
    const own = isRec(rec.data) ? rec.data : isRec(rec.attachment) ? rec.attachment : "message" in rec ? {} : rec;
    const answered = arr(message.content).filter((b) => isRec(b) && b.type === "tool_result").map((b) => str((b as Rec).tool_use_id))[0];
    const agent = str(result.agentId) ?? str(result.agent_id) ?? str(own.agentId) ?? str(own.agent_id);
    const call = answered ?? str(rec.parentToolUseID) ?? str(own.parentToolUseID) ?? str(own.toolUseID) ?? str(own.tool_use_id);
    const prompt = str(own.prompt_id) ?? str(own.promptId);
    if (!agent || (!call && !prompt)) continue;
    const held = into.get(agent) ?? {};
    into.set(agent, { ...(call ? { call } : null), ...(prompt ? { prompt } : null), ...held });
  }
}

/** RT-06: a subagent's own model, and the messages in its transcript: each one sent to it, and each one it wrote, once. */
function conversationOf(lines: Line[]): { model: string | null; messages: number } {
  let model: string | null = null;
  const seen = new Set<string>();
  for (const { rec, index } of lines) {
    const message = isRec(rec.message) ? rec.message : {};
    if (rec.type === "assistant") {
      const ran = str(message.model);
      if (ran && ran !== "<synthetic>") model ??= ran;
      seen.add(`a:${str(message.id) ?? str(rec.uuid) ?? index}`);
    } else if (rec.type === "user" && !arr(message.content).some((block) => isRec(block) && block.type === "tool_result")) {
      seen.add(`u:${str(rec.uuid) ?? index}`);
    }
  }
  return { model, messages: seen.size };
}

function onToolResult(ctx: WalkContext, line: Line, rec: Rec, block: Rec, at: string | null): void {
  ctx.counts.toolResults += 1;
  const id = str(block.tool_use_id);
  const pending = id ? ctx.pending.get(id) : undefined;
  if (!pending || !id) return;
  ctx.pending.delete(id);
  const { draft } = ctx;
  const meta = isRec(rec.toolUseResult) ? rec.toolUseResult : {};
  const isError = block.is_error === true;
  let text = resultText(block.content);

  // A spilled output is read from the bundle's own tool-results/ entry, by name, and nowhere else.
  const spilled = text.match(SPILLED);
  if (spilled) {
    const entry = entryNamed(ctx.bundle, `tool-results/${spilled[2]}`);
    if (entry) {
      text = entryText(entry);
      ctx.counts.spilledFound += 1;
    } else {
      ctx.counts.spilledMissing += 1;
      noteLoss(draft.reading, "spilled_output_not_supplied");
    }
  }

  if (pending.name === "Bash" && pending.localId) {
    const stdout = str(meta.stdout);
    const stderr = str(meta.stderr);
    const output = spilled ? text : stdout !== null || stderr !== null ? [stdout, stderr].filter((s) => s).join("\n") : text;
    draft.completeCommand(pending.localId, { end: exitOf(text, isError, meta.interrupted === true), output });
    return;
  }
  if ((pending.name === "Edit" || pending.name === "MultiEdit") && !isError) {
    const filePath = str(pending.input.file_path) ?? "";
    const edits = pending.name === "Edit"
      ? [{ old: str(pending.input.old_string) ?? "", neu: str(pending.input.new_string) ?? "", all: pending.input.replace_all === true }]
      : arr(pending.input.edits).filter(isRec).map((e) => ({ old: str(e.old_string) ?? "", neu: str(e.new_string) ?? "", all: e.replace_all === true }));
    const source = applyEdits(str(meta.originalFile), edits);
    const change = { old_text: edits.map((e) => e.old).join("\n…\n"), new_text: edits.map((e) => e.neu).join("\n…\n") };
    draft.within(pending.step, () =>
      draft.code({ path: filePath, source, change: source === null ? change : null, tool: pending.name, at, ref: ref(ctx, line, id), subagent: ctx.subagent, order: pending.order })
    );
    return;
  }
  if (AGENT_CALLS.has(pending.name)) {
    const agentId = str(meta.agentId) ?? str(meta.agent_id) ?? [...ctx.parents].find(([, by]) => by.call === id)?.[0] ?? null;
    const mate = teammateIn(pending.input);
    if (mate) {
      ctx.counts.teammates += 1;
      if (agentId) ctx.readSubagents.add(`subagents/agent-${agentId}.jsonl`);
      draft.within(pending.step, () =>
        draft.subagent({ agent_id: str(meta.teammate_id) ?? agentId ?? id, title: mate.name, task: str(pending.input.prompt), messages: 0, at, ref: ref(ctx, line, id), started_by: ctx.subagent, order: pending.order, teammate: mate }));
      return;
    }
    const streamed = ctx.streamed.get(id);
    if (streamed) {
      draft.within(pending.step, () =>
        draft.subagent({ agent_id: id, title: str(pending.input.description), task: str(pending.input.prompt), ...conversationOf(streamed), returned: firstSaid(text), at, ref: ref(ctx, line, id), started_by: ctx.subagent, order: pending.order }));
      return;
    }
    if (!agentId) return;
    const entry = entryNamed(ctx.bundle, `subagents/agent-${agentId}.jsonl`);
    if (!entry) {
      ctx.counts.subagentMissing += 1;
      noteLoss(draft.reading, "subagent_log_not_supplied");
      return;
    }
    readSubagent(ctx, { agentId, entry, call: pending, by: ctx.subagent, returned: text, at, ref: ref(ctx, line, id) });
  }
}

const firstSaid = (text: string | null): string | null => text?.split("\n").map((said) => said.trim()).find((said) => said !== "") ?? null;

/** A subagent's card at the place its call was made, then its own work. No call: the step is known, and where in it is not. */
function readSubagent(ctx: WalkContext, { agentId, entry, call, step = call?.step ?? null, by, returned, at, ref: from }: { agentId: string; entry: BundleEntry; call: Pending | null; step?: Pending["step"]; by: string | null; returned: string | null; at: string | null; ref: Partial<SourceRef> }): void {
  ctx.readSubagents.add(entry.name);
  const { lines } = jsonLines(entryText(entry));
  parentsIn(lines, ctx.parents);
  ctx.draft.within(step, () => {
    ctx.draft.subagent({
      agent_id: agentId,
      title: call ? str(call.input.description) : null,
      task: call ? str(call.input.prompt) : null,
      ...conversationOf(lines),
      returned: firstSaid(returned),
      at,
      ref: from,
      started_by: by,
      order: call?.order ?? null,
    });
    walk({ ...ctx, entry: entry.name, subagent: agentId, pending: new Map() }, lines);
  }, { ordered: call !== null });
}

/** The step a record falls in, by its turn; null before the first prompt. */
const turnOf = (ctx: WalkContext): number | null => ctx.draft.openStep?.source_ref.index ?? null;

/** Claude Code's own loop: the words `/loop` was given, without how often. */
function loopedPrompt(text: string): string | null {
  if (!/<command-name>\/loop<\/command-name>/.test(text)) return null;
  const given = text.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1].trim() ?? "";
  return given.replace(/^\d+\s*(?:s|m|h|d)\s+/i, "") || null;
}

/** The hook that sent the harness back to work, in Claude Code's own words. */
const hookOf = (text: string): string | null => text.match(/^\s*(Stop|SubagentStop|TaskCompleted|TeammateIdle) hook feedback:/)?.[1] ?? null;

function onUser(ctx: WalkContext, line: Line, rec: Rec, at: string | null): void {
  const message = isRec(rec.message) ? rec.message : {};
  const content = message.content;
  let hadResult = false;
  for (const block of arr(content)) {
    if (isRec(block) && block.type === "tool_result") {
      hadResult = true;
      onToolResult(ctx, line, rec, block, at);
    }
  }
  if (hadResult) return;
  const text = personText(content);
  if (text === null) return;
  const not = notAPrompt(rec, text);
  if (not === "interruption") {
    for (const [id, p] of ctx.pending) {
      if (p.localId && p.name === "Bash") ctx.draft.completeCommand(p.localId, { end: { kind: "interrupted" } });
      ctx.pending.delete(id);
    }
    return;
  }
  if (not === "compaction_summary") {
    ctx.draft.session("compaction", null, at);
    return;
  }
  const main = ctx.subagent === null && rec.isSidechain !== true;
  if (not !== null) {
    const hook = main && not === "meta" ? hookOf(text) : null;
    if (hook) ctx.repeats.turn("hook", hook, turnOf(ctx));
    else if (main) ctx.repeats.sent(text, turnOf(ctx));
    ctx.counts.meta += 1;
    return;
  }
  // A subagent's or a sidechain's "user" message is the tool's input, never the person's.
  if (ctx.subagent !== null || rec.isSidechain === true || (ctx.stream && str(rec.parent_tool_use_id))) {
    ctx.counts.meta += 1;
    return;
  }
  ctx.draft.prompt(text, at, ref(ctx, line, str(rec.uuid)));
  ctx.repeats.sent(text, turnOf(ctx));
  const looped = loopedPrompt(text);
  if (looped) {
    // The command sends its words at once, and then again.
    const turn = turnOf(ctx);
    ctx.repeats.set("loop", "/loop", looped, turn === null ? null : { turn });
    ctx.repeats.sent(looped, turn);
  }
  const images = imagesOf(content);
  if (images.length > 0) {
    const step = ctx.draft.openStep;
    if (step) step.payload.items = images;
  }
  const mode = str(rec.permissionMode);
  if (mode) ctx.draft.session("permission_mode", mode, at);
}

function onAssistant(ctx: WalkContext, line: Line, rec: Rec, at: string | null): void {
  const message = isRec(rec.message) ? rec.message : {};
  const messageId = str(message.id) ?? str(rec.uuid) ?? `line-${line.index}`;
  const model = str(message.model);
  if (model && ctx.subagent === null && model !== "<synthetic>") ctx.draft.session("model", model, at);
  const firstOfMessage = !ctx.seenBlocks.has(`m:${messageId}`);
  ctx.seenBlocks.add(`m:${messageId}`);
  let repliedHere = !firstOfMessage;
  arr(message.content).forEach((block) => {
    if (!isRec(block)) return;
    const key = block.type === "tool_use" ? `t:${str(block.id)}` : `b:${messageId}:${block.type}:${sha256Text(JSON.stringify(block))}`;
    if (ctx.seenBlocks.has(key)) return; // the same block saved twice, or a partial message completed later
    ctx.seenBlocks.add(key);
    if (block.type === "text" && typeof block.text === "string") {
      if (ctx.subagent !== null) return; // a subagent's prose is its own, not the step's reply
      ctx.draft.reply(block.text, repliedHere);
      repliedHere = true;
    } else if (block.type === "tool_use") {
      onToolUse(ctx, line, block, at);
    } else if (block.type === "thinking" || block.type === "redacted_thinking") {
      ctx.counts.thinking += 1;
    }
  });
}

function onRecord(ctx: WalkContext, line: Line): void {
  const { rec } = line;
  const type = str(rec.type);
  const at = str(rec.timestamp);
  const parent = ctx.stream && ctx.subagent === null ? str(rec.parent_tool_use_id) : null;
  if (parent && (type === "user" || type === "assistant")) {
    if (!ctx.streamed.get(parent)?.some((held) => held.rec.uuid === rec.uuid && rec.uuid !== undefined)) ctx.streamed.set(parent, [...(ctx.streamed.get(parent) ?? []), line]);
    ctx.draft.within(ctx.calls.get(parent)?.step ?? ctx.draft.openStep, () => onRecord({ ...ctx, subagent: parent }, line));
    return;
  }
  // A resumed session carries records it already holds: the same uuid is read once.
  const uuid = str(rec.uuid);
  if (uuid) {
    if (ctx.seenBlocks.has(`u:${uuid}`)) {
      ctx.counts.replayed += 1;
      return;
    }
    ctx.seenBlocks.add(`u:${uuid}`);
  }
  if (ctx.subagent === null) {
    const cwd = str(rec.cwd);
    if (cwd) {
      if (ctx.draft.cwd === null) ctx.draft.cwd = cwd;
      ctx.draft.session("cwd", cwd.split(/[\\/]/).filter(Boolean).pop() ?? null, at);
    }
    const branch = str(rec.gitBranch);
    if (branch) ctx.draft.session("branch", branch, at);
    ctx.team.name ??= str(rec.teamName);
    ctx.team.agent ??= str(rec.agentName);
    const version = str(rec.version);
    if (version) ctx.draft.session("version", version, at);
  }
  switch (type) {
    case "user":
      onUser(ctx, line, rec, at);
      return;
    case "assistant":
      onAssistant(ctx, line, rec, at);
      return;
    case "system": {
      if (rec.subtype === "compact_boundary") ctx.draft.session("compaction", null, at);
      if (rec.subtype === "init" && ctx.subagent === null) {
        const model = str(rec.model);
        if (model) ctx.draft.session("model", model, at);
        const cwd = str(rec.cwd);
        if (cwd && ctx.draft.cwd === null) {
          ctx.draft.cwd = cwd;
          ctx.draft.session("cwd", cwd.split(/[\\/]/).filter(Boolean).pop() ?? null, at);
        }
        const mode = str(rec.permissionMode);
        if (mode) ctx.draft.session("permission_mode", mode, at);
        const version = str(rec.claude_code_version);
        if (version) ctx.draft.session("version", version, at);
      }
      return;
    }
    case "stream_event":
      ctx.counts.partial += 1; // a partial; the complete message is its own record
      return;
    case "result":
      return; // totals for the run: never added to anything
    default:
      if (type !== null && TRANSCRIPT_TYPES.has(type)) return; // titles, file-history snapshots and the rest: kept in the source
      noteLoss(ctx.draft.reading, "unknown_record_type");
  }
}

function walk(ctx: WalkContext, lines: Line[]): void {
  for (const line of lines) onRecord(ctx, line);
  // Calls whose result never came: their end stays "not recorded".
  let open = 0;
  for (const [, p] of ctx.pending) if (p.name === "Bash") open += 1;
  noteLoss(ctx.draft.reading, "result_not_recorded", open);
}

// -----------------------------------------------------------------------------
// Parse
// -----------------------------------------------------------------------------

export function parseClaudeCode(file: IntakeFile, options: ParseOptions): { envelope: ParseResult<DetectedFormat, Source, "prompt">; reading: ReaderReading; sessionId: string | null; recognised: boolean } {
  const bundle = bundleOf(file);
  const reading = emptyReading();
  const { lines, unreadable } = jsonLines(file.text);
  const profile = profileOf(lines);
  const format: DetectedFormat = profile?.format ?? "claude_code_transcript";
  const draft = new SessionDraft<Source>(SOURCE, options.session_id, "Claude Code", reading);
  const mainName = bundle.selected[0] ?? "session.jsonl";
  const ctx: WalkContext = {
    draft,
    bundle,
    entry: mainName,
    subagent: null,
    stream: format === "claude_code_stream",
    pending: new Map(),
    seenBlocks: new Set(),
    readSubagents: new Set(),
    repeats: new RepeatLog(),
    started: new StartLog(),
    team: { name: null, agent: null },
    calls: new Map(),
    parents: new Map(),
    streamed: new Map(),
    counts: { replayed: 0, meta: 0, toolResults: 0, otherTools: 0, partial: 0, thinking: 0, spilledFound: 0, spilledMissing: 0, subagentMissing: 0, teammates: 0 },
  };
  parentsIn(lines, ctx.parents);
  for (const entry of bundle.entries) if (/(^|\/)hooks?[^/]*\.jsonl$/i.test(entry.name) && entry.name !== mainName) parentsIn(jsonLines(entryText(entry)).lines, ctx.parents);
  ctx.repeats.scheduled(bundle.entries);
  if (profile) walk(ctx, lines);

  // Subagent logs no call's result named. One whose parent a record does name goes in the step that started it; the rest are on the
  // session, said once: a time is no parent. A teammate's log is a session of its own.
  const unlinked: BundleEntry[] = [];
  let mates = 0;
  // Until none is left that names its parent: a log read here can hold the call that started another one.
  for (let left = bundle.entries, size = -1; left.length !== size;) {
    size = left.length;
    left = left.filter((entry) => {
      if (!entry.name.startsWith("subagents/") || !entry.name.endsWith(".jsonl") || ctx.readSubagents.has(entry.name)) return false;
      const agentId = agentIdOf(entry);
      const from = ctx.parents.get(agentId);
      const call = from?.call ? ctx.calls.get(from.call) : undefined;
      const step = call?.step ?? (from?.prompt ? draft.events.find((event) => event.source_ref.record_id === from.prompt) : undefined) ?? null;
      if (!step) return true;
      readSubagent(ctx, { agentId, entry, call: call ?? null, step, by: call?.by ?? null, returned: null, at: null, ref: { entry: entry.name } });
      return false;
    });
    if (left.length === size) unlinked.push(...left);
  }
  for (const entry of [...unlinked]) {
    const own = jsonLines(entryText(entry)).lines;
    if (own.some(({ rec }) => str(rec.teamName) && str(rec.agentName))) {
      mates += 1;
      unlinked.splice(unlinked.indexOf(entry), 1);
      continue;
    }
    draft.within(null, () => walk({ ...ctx, entry: entry.name, subagent: agentIdOf(entry), pending: new Map() }, own));
  }
  if (mates > 0) reading.missing_references.push(`${mates} teammate ${mates === 1 ? "log is" : "logs are"} in the bundle: each is a session of its own, to add by itself.`);
  noteLag(bundle, draft);
  const repeats = ctx.repeats.found(draft, bundle);
  draft.finish();

  noteLoss(reading, "unreadable_line", unreadable);
  noteLoss(reading, "thinking_not_carried", ctx.counts.thinking);
  const sessionIds = new Set(lines.map((l) => str(l.rec.sessionId) ?? str(l.rec.session_id)).filter((s): s is string => s !== null));
  const version = draft.sessionEvents.find((e) => e.kind === "version")?.value ?? null;
  if (profile) {
    reading.recognition.push(
      `${format === "claude_code_stream" ? "Claude Code stream-json output" : "Claude Code saved session log"}${version ? `, version ${version}` : ""}: ${profile.seen}, ${lines.length} records.`,
    );
    reading.recognition.push(`${draft.stepCount} prompts, ${draft.nodes.length} pieces inside them, ${ctx.counts.toolResults} tool results paired by id.`);
    if (ctx.readSubagents.size + unlinked.length > 0) reading.recognition.push(`${ctx.readSubagents.size + unlinked.length} subagent logs read from the bundle.`);
    if (ctx.counts.teammates > 0) reading.recognition.push(`${ctx.counts.teammates} ${ctx.counts.teammates === 1 ? "teammate" : "teammates"} started: each one's work is a session of its own.`);
    if (ctx.counts.spilledFound > 0) reading.recognition.push(`${ctx.counts.spilledFound} spilled outputs read from the bundle's tool-results.`);
    if (ctx.counts.otherTools > 0) reading.recognition.push(`${ctx.counts.otherTools} other tool calls (reads, searches) stay in the source.`);
    if (ctx.counts.meta > 0) reading.recognition.push(`${ctx.counts.meta} user-shaped records were not the person's words.`);
    if (ctx.counts.replayed > 0) reading.recognition.push(`${ctx.counts.replayed} records repeated by a resume were read once.`);
    if (ctx.counts.partial > 0) reading.recognition.push(`${ctx.counts.partial} partial stream events skipped; their complete messages were read.`);
  }
  if (ctx.counts.subagentMissing > 0) reading.missing_references.push(`${ctx.counts.subagentMissing} subagent ${ctx.counts.subagentMissing === 1 ? "log" : "logs"} named in the session but not in the bundle.`);
  if (ctx.counts.spilledMissing > 0) reading.missing_references.push(`${ctx.counts.spilledMissing} spilled ${ctx.counts.spilledMissing === 1 ? "output" : "outputs"} named in the session but not in the bundle.`);
  if (unlinked.length > 0) reading.grouping_doubts.push(`${unlinked.length} subagent ${unlinked.length === 1 ? "log" : "logs"} in the bundle that no call in the session named: Producing step not recorded.`);
  if (format === "claude_code_stream" && draft.stepCount === 0 && profile) {
    reading.grouping_doubts.push("The stream holds no prompt: the prompt was given to the command, not recorded in its output.");
    noteLoss(reading, "prompt_not_in_stream");
  }
  if (sessionIds.size > 1) reading.grouping_doubts.push(`The log names ${sessionIds.size} session ids; it was read as one session.`);

  const place = placeOf({
    cwd: draft.cwd,
    log: sessionIds.size === 1 ? [...sessionIds][0] : null,
    branch: draft.sessionEvents.find((e) => e.kind === "branch")?.value,
    times: lines.map((l) => str(l.rec.timestamp)),
    launched_from: ctx.team.name ? `team:${ctx.team.name}` : null,
    agent: ctx.team.agent,
    bundle,
    nodes: draft.nodes,
  });
  const started = ctx.started.found();
  const warnings = lossWarnings(reading);
  const envelope: ParseResult<DetectedFormat, Source, "prompt"> = {
    events: draft.events,
    nodes: draft.nodes,
    summary: {
      session_id: options.session_id,
      source_hint: options.source_hint ?? null,
      detected_format: format,
      detected_labels: { user: ["user"], assistant: ["assistant"] },
      turn_count: draft.turn,
      user_turn_count: draft.userTurns,
      assistant_turn_count: draft.assistantTurns,
      event_count: draft.events.length,
      node_count: draft.nodes.length,
      character_count: file.text.length,
      line_count: file.text === "" ? 0 : file.text.split("\n").length,
      proposed_title: null,
      proposed_outcome: null,
    },
    warnings,
    capture: { harness: "claude-code", kind: "session_log", format, version: version },
    session_events: draft.sessionEvents,
    ...(place ? { place } : {}),
    ...(repeats.length > 0 ? { repeats } : {}),
    ...(started.length > 0 ? { started } : {}),
  };
  return {
    envelope,
    reading,
    sessionId: sessionIds.size === 1 ? [...sessionIds][0] : null,
    recognised: profile !== null && (draft.events.length > 0 || draft.nodes.length > 0),
  };
}

export const claudeCodeReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "Claude Code session",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    const t = file.text.trimStart();
    if (!t.startsWith("{")) return detection(0, "Not JSON Lines.");
    const { lines } = jsonLines(file.text.slice(0, 2_000_000));
    const profile = profileOf(lines);
    if (!profile) return detection(0, "JSON Lines without Claude Code's session records.");
    return detection(profile.score, profile.seen);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseClaudeCode(file, options);
    return readerResult(
      claudeCodeReader,
      read.recognised ? READ_OUTCOME.SESSION : READ_OUTCOME.UNRECOGNISED,
      read.envelope,
      read.sessionId,
      read.reading,
    );
  },
};
