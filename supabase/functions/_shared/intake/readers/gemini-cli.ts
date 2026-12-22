// =============================================================================
// buildgallery — the Gemini CLI reader (MC-12)
// =============================================================================
// Reads a Gemini CLI session file (`~/.gemini/tmp/<project>/chats/session-*`).
// Research 02, section 9.4 is the specification, read against the pinned
// source: `packages/core/src/services/chatRecordingTypes.ts` and the loader in
// `chatRecordingService.ts` (`processLine`), gemini-cli v0.64.0.
//
// A REDUCER, NOT A LIST READ. The file is JSON Lines of operations, applied in
// order exactly as Gemini CLI's own loader applies them:
//
//   { sessionId, projectHash, … }    the session's metadata (first line)
//   { id, timestamp, type, content } a message; a later record with the same
//                                    id replaces it where it stands
//   { $set: { … } }                  metadata; a `messages` array in it is a
//                                    full checkpoint and replaces every message
//   { $patch: { … } }                `id` with `content` or tool results,
//                                    `updates[]`, `removeIds[]`, and `orderIds[]`
//                                    (those ids move to the end, in that order)
//   { $rewindTo: id }                that message and everything after it are
//                                    gone; an id it does not hold clears all
//
// The older form, one JSON ConversationRecord, is read as one checkpoint.
//
// A REWIND IS A BRANCH. What it removed is kept as a branch from the last turn
// still standing, offered in review, never read as prompts that followed.
//
// THE HISTORY STAYS APART from the conversation rebuilt from it: every
// operation is listed in `source_history` (its line, its name, the ids it
// names), and the session is what the operations leave.
//
// DERIVED TEXT IS NOT A PROMPT. `summary` and `memoryScratchpad` were written
// by the harness about the session; neither is ever read as what was asked.
//
// WHERE THINGS LAND, by the tile rule (`pieces.ts`): `run_shell_command` is a
// command inside its step, `write_file` and `replace` are code, `write_todos`
// is a plan. Token counts are recorded per message and never added up.
// =============================================================================

import type { ParseOptions, ParseResult, ProposedBranch, SourceOperation, SourceRef } from "../envelope.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import { lossWarnings } from "../losses.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderReading, ReaderResult, SchemaProvenance } from "../reader.ts";
import { jsonLines } from "./claude-code.ts";
import { SessionDraft } from "./pieces.ts";
import type { CommandEnd } from "./pieces.ts";

export const READER_VERSION = "1.0.0";

const SOURCE = "gemini-cli";
type Source = typeof SOURCE;
type DetectedFormat = "gemini_cli_jsonl" | "gemini_cli_json";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "gemini_cli_jsonl",
    source:
      "Gemini CLI's session JSON Lines: ConversationRecord, MessageRecord, MessagePatchRecord, MetadataUpdateRecord and RewindRecord in packages/core/src/services/chatRecordingTypes.ts, applied as processLine in chatRecordingService.ts applies them (research 02, section 9.4)",
    identifier: "google-gemini/gemini-cli v0.64.0",
    read_on: "2026-12-19",
  },
  {
    format: "gemini_cli_json",
    source: "Gemini CLI's earlier session file: one JSON ConversationRecord, read as parseLegacyContentFallback reads it",
    identifier: "google-gemini/gemini-cli v0.64.0",
    read_on: "2026-12-19",
  },
];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const MESSAGE_TYPES = new Set(["user", "gemini", "info", "error", "warning"]);
const isMessage = (r: Rec): boolean => typeof r.id === "string" && !("$patch" in r) && typeof r.type === "string" && MESSAGE_TYPES.has(r.type);
const isMetadataLine = (r: Rec): boolean => typeof r.sessionId === "string" && typeof r.projectHash === "string";

/** Text parts of a PartListUnion; thoughts and calls are not text. */
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  const parts = Array.isArray(content) ? content : isRec(content) ? [content] : [];
  return parts
    .map((p) => (typeof p === "string" ? p : isRec(p) && typeof p.text === "string" && p.thought !== true ? p.text : ""))
    .filter((t) => t !== "")
    .join("");
}

