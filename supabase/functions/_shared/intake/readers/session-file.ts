// =============================================================================
// buildgallery — what every exported-session reader shares (RT-10)
// =============================================================================
// Each format's own file says what its records are. Here is what is the same in
// all of them: decoding, times, the kinds of tool call that are pieces of a
// step (a command, a file written or changed), and the envelope at the end.
//
// A tool call is kept by NAME. One that is not the harness's own is marked, so
// the site can put it on the step's route: `server` when the source says which
// MCP server, `outside` when it only shows that the tool is not built in.
// Arguments and results are read for commands and files alone, as the session
// readers have always read them, and never kept for any other tool.
// =============================================================================

import type { ParseOptions, ParseResult, ProposedCapture, SourceRef } from "../envelope.ts";
import { lossWarnings } from "../losses.ts";
import { detection, noteLoss, READ_OUTCOME, readerResult } from "../reader.ts";
import type { Detection, IntakeFile, IntakeReader, ReaderReading, ReaderResult, SchemaProvenance } from "../reader.ts";
import type { CommandEnd, SessionDraft } from "./pieces.ts";

export type Rec = Record<string, unknown>;
export const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const recs = (v: unknown): Rec[] => arr(v).filter(isRec);

/** The JSON a text holds, or null. */
export function jsonOf(text: string): unknown {
  const t = text.trimStart();
  if (!t.startsWith("{") && !t.startsWith("[")) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** A call's arguments: an object, or one written as JSON text. */
export function argsOf(v: unknown): Rec {
  if (isRec(v)) return v;
  const read = typeof v === "string" ? jsonOf(v) : null;
  return isRec(read) ? read : {};
}

/** A time as ISO: a string as written, or a number of seconds or milliseconds. */
export function timeOf(v: unknown): string | null {
  if (typeof v === "string") return Number.isNaN(Date.parse(v)) ? null : v;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return null;
  const date = new Date(v < 1e11 ? v * 1000 : v);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const firstLine = (text: string | null | undefined): string | null => (text ?? "").split("\n").map((l) => l.trim()).find((l) => l !== "") ?? null;

/** Text from a string, or from typed parts that carry some; anything else is counted, never turned into text. */
export function textOf(content: unknown): { text: string; other: number } {
  if (typeof content === "string") return { text: content, other: 0 };
  let other = 0;
  const texts: string[] = [];
  for (const part of Array.isArray(content) ? content : isRec(content) ? [content] : []) {
    if (typeof part === "string") texts.push(part);
    else if (isRec(part) && typeof part.text === "string" && (part.type === undefined || part.type === "text")) texts.push(part.text);
    else other += 1;
  }
  return { text: texts.filter((t) => t !== "").join("\n\n"), other };
}

/** `mcp__server__tool`, as Claude Code, Codex and Amp name an MCP tool. */
export function mcpName(name: string): { server: string; name: string } | null {
  const m = /^mcp__(.+?)__(.+)$/.exec(name);
  return m ? { server: m[1], name: m[2] } : null;
}

/** The harness's tools that are pieces of a step, and which names are its own. */
export interface ToolKit {
  shell: readonly string[];
  write: readonly string[];
  edit: readonly string[];
  /** Whether the harness ships this tool. Everything else came from outside it. */
  own: (name: string) => boolean;
  /** The MCP server and the tool's own name, when the harness's naming says. */
  server?: (name: string) => { server: string; name: string } | null;
}

export interface Call {
  name: string;
  args: Rec;
  id?: string | null;
  at: string | null;
  ref: Partial<SourceRef>;
  server?: string | null;
  subagent?: string | null;
}

const PATH_KEYS = ["file_path", "filePath", "path", "absolute_path", "target_file", "filename"];
const pathOf = (args: Rec): string | null => PATH_KEYS.map((k) => str(args[k])).find((p) => p !== null) ?? null;

/** The tool calls of one session: named on their step, and written as a piece where they are one. */
export class CallLog<Source extends string> {
  #open = new Map<string, string>();
  constructor(readonly draft: SessionDraft<Source>, readonly kit: ToolKit) {}

  call({ name, args, id, at, ref, server, subagent }: Call): void {
    const { draft, kit } = this;
    const split = server ? null : (kit.server?.(name) ?? mcpName(name));
    const from = server ?? split?.server ?? null;
    draft.tool(split?.name ?? name, { server: from, outside: !kit.own(name), subagent });
    if (from) return;
    let local: string | null = null;
    const path = pathOf(args);
    const command = str(args.command) ?? str(args.cmd);
    if (kit.shell.includes(name) && command) {
      local = draft.command({ command, workdir: str(args.workdir) ?? str(args.cwd) ?? str(args.directory), tool: name, end: { kind: "not_recorded" }, at, ref, subagent });
    } else if (kit.write.includes(name) && path) {
      const content = str(args.content) ?? str(args.file_text) ?? str(args.contents);
      if (content !== null) draft.code({ path, source: content, tool: name, at, ref, subagent });
    } else if (kit.edit.includes(name) && path) {
      const old_text = str(args.old_string) ?? str(args.oldString) ?? str(args.old_str) ?? str(args.before) ?? "";
      const new_text = str(args.new_string) ?? str(args.newString) ?? str(args.new_str) ?? str(args.after) ?? "";
      if (old_text || new_text) draft.code({ path, source: null, change: { old_text, new_text }, tool: name, at, ref, subagent });
    }
    if (id && local) this.#open.set(id, local);
  }

  /** A command's result, once it arrives. */
  result(id: string | null | undefined, output: string | null, end?: CommandEnd): void {
    const local = id ? this.#open.get(id) : undefined;
    if (!id || !local) return;
    this.#open.delete(id);
    this.draft.completeCommand(local, { output, ...(end ? { end } : {}) });
  }

  /** Says, once, how many commands the file gives no result for. */
  finish(): void {
    noteLoss(this.draft.reading, "result_not_recorded", this.#open.size);
  }
}

/** The end of a command from an exit code, when the source gives one. */
export const exitOf = (code: unknown): CommandEnd | undefined => (typeof code === "number" && Number.isInteger(code) ? { kind: "exit", code } : undefined);

/** What a format's own code read. */
export interface FileSession<Format extends string, Source extends string> {
  format: Format;
  draft: SessionDraft<Source>;
  sessionId: string | null;
  title?: string | null;
  capture: Omit<ProposedCapture, "format">;
  labels: { user: string[]; assistant: string[] };
}

interface Definition<Format extends string, Source extends string> {
  id: Source;
  label: string;
  version: string;
  provenance: SchemaProvenance[];
  detect(file: IntakeFile): { score: number; seen: string } | null;
  /** Null when the file is not this format after all. */
  read(file: IntakeFile, options: ParseOptions, reading: ReaderReading): FileSession<Format, Source> | null;
}

/** A reader from its format's two functions; the envelope, the outcome and the note are the same for all. */
export function sessionFileReader<Format extends string, Source extends string>(def: Definition<Format, Source>): IntakeReader<Format, Source, "prompt"> {
  const reader: IntakeReader<Format, Source, "prompt"> = {
    id: def.id,
    label: def.label,
    version: def.version,
    provenance: def.provenance,

    detect(file: IntakeFile): Detection {
      const found = def.detect(file);
      return found ? detection(found.score, found.seen) : detection(0, `Not a ${def.label}.`);
    },

    parse(file: IntakeFile, options: ParseOptions): ReaderResult<Format, Source, "prompt"> {
      const reading: ReaderReading = { known_losses: [], recognition: [], missing_references: [], grouping_doubts: [] };
      const read = def.read(file, options, reading);
      const draft = read?.draft;
      draft?.finish();
      const format = read?.format ?? (def.provenance[0].format as Format);
      if (read && draft) {
        if (!draft.sessionEvents.some((e) => e.kind === "model") && draft.events.length > 0) noteLoss(reading, "model_not_recorded");
        const { version } = read.capture;
        reading.recognition.push(`${def.label}${version ? `, version ${version}` : ""}: ${draft.stepCount} ${draft.stepCount === 1 ? "prompt" : "prompts"} and ${draft.nodes.length} pieces.`);
      }
      const title = read?.title?.replace(/\s+/g, " ").trim().slice(0, 200) || null;
      const envelope: ParseResult<Format, Source, "prompt"> = {
        events: draft?.events ?? [],
        nodes: draft?.nodes ?? [],
        summary: {
          session_id: options.session_id,
          source_hint: options.source_hint ?? null,
          detected_format: format,
          detected_labels: read?.labels ?? { user: [], assistant: [] },
          turn_count: draft?.turn ?? 0,
          user_turn_count: draft?.userTurns ?? 0,
          assistant_turn_count: draft?.assistantTurns ?? 0,
          event_count: draft?.events.length ?? 0,
          node_count: draft?.nodes.length ?? 0,
          character_count: file.text.length,
          line_count: file.text === "" ? 0 : file.text.split("\n").length,
          proposed_title: title ? { value: title, source_ref: { source: def.id, session_id: options.session_id, index: 0 }, inferred: false, inferred_reason: null } : null,
          proposed_outcome: null,
        },
        warnings: lossWarnings(reading),
        session_events: draft?.sessionEvents ?? [],
        ...(read ? { capture: { harness: read.capture.harness, kind: read.capture.kind, format, version: read.capture.version } } : {}),
      };
      const recognised = draft !== undefined && (draft.events.length > 0 || draft.nodes.length > 0);
      return readerResult(reader, recognised ? READ_OUTCOME.SESSION : READ_OUTCOME.UNRECOGNISED, envelope, read?.sessionId ?? null, reading);
    },
  };
  return reader;
}
