// =============================================================================
// buildgallery — the Codex reader (MC-11)
// =============================================================================
// Reads a Codex rollout: the JSON Lines file Codex writes under
// `$CODEX_HOME/sessions/YYYY/MM/DD/rollout-*.jsonl`. Research 02, section 9.2
// is the specification, read against Codex's own `rollout_payload.rs`.
//
// THE TAGGED UNION, not five record types. Each line is
// `{ timestamp, type, payload }`, and the reader handles the tags it knows:
//
//   session_meta   the session: id, folder, harness version, git branch
//   turn_context   model, effort, approval and sandbox for the turns that
//                  follow. A session event; it never makes a step on its own
//   response_item  messages, reasoning, function and custom-tool calls, their
//                  outputs, local shell calls
//   event_msg      lifecycle facts. `user_message` is what the person typed
//                  (Codex's own reconstruction reads it, not the user-role
//                  response item, which also carries injected context);
//                  `exec_command_end` gives a command's exit code and time;
//                  `turn_aborted` marks what was running as interrupted
//   compacted      a compaction: kept as a session event; its replacement
//                  history is not another conversation
//
// Any other tag is kept in the source and counted. An older rollout (records
// with no `payload` wrapper) is read as response items, as its own profile.
//
// WHERE THINGS LAND, by the tile rule (`pieces.ts`): a shell call
// (`shell`, `shell_command`, `exec_command`, `local_shell_call`) is a command
// inside the step; `update_plan` is a plan; `apply_patch` is code, one piece
// per file it touches; calls and outputs are joined by `call_id`, and an output
// that never came is "not recorded". A message whose content the rollout keeps
// as missing stays missing: nothing is inferred about what was asked.
//
// Token counts are never added up. Reasoning is not carried.
// =============================================================================