/** A tool result's output text, from functionResponse parts or plain text. */
function resultText(result: unknown): string | null {
  const parts = Array.isArray(result) ? result : isRec(result) ? [result] : typeof result === "string" ? [result] : [];
  const out: string[] = [];
  for (const p of parts) {
    if (typeof p === "string") out.push(p);
    else if (isRec(p) && isRec(p.functionResponse)) {
      const response = isRec(p.functionResponse.response) ? p.functionResponse.response : {};
      const o = str(response.output) ?? str(response.error) ?? str(response.llmContent);
      if (o !== null) out.push(o);
    } else if (isRec(p) && typeof p.text === "string") out.push(p.text);
  }
  return out.length > 0 ? out.join("\n") : null;
}

/** Profiles, from content. */
function profileOf(text: string): { format: DetectedFormat; score: number; seen: string } | null {
  const t = text.trimStart();
  if (!t.startsWith("{")) return null;
  const { lines } = jsonLines(text.slice(0, 2_000_000));
  let meta = 0;
  let ops = 0;
  let geminiMessages = 0;
  let messages = 0;
  for (const { rec } of lines.slice(0, 400)) {
    if (isMetadataLine(rec)) meta += 1;
    else if (typeof rec.$rewindTo === "string" || isRec(rec.$patch) || isRec(rec.$set)) ops += 1;
    else if (isMessage(rec)) {
      messages += 1;
      if (rec.type === "gemini") geminiMessages += 1;
    }
  }
  if (lines.length > 1 && (meta > 0 || (messages > 0 && (ops > 0 || geminiMessages > 0)))) {
    return {
      format: "gemini_cli_jsonl",
      score: meta > 0 ? 0.95 : 0.8,
      seen: `${meta > 0 ? "a sessionId and projectHash line, " : ""}${messages} message records${ops > 0 ? `, ${ops} $set, $patch or $rewindTo operations` : ""}`,
    };
  }
  try {
    const whole = JSON.parse(text);
    if (isRec(whole) && isMetadataLine(whole) && Array.isArray(whole.messages)) {
      return { format: "gemini_cli_json", score: 0.95, seen: `one ConversationRecord with ${whole.messages.length} messages` };
    }
  } catch {
    // not one JSON document
  }
  if (lines.length === 1 && isMetadataLine(lines[0].rec)) return { format: "gemini_cli_jsonl", score: 0.9, seen: "a sessionId and projectHash line" };
  return null;
}

interface Held {
  rec: Rec;
  index: number;
}

/** The reducer: Gemini CLI's own `processLine`, keeping what it removes. */
export function reduceGeminiSession(lines: { rec: Rec; index: number }[]): {
  messages: Held[];
  metadata: Rec;
  history: SourceOperation[];
  rewinds: { after: string | null; removed: Held[]; index: number }[];
  unknown: number;
} {
  const messages = new Map<string, Held>();
  let metadata: Rec = {};
  const history: SourceOperation[] = [];
  const rewinds: { after: string | null; removed: Held[]; index: number }[] = [];
  let unknown = 0;

  const patchOne = (patch: Rec) => {
    const id = str(patch.id);
    const held = id ? messages.get(id) : undefined;
    if (!held) return;
    const rec = { ...held.rec };
    if ("content" in patch && patch.content !== undefined) rec.content = patch.content;
    if (Array.isArray(patch.toolCalls) && rec.type === "gemini" && Array.isArray(rec.toolCalls)) {
      rec.toolCalls = (rec.toolCalls as unknown[]).map((tc) => {
        if (!isRec(tc)) return tc;
        const p = (patch.toolCalls as unknown[]).find((x) => isRec(x) && x.id === tc.id);
        return isRec(p) && "result" in p ? { ...tc, result: p.result } : tc;
      });
    }
    messages.set(id as string, { rec, index: held.index });
  };

  for (const { rec, index } of lines) {
    if (typeof rec.$rewindTo === "string") {
      const target = rec.$rewindTo;
      const ids = [...messages.keys()];
      const at = ids.indexOf(target);
      const cut = at === -1 ? 0 : at;
      const removed = ids.slice(cut).map((id) => messages.get(id) as Held);
      for (const h of removed) messages.delete(str(h.rec.id) as string);
      rewinds.push({ after: cut > 0 ? ids[cut - 1] : null, removed, index });
      history.push({ record_index: index, op: "rewind", ids: [target] });
    } else if (isRec(rec.$patch)) {
      const p = rec.$patch;
      if (typeof p.id === "string") patchOne(p);
      const updates = arr(p.updates).filter(isRec);
      for (const u of updates) if (typeof u.id === "string") patchOne(u);
      const patched = [...(typeof p.id === "string" ? [p.id] : []), ...updates.map((u) => str(u.id)).filter((x): x is string => x !== null)];
      if (patched.length > 0) history.push({ record_index: index, op: "patch", ids: patched });
      const removeIds = arr(p.removeIds).filter((x): x is string => typeof x === "string");
      for (const id of removeIds) messages.delete(id);
      if (removeIds.length > 0) history.push({ record_index: index, op: "remove", ids: removeIds });
      const orderIds = arr(p.orderIds).filter((x): x is string => typeof x === "string" && messages.has(x));
      if (Array.isArray(p.orderIds)) {
        const ordered = new Set(orderIds);
        const rest = [...messages.entries()].filter(([id]) => !ordered.has(id));
        const moved = orderIds.map((id) => [id, messages.get(id) as Held] as const);
        messages.clear();
        for (const [id, h] of [...rest, ...moved]) messages.set(id, h);
        history.push({ record_index: index, op: "order", ids: orderIds });
      }
    } else if (isMessage(rec)) {
      // A record with an id already held replaces it where it stands (a Map keeps its place).
      const id = rec.id as string;
      messages.set(id, { rec, index });
      history.push({ record_index: index, op: "message", ids: [id] });
    } else if (isRec(rec.$set)) {
      const set = rec.$set;
      if (Array.isArray(set.messages)) {
        messages.clear();
        for (const m of set.messages) if (isRec(m) && isMessage(m)) messages.set(m.id as string, { rec: m, index });
        history.push({ record_index: index, op: "checkpoint" });
      } else history.push({ record_index: index, op: "set" });
      const rest: Rec = { ...set };
      delete rest.messages;
      metadata = { ...metadata, ...rest };
    } else if (isMetadataLine(rec)) {
      const rest: Rec = { ...rec };
      delete rest.messages;
      metadata = { ...metadata, ...rest };
      for (const m of arr(rec.messages)) if (isRec(m) && isMessage(m)) messages.set(m.id as string, { rec: m, index });
      history.push({ record_index: index, op: "metadata" });
    } else {
      unknown += 1;
      history.push({ record_index: index, op: "unknown" });
    }
  }
  return { messages: [...messages.values()], metadata, history, rewinds, unknown };
}

const SHELL = new Set(["run_shell_command", "shell"]);
const WRITE = new Set(["write_file"]);
const EDIT = new Set(["replace", "edit"]);
const TODOS = new Set(["write_todos"]);

/** Exit code and output from the shell tool's result text, where it writes them. */
function shellResult(text: string | null, status: string | null): { end: CommandEnd; output: string | null } {
  if (status === "cancelled") return { end: { kind: "interrupted" }, output: text };
  if (text === null) return { end: { kind: "not_recorded" }, output: null };
  const exit = text.match(/^Exit Code:\s*(-?\d+)/m);
  const out = text.match(/^Output:\s?([\s\S]*?)(?:\n(?:Error|Exit Code|Signal|Background PIDs|Process Group PGID):|$)/m);
  return {
    end: exit ? { kind: "exit", code: Number(exit[1]) } : { kind: "not_recorded" },
    output: out ? out[1].replace(/\n$/, "") : text,
  };
}