import { entryText } from "../bundle.ts";
import type { ParseOptions, ParseResult, ProposedEvent, SourceRef } from "../envelope.ts";
import { mark } from "../inferred.ts";
import { bundleOf, detection, emptyReading, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import { lossWarnings } from "../losses.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderReading, ReaderResult, SchemaProvenance } from "../reader.ts";
import { jsonLines } from "./claude-code.ts";
import { noteLag, placeOf, remoteName, RepeatLog, StartLog } from "./beside.ts";
import { SessionDraft } from "./pieces.ts";
import { mcpName } from "./session-file.ts";
import type { CommandEnd } from "./pieces.ts";

export const READER_VERSION = "1.1.0";

const SOURCE = "codex";
type Source = typeof SOURCE;
type DetectedFormat = "codex_rollout" | "codex_rollout_legacy";

export const SCHEMA_PROVENANCE: SchemaProvenance[] = [
  {
    format: "codex_rollout",
    source: "Codex's rollout JSON Lines, the RolloutItem tagged union in codex-rs/history/src/rollout_payload.rs and the reconstruction in codex-rs/core/src/session/rollout_reconstruction.rs (research 02, section 9.2)",
    identifier: "openai/codex rust-v0.163.0",
    read_on: "2026-12-19",
  },
  {
    format: "codex_rollout_legacy",
    source: "Codex's earlier rollout: a session header line, then response items with no payload wrapper (research 02, section 2)",
    identifier: null,
    read_on: "2026-12-19",
  },
];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const TAGS = new Set(["session_meta", "turn_context", "response_item", "event_msg", "compacted"]);
const ITEM_TYPES = new Set(["message", "reasoning", "function_call", "function_call_output", "custom_tool_call", "custom_tool_call_output", "local_shell_call", "web_search_call"]);
const SHELL_TOOLS = new Set(["shell", "shell_command", "exec_command", "container.exec", "local_shell"]);

/** Injected context that arrives as a user-role message but was not typed by the person. */
const INJECTED = /^\s*(<environment_context>|<user_instructions>|<user_shell_command>|# AGENTS\.md instructions|<INSTRUCTIONS>)/;

function profileOf(lines: { rec: Rec }[]): { format: DetectedFormat; score: number; seen: string } | null {
  let tagged = 0;
  let legacy = 0;
  let meta = false;
  for (const { rec } of lines.slice(0, 400)) {
    const type = str(rec.type);
    if (type && TAGS.has(type) && isRec(rec.payload) && typeof rec.timestamp === "string") {
      tagged += 1;
      if (type === "session_meta") meta = true;
    } else if (type && ITEM_TYPES.has(type) && !("sessionId" in rec) && !("session_id" in rec)) legacy += 1;
    else if (rec.record_type === "state") legacy += 1;
  }
  if (tagged > 0) return { format: "codex_rollout", score: meta ? 0.95 : 0.8, seen: `${tagged} records tagged ${meta ? "with a session_meta header" : "timestamp, type and payload"}` };
  const head = lines[0]?.rec;
  if (legacy > 0 && head && typeof head.id === "string" && typeof head.timestamp === "string") {
    return { format: "codex_rollout_legacy", score: 0.7, seen: `a session header and ${legacy} unwrapped response items` };
  }
  return null;
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  return arr(content)
    .filter((b) => isRec(b) && typeof b.text === "string" && (b.type === "input_text" || b.type === "output_text" || b.type === "text"))
    .map((b) => (b as Rec).text as string)
    .join("\n\n");
}

/** A content block the rollout keeps as missing (not text, not an image). */
const missingBlocks = (content: unknown): number =>
  arr(content).filter((b) => isRec(b) && !["input_text", "output_text", "text", "input_image"].includes(str(b.type) ?? "")).length;

function parseArgs(raw: unknown): Rec | null {
  if (isRec(raw)) return raw;
  if (typeof raw !== "string") return null;
  try {
    const v = JSON.parse(raw);
    return isRec(v) ? v : null;
  } catch {
    return null; // invalid JSON stays an opaque argument string: not a command we can show
  }
}

const quote = (a: string): string => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);

/** The command as typed, and the shell, from an argv or a string. */
function commandOf(value: unknown): { command: string; shell: string | null } | null {
  if (typeof value === "string" && value.trim()) return { command: value, shell: null };
  const argv = arr(value).filter((a): a is string => typeof a === "string");
  if (argv.length === 0) return null;
  if (argv.length === 3 && /(^|\/)(ba|z|)sh$/.test(argv[0]) && /^-l?c$/.test(argv[1])) {
    return { command: argv[2], shell: argv[0].split("/").pop() ?? null };
  }
  return { command: argv.map(quote).join(" "), shell: null };
}

/** An output's text, exit code and time, from the JSON or text forms Codex writes. */
function readOutput(raw: unknown): { output: string; end: CommandEnd; duration_ms: number | null } {
  let text = typeof raw === "string" ? raw : isRec(raw) && typeof raw.content === "string" ? raw.content : "";
  let code: number | null = null;
  let seconds: number | null = null;
  const asJson = parseArgs(text);
  if (asJson && typeof asJson.output === "string") {
    text = asJson.output;
    const meta = isRec(asJson.metadata) ? asJson.metadata : {};
    if (typeof meta.exit_code === "number") code = meta.exit_code;
    if (typeof meta.duration_seconds === "number") seconds = meta.duration_seconds;
  } else {
    const exit = text.match(/^(?:Exit code:|Process exited with code)\s*(-?\d+)/m);
    if (exit) code = Number(exit[1]);
    const wall = text.match(/^Wall time:\s*([\d.]+)\s*seconds?/m);
    if (wall) seconds = Number(wall[1]);
    const body = text.match(/^Output:\n([\s\S]*)$/m);
    if (body && (exit || wall)) text = body[1];
  }
  return { output: text, end: code === null ? { kind: "not_recorded" } : { kind: "exit", code }, duration_ms: seconds === null ? null : seconds * 1000 };
}

/** The files an apply_patch touches: added files with their whole text, updated ones with their hunk. */
function patchFiles(patch: string): { path: string; source: string | null; section: string; deleted: boolean }[] {
  const files: { path: string; source: string | null; section: string; deleted: boolean }[] = [];
  let current: { path: string; add: boolean; deleted: boolean; lines: string[] } | null = null;
  const close = () => {
    if (!current) return;
    const section = current.lines.join("\n");
    files.push({
      path: current.path,
      source: current.add ? current.lines.map((l) => (l.startsWith("+") ? l.slice(1) : l)).join("\n") : null,
      section,
      deleted: current.deleted,
    });
    current = null;
  };
  for (const line of patch.split("\n")) {
    const m = line.match(/^\*\*\* (Add|Update|Delete) File: (.+)$/);
    if (m) {
      close();
      current = { path: m[2].trim(), add: m[1] === "Add", deleted: m[1] === "Delete", lines: [] };
      continue;
    }
    if (/^\*\*\* (Begin|End) Patch/.test(line)) {
      close();
      continue;
    }
    const move = line.match(/^\*\*\* Move to: (.+)$/);
    if (move && current) {
      current.path = move[1].trim();
      continue;
    }
    if (current) current.lines.push(line);
  }
  close();
  return files;
}

/** A time as a number; not one when it does not say its zone. */
const zoned = (at: string | null | undefined): number => (at && /(?:Z|[+-]\d\d:?\d\d)$/i.test(at) ? Date.parse(at) : Number.NaN);

/** The name Codex gave a subagent's thread. */
function nicknameOf(meta: Rec): string | null {
  const spawn = isRec(meta.source) && isRec(meta.source.subagent) && isRec(meta.source.subagent.thread_spawn) ? meta.source.subagent.thread_spawn : {};
  return str(spawn.agent_role) ?? str(spawn.agent_nickname);
}

/** The thread that started this one, when the header says it is a subagent's. */
export function parentThreadOf(meta: Rec): string | null {
  const source = isRec(meta.source) ? meta.source : {};
  const spawn = isRec(source.subagent) && isRec(source.subagent.thread_spawn) ? source.subagent.thread_spawn : {};
  return str(spawn.parent_thread_id) ?? str(meta.parent_thread_id);
}

interface Pending {
  localId: string | null;
  step: ProposedEvent<Source, "prompt"> | null;
}

/** LP-08: a call that starts another thread, and its place in the step it was made in. */
interface Spawn {
  step: ProposedEvent<Source, "prompt"> | null;
  order: number | null;
  by: string | null;
  title: string | null;
  task: string | null;
  returned: string | null;
}
const SPAWN_TOOLS = new Set(["spawn_agent", "collab_spawn_agent"]);

type Line = ReturnType<typeof jsonLines>["lines"][number];

const metaIn = (rec: Rec): Rec | null => (rec.type === "session_meta" && isRec(rec.payload) ? (isRec(rec.payload.meta) ? rec.payload.meta : rec.payload) : null);
const threadOf = (lines: readonly Line[]): { id: string | null; parent: string | null; at: string | null } => {
  const head = lines.map(({ rec }) => metaIn(rec)).find((meta) => meta !== null) ?? null;
  return { id: head ? str(head.id) : null, parent: head ? parentThreadOf(head) : null, at: head ? str(head.timestamp) : null };
};

/** What a record says, apart from when it was written: a copy of it can be written later. */
const sameness = (rec: Rec): string => JSON.stringify([rec.type, rec.payload]);
/** Whether a record is something only the thread that wrote it can hold: an answer, a call or what a call returned. */
const isWork = (rec: Rec): boolean => {
  const payload = isRec(rec.payload) ? rec.payload : {};
  return (rec.type === "response_item" && payload.role !== "user" && payload.role !== "developer") || (rec.type === "event_msg" && payload.type === "agent_message");
};
const isMessage = (rec: Rec): boolean => isRec(rec.payload) && (rec.payload.type === "user_message" || rec.payload.type === "message") && rec.payload.role !== "assistant";

/**
 * LP-08: a child's log can begin with its parent's history. What of it is the child's own: the records after the run the parent's log holds
 * too, in the same order, and after any written before the child was started. `told` is false when it does begin so, and nothing here says
 * where its own work starts.
 */
export function ownRecords(lines: Line[], parent: readonly Line[] | null): { own: Line[]; repeated: number; told: boolean } {
  const { parent: parentId, at } = threadOf(lines);
  const from = lines.findIndex(({ rec }) => metaIn(rec) !== null) + 1;
  if (!parentId || from === 0) return { own: lines, repeated: 0, told: true };
  // The parent's own header, copied with its history, is no session of the child's.
  const copied = lines.some(({ rec }, i) => i >= from && metaIn(rec)?.id === parentId);
  const born = zoned(at);

  const held = (parent ?? []).filter(({ rec }) => metaIn(rec) === null).map(({ rec }) => sameness(rec));
  let next = 0;
  let end = from;
  let work = false;
  let said = from;
  for (let i = from; i < lines.length; i += 1) {
    const { rec } = lines[i];
    if (metaIn(rec)) continue;
    const earlier = zoned(str(rec.timestamp)) < born;
    const found = held.indexOf(sameness(rec), next);
    if (found < 0 && !earlier) break;
    if (found >= 0) next = found + 1;
    work ||= isWork(rec) || earlier;
    // A setting the two share is no proof by itself: the run ends at the last thing that was said or done.
    if (earlier || isWork(rec) || isMessage(rec)) end = i + 1;
    if (isWork(rec) || earlier) said = i + 1;
  }
  // One message in common, with nothing done in answer, can be the child's own words.
  if (!work && !copied) return { own: lines, repeated: 0, told: true };
  // Without a header to say so, the run ends at the last work the two share: a message after it is the child's own first one.
  const cut = copied ? end : said;
  const gone = lines.slice(from, cut);
  return { own: [...lines.slice(0, from), ...lines.slice(cut).filter(({ rec }) => metaIn(rec)?.id !== parentId)], repeated: gone.length, told: gone.some(({ rec }) => metaIn(rec) === null) || !copied };
}

export function parseCodex(file: IntakeFile, options: ParseOptions): { envelope: ParseResult<DetectedFormat, Source, "prompt">; reading: ReaderReading; sessionId: string | null; recognised: boolean } {
  const bundle = bundleOf(file);
  const entry = bundle.selected[0] ?? "session.jsonl";
  const reading = emptyReading();
  const { lines: whole, unreadable } = jsonLines(file.text);
  const profile = profileOf(whole);
  const format: DetectedFormat = profile?.format ?? "codex_rollout";
  // LP-08: the other threads the import holds, by their ids.
  const threads = new Map<string, { name: string; lines: Line[]; parent: string | null; at: string | null }>();
  for (const other of bundle.entries) {
    if (other.name === entry || !other.name.endsWith(".jsonl")) continue;
    const read = jsonLines(entryText(other)).lines;
    const thread = threadOf(read);
    if (thread.id) threads.set(thread.id, { name: other.name, lines: read, parent: thread.parent, at: thread.at });
  }
  const main = threadOf(whole);
  const { own: lines, repeated, told } = ownRecords(whole, main.parent ? (threads.get(main.parent)?.lines ?? null) : null);
  let copied = repeated;
  const draft = new SessionDraft<Source>(SOURCE, options.session_id, "Codex", reading);
  let pending = new Map<string, Pending>();
  const spawns = new Map<string, Spawn>();
  /** The call that started each thread, by the thread's id. */
  const startedBy = new Map<string, string>();
  const started = new StartLog();
  /** The subagent being read; null in the session's own log. */
  let who: string | null = null;
  let from = entry;
  let sessionId: string | null = null;
  let version: string | null = null;
  let launchedFrom: string | null = null;
  let repository: string | null = null;
  let reasoning = 0;
  let otherTools = 0;
  let otherEvents = 0;
  let injected = 0;
  let missing = 0;
  let outputs = 0;

  // Codex's reconstruction reads the person's words from user_message events when the rollout has them.
  const hasUserEvents = lines.some(({ rec }) => rec.type === "event_msg" && isRec(rec.payload) && rec.payload.type === "user_message");

  const refOf = (index: number, id?: string | null): Partial<SourceRef> => ({ entry: from, record_index: index, ...(id ? { record_id: id } : {}) });

  const prompt = (text: string, at: string | null, index: number, contentMissing: boolean) => {
    draft.prompt(text, at, refOf(index));
    if (contentMissing) {
      const step = draft.openStep;
      if (step) Object.assign(step, mark("The rollout keeps this message's content as missing; nothing is inferred about what was asked."));
    }
  };

  const onCall = (name: string, args: Rec | null, rawInput: string | null, callId: string | null, at: string | null, index: number, namespace: string | null = null) => {
    // RT-10: every call by its name; an MCP tool with its server, from its name or the call's namespace.
    const mcp = mcpName(name) ?? (namespace?.startsWith("mcp__") ? { server: namespace.slice(5).replace(/__$/, ""), name } : null);
    draft.tool(mcp?.name ?? name, { server: mcp?.server, subagent: who });
    let localId: string | null = null;
    if (SHELL_TOOLS.has(name) && args) {
      const cmd = commandOf(args.command ?? args.cmd);
      if (cmd) {
        localId = draft.command({
          command: cmd.command,
          shell: cmd.shell ?? str(args.shell),
          workdir: str(args.workdir) ?? str(args.working_directory),
          tool: name,
          end: { kind: "not_recorded" },
          at,
          ref: refOf(index, callId),
          subagent: who,
        });
      }
    } else if (name === "update_plan" && args) {
      const items = arr(args.plan).filter(isRec).map((p) => ({ text: str(p.step) ?? "", ...(str(p.status) ? { recorded_state: str(p.status) as string } : {}) }));
      const explanation = str(args.explanation);
      localId = draft.plan({ kind: "task_list", text: [explanation, ...items.map((i) => `- ${i.text}`)].filter(Boolean).join("\n"), items, states_from: "Codex's plan (update_plan)", at, ref: refOf(index, callId), subagent: who });
      if (who === null) started.plan(draft.openStep?.source_ref.index ?? null);
    } else if (name === "apply_patch") {
      const patch = rawInput ?? (args ? str(args.input) ?? str(args.patch) : null);
      if (patch) {
        for (const f of patchFiles(patch)) {
          if (f.deleted) continue;
          draft.code({ path: f.path, source: f.source, patch: f.source === null ? f.section : null, tool: name, at, ref: refOf(index, callId), subagent: who });
        }
      }
    } else if (SPAWN_TOOLS.has(name) && callId) {
      const role = args ? str(args.agent_type) ?? str(args.agent_role) : null;
      spawns.set(callId, { step: draft.openStep, order: draft.reserve(), by: who, title: args ? str(args.task_name) ?? str(args.name) ?? role : null, task: args ? str(args.message) ?? str(args.prompt) : null, returned: null });
      if (who === null) started.add(draft.openStep?.source_ref.index ?? null, role);
    } else {
      otherTools += 1;
    }
    if (callId) pending.set(callId, { localId, step: draft.openStep });
  };

  const onOutput = (callId: string | null, raw: unknown) => {
    outputs += 1;
    if (!callId) return;
    const p = pending.get(callId);
    if (!p) return;
    pending.delete(callId);
    if (spawns.has(callId)) {
      const told = parseArgs(readOutput(raw).output) ?? parseArgs(raw);
      const thread = told ? str(told.agent_id) ?? str(told.thread_id) ?? str(told.new_thread_id) : null;
      if (thread) startedBy.set(thread, callId);
    }
    if (!p.localId) return;
    const read = readOutput(raw);
    draft.completeCommand(p.localId, { end: read.end, output: read.output, duration_ms: read.duration_ms });
  };

  const onItem = (item: Rec, at: string | null, index: number) => {
    const type = str(item.type);
    switch (type) {
      case "message": {
        const role = str(item.role);
        const text = textOf(item.content);
        const lost = missingBlocks(item.content) + (item.status === "incomplete" ? 1 : 0);
        // What a subagent was sent is its call's input, and what it wrote is its own: neither is the step's.
        if (who !== null) return;
        if (role === "user") {
          if (hasUserEvents) return; // the user_message event carries it
          if (INJECTED.test(text)) {
            injected += 1;
            return;
          }
          if (lost > 0) {
            missing += lost;
            noteLoss(reading, "content_missing", lost);
          }
          if (text.trim() || lost > 0) prompt(text, at, index, lost > 0 && !text.trim());
        } else if (role === "assistant") {
          if (lost > 0) {
            missing += lost;
            noteLoss(reading, "content_missing", lost);
          }
          draft.reply(text);
        }
        return;
      }
      case "reasoning":
        reasoning += 1;
        return;
      case "function_call":
        onCall(str(item.name) ?? "", parseArgs(item.arguments), null, str(item.call_id), at, index, str(item.namespace));
        return;
      case "custom_tool_call":
        onCall(str(item.name) ?? "", parseArgs(item.input), str(item.input), str(item.call_id), at, index);
        return;
      case "local_shell_call": {
        const action = isRec(item.action) ? item.action : {};
        onCall("local_shell", { command: action.command, working_directory: action.working_directory }, null, str(item.call_id) ?? str(item.id), at, index);
        if (item.status === "incomplete") {
          const p = pending.get(str(item.call_id) ?? str(item.id) ?? "");
          if (p?.localId) draft.completeCommand(p.localId, { end: { kind: "interrupted" } });
        }
        return;
      }
      case "function_call_output":
      case "custom_tool_call_output":
        onOutput(str(item.call_id), item.output);
        return;
      case "web_search_call":
        otherTools += 1;
        draft.tool("web_search");
        return;
      default:
        noteLoss(reading, "unknown_record_type");
    }
  };

  const read = (records: readonly Line[]) => {
    for (const { rec, index } of records) {
      const at = str(rec.timestamp);
      if (format === "codex_rollout_legacy") {
        if (index === whole[0].index && typeof rec.id === "string" && !rec.type) {
          sessionId = rec.id;
          continue;
        }
        if (rec.record_type === "state") continue;
        onItem(rec, at, index);
        continue;
      }
      const payload = isRec(rec.payload) ? rec.payload : {};
      switch (str(rec.type)) {
        case "session_meta": {
          if (who !== null) break;
          const meta = isRec(payload.meta) ? payload.meta : payload;
          sessionId = str(meta.id) ?? sessionId;
          const cwd = str(meta.cwd);
          if (cwd && draft.cwd === null) {
            draft.cwd = cwd;
            draft.session("cwd", cwd.split(/[\\/]/).filter(Boolean).pop() ?? null, at);
          }
          version = str(meta.cli_version) ?? version;
          if (version) draft.session("version", version, at);
          const git = isRec(payload.git) ? payload.git : isRec(meta.git) ? meta.git : {};
          const branch = str(git.branch);
          if (branch) draft.session("branch", branch, at);
          launchedFrom ??= parentThreadOf(meta);
          repository ??= remoteName(str(git.repository_url));
          break;
        }
        case "turn_context": {
          if (who !== null) break;
          const model = str(payload.model);
          if (model) draft.session("model", model, at);
          const effort = str(payload.effort) ?? str(payload.reasoning_effort);
          if (effort) draft.session("effort", effort, at);
          const approval = str(payload.approval_policy);
          if (approval) draft.session("approval", approval, at);
          const sandbox = typeof payload.sandbox_policy === "string"
            ? payload.sandbox_policy
            : isRec(payload.sandbox_policy) ? str(payload.sandbox_policy.mode) ?? str(payload.sandbox_policy.type) : null;
          if (sandbox) draft.session("sandbox", sandbox, at);
          const cwd = str(payload.cwd);
          if (cwd) {
            if (draft.cwd === null) draft.cwd = cwd;
            draft.session("cwd", cwd.split(/[\\/]/).filter(Boolean).pop() ?? null, at);
          }
          break;
        }
        case "response_item":
          onItem(payload, at, index);
          break;
        case "event_msg": {
          const t = str(payload.type);
          if (t === "user_message") {
            if (who !== null) break;
            const text = str(payload.message) ?? "";
            if (INJECTED.test(text)) injected += 1;
            else prompt(text, at, index, false);
          } else if (t === "exec_command_end") {
            const callId = str(payload.call_id);
            const p = callId ? pending.get(callId) : undefined;
            if (p?.localId) {
              const d = payload.duration;
              const ms = typeof d === "number" ? d * 1000 : isRec(d) && typeof d.secs === "number" ? d.secs * 1000 + (typeof d.nanos === "number" ? d.nanos / 1e6 : 0) : null;
              const output = str(payload.aggregated_output) ?? ([str(payload.stdout), str(payload.stderr)].filter(Boolean).join("\n") || null);
              draft.completeCommand(p.localId, {
                end: typeof payload.exit_code === "number" ? { kind: "exit", code: payload.exit_code } : undefined,
                duration_ms: ms,
                output,
              });
            }
          } else if (t === "collab_agent_spawn_end" || t === "collab_agent_spawn_begin") {
            const [call, thread] = [str(payload.call_id), str(payload.new_thread_id)];
            if (call && thread && !startedBy.has(thread)) startedBy.set(thread, call);
          } else if (t === "turn_aborted") {
            for (const [id, p] of pending) {
              if (p.localId) draft.completeCommand(p.localId, { end: { kind: "interrupted" } });
              pending.delete(id);
            }
          } else {
            otherEvents += 1; // agent messages repeat response items; token counts are never added up
          }
          break;
        }
        case "compacted":
          if (who === null) draft.session("compaction", null, at);
          break;
        default:
          noteLoss(reading, "unknown_record_type");
      }
    }
  };
  read(lines);

  /** Each thread this one started, in the step its call was made in, then the ones that thread started. What came with no parent is not guessed at. */
  const readThreads = (parent: string, inside: ProposedEvent<Source, "prompt"> | null) => {
    for (const [id, thread] of threads) {
      if (readIds.has(id) || (startedBy.has(id) ? spawns.get(startedBy.get(id) as string)?.by !== (parent === sessionId ? null : parent) : thread.parent !== parent)) continue;
      readIds.add(id);
      const spawn = spawns.get(startedBy.get(id) ?? "");
      // The log names its parent, and no call of the parent's names it: the last step begun before it, with no place in it.
      const step = spawn?.step ?? inside ?? stepAt(thread.at);
      const mine = ownRecords(thread.lines, thread.parent === main.id ? whole : (threads.get(thread.parent ?? "")?.lines ?? null));
      copied += mine.repeated;
      if (!mine.told) notTold += 1;
      const meta = thread.lines.map(({ rec }) => metaIn(rec)).find((one) => one !== null) ?? {};
      const model = mine.own.map(({ rec }) => (rec.type === "turn_context" && isRec(rec.payload) ? str(rec.payload.model) : null)).find((one) => one !== null) ?? null;
      const wrote = mine.own.filter(({ rec }) => rec.type === "response_item" && isRec(rec.payload) && rec.payload.type === "message" && (rec.payload.role === "assistant" || (rec.payload.role === "user" && !INJECTED.test(textOf(rec.payload.content)))));
      const last = [...wrote].reverse().find(({ rec }) => (rec.payload as Rec).role === "assistant");
      draft.within(step, () => {
        draft.subagent({
          agent_id: id,
          title: spawn?.title ?? nicknameOf(meta),
          task: spawn?.task ?? null,
          model,
          returned: last ? textOf((last.rec.payload as Rec).content).split("\n").map((line) => line.trim()).find(Boolean) ?? null : null,
          messages: wrote.length,
          at: thread.at,
          ref: { entry: thread.name },
          started_by: parent === sessionId ? null : parent,
          order: spawn?.order ?? null,
        });
        const [was, wasFrom, open] = [who, from, pending];
        [who, from, pending] = [id, thread.name, new Map()];
        read(mine.own);
        [who, from, pending] = [was, wasFrom, open];
      }, { ordered: false });
      readThreads(id, step);
    }
  };
  /** The step a time falls in; null when it does not say its zone, or no step had begun. */
  const stepAt = (at: string | null) => {
    const when = zoned(at);
    return Number.isNaN(when) ? null : (draft.events.filter((event) => zoned(event.occurred_at) <= when).pop() ?? null);
  };
  const readIds = new Set<string>();
  let notTold = told ? 0 : 1;
  if (sessionId) readThreads(sessionId, null);
  const apart = [...threads.keys()].filter((id) => !readIds.has(id) && id !== main.parent).length;

  let open = 0;
  for (const [, p] of pending) if (p.localId) open += 1;
  noteLoss(reading, "result_not_recorded", open);
  noteLag(bundle, draft);
  const repeats = new RepeatLog().found(draft, bundle);
  draft.finish();
  noteLoss(reading, "parent_history_repeated", copied);
  noteLoss(reading, "parent_history_not_told_apart", notTold);
  noteLoss(reading, "unreadable_line", unreadable);
  noteLoss(reading, "reasoning_not_carried", reasoning);

  if (profile) {
    reading.recognition.push(`${format === "codex_rollout" ? "Codex rollout" : "Codex rollout, earlier form"}${version ? `, version ${version}` : ""}: ${profile.seen}, ${whole.length} records.`);
    if (copied > 0) reading.recognition.push(`${copied} records at the start of a child's log repeat its parent's history: read once, in the parent.`);
    if (readIds.size > 0) reading.recognition.push(`${readIds.size} subagent ${readIds.size === 1 ? "thread" : "threads"} read, each in the step that started it.`);
    reading.recognition.push(`${draft.stepCount} prompts${hasUserEvents ? " (from user_message events)" : ""}, ${draft.nodes.length} pieces inside them, ${outputs} call outputs joined by call_id.`);
    if (injected > 0) reading.recognition.push(`${injected} injected context messages were not the person's words.`);
    if (otherTools > 0) reading.recognition.push(`${otherTools} other tool calls stay in the source.`);
    if (otherEvents > 0) reading.recognition.push(`${otherEvents} lifecycle events read as facts only.`);
  }
  if (missing > 0) reading.missing_references.push(`${missing} message ${missing === 1 ? "block is" : "blocks are"} kept by the rollout as missing.`);

  if (apart > 0) reading.grouping_doubts.push(`${apart} other ${apart === 1 ? "thread" : "threads"} in the bundle that this session did not start: each is a session of its own.`);
  if (notTold > 0) reading.missing_references.push(`${notTold} child ${notTold === 1 ? "log starts" : "logs start"} with the history of a parent whose log is not in the bundle.`);

  const place = placeOf({ bundle, nodes: draft.nodes, cwd: draft.cwd, log: sessionId, branch: draft.sessionEvents.find((e) => e.kind === "branch")?.value, launched_from: launchedFrom, repository, times: lines.map(({ rec }) => str(rec.timestamp)) });
  const starts = started.found();
  const warnings = lossWarnings(reading);
  return {
    envelope: {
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
      capture: { harness: "codex", kind: "session_log", format, version: version },
      session_events: draft.sessionEvents,
      ...(place ? { place } : {}),
      ...(repeats.length > 0 ? { repeats } : {}),
      ...(starts.length > 0 ? { started: starts } : {}),
    },
    reading,
    sessionId,
    recognised: profile !== null && (draft.events.length > 0 || draft.nodes.length > 0),
  };
}

export const codexReader: IntakeReader<DetectedFormat, Source, "prompt"> = {
  id: SOURCE,
  label: "Codex session",
  version: READER_VERSION,
  provenance: SCHEMA_PROVENANCE,

  detect(file: IntakeFile): Detection {
    if (!file.text.trimStart().startsWith("{")) return detection(0, "Not JSON Lines.");
    const { lines } = jsonLines(file.text.slice(0, 2_000_000));
    const profile = profileOf(lines);
    if (!profile) return detection(0, "JSON Lines without Codex's rollout records.");
    return detection(profile.score, profile.seen);
  },

  parse(file: IntakeFile, options: ParseOptions): ReaderResult<DetectedFormat, Source, "prompt"> {
    const read = parseCodex(file, options);
    return readerResult(codexReader, read.recognised ? READ_OUTCOME.SESSION : READ_OUTCOME.UNRECOGNISED, read.envelope, read.sessionId, read.reading);
  },
};