export function parseGeminiCli(file: IntakeFile, options: ParseOptions): { envelope: ParseResult<DetectedFormat, Source, "prompt">; reading: ReaderReading; sessionId: string | null; recognised: boolean } {
  const bundle = bundleOf(file);
  const entry = bundle.selected[0] ?? "session.jsonl";
  const reading = emptyReading();
  const profile = profileOf(file.text);
  const format: DetectedFormat = profile?.format ?? "gemini_cli_jsonl";
  let lines: { rec: Rec; index: number }[];
  let unreadable = 0;
  if (format === "gemini_cli_json") {
    lines = [];
    try {
      const whole = JSON.parse(file.text);
      if (isRec(whole)) lines = [{ rec: whole, index: 1 }];
    } catch {
      unreadable = 1;
    }
  } else {
    const read = jsonLines(file.text);
    lines = read.lines;
    unreadable = read.unreadable;
  }

  const reduced = reduceGeminiSession(lines);
  const draft = new SessionDraft<Source>(SOURCE, options.session_id, "Gemini CLI", reading);
  const meta = reduced.metadata;
  const sessionId = str(meta.sessionId);
  const turnOf = new Map<string, number>();
  let notes = 0;
  let otherTools = 0;
  let thoughts = 0;
  let pending = 0;

  // The workspace folders added during the session; the first is where commands are placed against.
  for (const dir of arr(meta.directories)) {
    if (typeof dir !== "string") continue;
    if (draft.cwd === null) draft.cwd = dir;
    draft.session("cwd", dir.split(/[\\/]/).filter(Boolean).pop() ?? null, str(meta.startTime));
  }

  const refOf = (index: number, id?: string | null): Partial<SourceRef> => ({ entry, record_index: index, ...(id ? { record_id: id } : {}) });

  for (const { rec, index } of reduced.messages) {
    const id = str(rec.id);
    const at = str(rec.timestamp);
    const type = str(rec.type);
    if (type === "user") {
      // What the person saw and typed, when the record keeps it apart from the model-facing content.
      const display = rec.displayContent !== undefined ? textOf(rec.displayContent) : null;
      draft.prompt(display ?? textOf(rec.content), at, refOf(index, id));
    } else if (type === "gemini") {
      const model = str(rec.model);
      if (model) draft.session("model", model, at);
      thoughts += arr(rec.thoughts).length;
      draft.reply(textOf(rec.content));
      for (const tc of arr(rec.toolCalls)) {
        if (!isRec(tc)) continue;
        const name = str(tc.name) ?? "";
        const args = isRec(tc.args) ? tc.args : {};
        const callAt = str(tc.timestamp) ?? at;
        const callId = str(tc.id);
        const status = str(tc.status);
        const agent = str(tc.agentId);
        // RT-10: every call by its name; an MCP tool is `mcp_server_tool`, which doesn't say where the server's name ends.
        draft.tool(name, { outside: name.startsWith("mcp_"), subagent: agent });
        if (SHELL.has(name) && typeof args.command === "string") {
          const local = draft.command({
            command: args.command,
            workdir: str(args.directory) ?? str(args.dir_path),
            tool: name,
            end: { kind: "not_recorded" },
            at: callAt,
            ref: refOf(index, callId),
            subagent: agent,
          });
          if (tc.result === undefined || tc.result === null) pending += 1;
          const r = shellResult(resultText(tc.result), status);
          draft.completeCommand(local, { end: r.end, output: r.output });
        } else if (WRITE.has(name) && typeof args.file_path === "string") {
          draft.code({ path: args.file_path, source: str(args.content), tool: name, at: callAt, ref: refOf(index, callId), subagent: agent });
        } else if (EDIT.has(name) && typeof args.file_path === "string") {
          draft.code({
            path: args.file_path,
            source: null,
            change: { old_text: str(args.old_string) ?? "", new_text: str(args.new_string) ?? "" },
            tool: name,
            at: callAt,
            ref: refOf(index, callId),
            subagent: agent,
          });
        } else if (TODOS.has(name) && Array.isArray(args.todos)) {
          const items = args.todos.filter(isRec).map((t) => ({ text: str(t.description) ?? "", ...(str(t.status) ? { recorded_state: str(t.status) as string } : {}) }));
          draft.plan({ kind: "task_list", text: items.map((i) => `- ${i.text}`).join("\n"), items, states_from: "Gemini CLI's to-do list (write_todos)", at: callAt, ref: refOf(index, callId), subagent: agent });
        } else otherTools += 1;
      }
    } else notes += 1; // info, error, warning: the harness's notices, never a prompt
    if (id) turnOf.set(id, draft.turn);
  }
  draft.finish();

  const branches: ProposedBranch[] = reduced.rewinds
    .map((r) => ({
      kind: "rewind" as const,
      conversation: null,
      from_turn: r.after ? (turnOf.get(r.after) ?? 0) : 0,
      prompts: r.removed
        .filter((h) => h.rec.type === "user")
        .map((h) => ({ text: h.rec.displayContent !== undefined ? textOf(h.rec.displayContent) : textOf(h.rec.content), at: str(h.rec.timestamp), record_id: str(h.rec.id) })),
      replies: r.removed.filter((h) => h.rec.type === "gemini").length,
    }))
    .filter((b) => b.prompts.length > 0 || b.replies > 0);

  noteLoss(reading, "unreadable_line", unreadable);
  noteLoss(reading, "unknown_record_type", reduced.unknown);
  noteLoss(reading, "thinking_not_carried", thoughts);
  noteLoss(reading, "result_not_recorded", pending);
  const derived = (typeof meta.summary === "string" ? 1 : 0) + (isRec(meta.memoryScratchpad) ? 1 : 0);
  noteLoss(reading, "derived_text_not_carried", derived);

  if (profile) {
    reading.recognition.push(`${format === "gemini_cli_jsonl" ? "Gemini CLI session, JSON Lines" : "Gemini CLI session, one JSON record"}: ${profile.seen}, ${lines.length} records.`);
    reading.recognition.push(`${reduced.history.length} operations applied in order; ${draft.stepCount} prompts and ${draft.nodes.length} pieces inside them are what they leave.`);
    if (branches.length > 0) reading.recognition.push(`${branches.length} ${branches.length === 1 ? "rewind is" : "rewinds are"} kept as ${branches.length === 1 ? "a branch" : "branches"}, offered in review.`);
    if (derived > 0) reading.recognition.push("The session's summary and memory notes were written by the harness and are not read as prompts.");
    if (notes > 0) reading.recognition.push(`${notes} info, warning or error ${notes === 1 ? "notice was" : "notices were"} the harness's, not the person's.`);
    if (otherTools > 0) reading.recognition.push(`${otherTools} other tool ${otherTools === 1 ? "call stays" : "calls stay"} in the source.`);
    if (meta.kind === "subagent") reading.grouping_doubts.push("This file is a subagent's session, not the main one.");
  }

  const warnings = lossWarnings(reading);
  return {
    envelope: {
      events: draft.events,
      nodes: draft.nodes,
      summary: {
        session_id: options.session_id,
        source_hint: options.source_hint ?? null,
        detected_format: format,
        detected_labels: { user: ["user"], assistant: ["gemini"] },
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
      capture: { harness: "gemini-cli", kind: "session_log", format, version: null },
      session_events: draft.sessionEvents,
      ...(branches.length > 0 ? { branches } : {}),
      source_history: reduced.history,
    },
    reading,
    sessionId,
    recognised: profile !== null && (draft.events.length > 0 || draft.nodes.length > 0),
  };
}

export const geminiCliReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "Gemini CLI session",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    const profile = profileOf(file.text);
    if (!profile) return detection(0, "No Gemini CLI session records.");
    return detection(profile.score, profile.seen);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseGeminiCli(file, options);
    return readerResult(geminiCliReader, read.recognised ? READ_OUTCOME.SESSION : READ_OUTCOME.UNRECOGNISED, read.envelope, read.sessionId, read.reading);
  },
};
