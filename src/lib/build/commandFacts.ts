/**
 * TR-03, TR-05: what a stored command says (`payload` of a `command` node, or of a manual step that holds one:
 * design/reference/tile-rule/README.md, "Stored shapes"): the command, how it ended, how long it took, what it printed and where it
 * ran. Its tile and its window are drawn from this and read nothing else. Everything here is text and is never read as HTML. PURE.
 */

import { toolName } from "@/lib/tools/registry";

import { completenessOf, withPart, type Completeness, type PastedPart } from "./completeness";

export interface CommandFacts {
  /** The command itself. */
  line: string;
  /** The harness it was sent from, by its name ("Claude Code"), when the record says. */
  harness: string | null;
  /** "bash"; null when it was not recorded. */
  shell: string | null;
  /** A person ran it by hand, not the harness. */
  byHand: boolean;
  /** "Exit code 1", "Interrupted" or "End not recorded". */
  end: string;
  /** The exit code; null when it did not end with one, or none was recorded. */
  exitCode: number | null;
  /** TR-10: how it ended, as it is stored. */
  endKind: CommandEnd["kind"];
  /** "1.8 s"; null when the time was not recorded. */
  time: string | null;
  /** The same, in milliseconds, for the screen that changes it. */
  durationMs: number | null;
  /** What it printed; null when nothing was recorded. */
  output: string | null;
  /** How many lines it printed, as recorded; counted when the record holds the text and no number. */
  outputLines: number | null;
  /** "project root"; null when it was not recorded. */
  where: string | null;
  /** The source said where it stood among what its step did. False: "Order not recorded". */
  ordered: boolean;
  /** TR-10: the builder put the step's pieces in this order; nothing recorded it. */
  orderedByBuilder: boolean;
  /** It came from a session log, not from a person's hands. */
  /** Its line in that log, when the record says. */
  logLine: number | null;
  missing: Completeness;
  /** TR-08: the builder's note on it ("before the fix"), from the piece itself (`build_nodes.note`). */
  note?: string | null;
}

export const COMMAND_COPY = {
  exit: (code: number) => `Exit code ${code}`,
  interrupted: "Interrupted",
  endNotRecorded: "End not recorded",
  notRecorded: "Not recorded",
  seconds: (ms: number) => `${(ms / 1000).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`,
  lines: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`,
  command: "Command",
  output: "Output",
  facts: "Facts",
  byHand: "Ran by hand",
  /** The head of two or more commands in a row. */
  run: (n: number) => `${n.toLocaleString("en-GB")} commands`,
  /** Where the command ran: "Run in the project root.", the words the prompt gives; any other folder by its name. */
  ranIn: (where: string) => (where === "project root" ? "Run in the project root." : `In the folder ${where}.`),
  /** "Second of 3 commands in Step 5, in the order the session recorded." */
  place: (at: number, of: number, step: string) => (of === 1 ? `The only command in ${step}.` : `${ordinal(at)} of ${of.toLocaleString("en-GB")} commands in ${step}, in the order the session recorded.`),
  /** TR-10: the same place, where the builder set the order. */
  placeByBuilder: (at: number, of: number, step: string) => `${of === 1 ? `The only command in ${step}.` : `${ordinal(at)} of ${of.toLocaleString("en-GB")} commands in ${step}.`} ${COMMAND_COPY.orderByBuilder}.`,
  orderByBuilder: "Order set by the builder",
  orderNotRecorded: "Order not recorded",
  showAll: "Show all",
  showLess: "Show less",
  folded: (n: number) => `${COMMAND_COPY.foldedHere(n)} · Show all reveals them`,
  foldedHere: (n: number) => `${COMMAND_COPY.lines(n)} folded here`,
  noOutput: "It printed nothing that was recorded.",
  requestedBy: "Requested by",
  where: "Where",
  end: "End",
  duration: "Duration",
  shell: "Shell",
  listedIn: "Listed in",
  source: "Source",
  sessionLog: (day: string) => (day ? `From the session log, ${day}` : "From the session log"),
  builder: "The builder",
  moreDetails: "More details",
  hideDetails: "Hide details",
  logLine: "Session log line",
  inputs: "Inputs",
  /** An input's line in a command's window: the version of the code it ran against. */
  versionFrom: (kind: string, step: string) => `${kind} · the version written in ${step}`,
  opens: (name: string) => `Open ${name}`,
  copyOutput: "Copy output",
  copyCommand: "Copy command",
  copiedOutput: "Output copied",
  copiedCommand: "Command copied",
  copyFailed: "Couldn't copy. Select the text and copy it.",
} as const;

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"] as const;
/** "Second"; past the tenth, "Number 11", so no ending is worked out. */
const ordinal = (n: number): string => ORDINALS[n - 1] ?? `Number ${n}`;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const count = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

/** The colour codes a terminal writes into its text: they are not part of what a reader sees there. */
// eslint-disable-next-line no-control-regex
const COLOUR_CODES = /\u001b\[[0-9;?]*[A-Za-z]/g;

/** A text's lines, without the empty ones a terminal leaves at the end. */
export const outputLinesOf = (text: string): string[] => (text.trim() ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/) : []);

/** `source` is the node's `source_ref`: where in a session log it came from. */
export function commandFactsOf(payload: unknown, source?: unknown): CommandFacts {
  const p = isRecord(payload) ? payload : {};
  const end = isRecord(p.end) ? p.end : {};
  const output = isRecord(p.output) ? p.output : {};
  const ms = count(p.duration_ms);
  const text = typeof output.text === "string" && output.text.trim() ? output.text.replace(COLOUR_CODES, "") : null;
  const harness = said(p.harness);
  const exitCode = end.kind === "exit" && typeof end.code === "number" ? end.code : null;
  return {
    line: said(p.command) ?? "",
    harness: harness ? (toolName(harness) ?? harness) : null,
    shell: said(p.shell),
    byHand: p.requested_by === "builder",
    exitCode,
    endKind: exitCode !== null ? "exit" : end.kind === "interrupted" ? "interrupted" : "not_recorded",
    end: exitCode !== null ? COMMAND_COPY.exit(exitCode) : end.kind === "interrupted" ? COMMAND_COPY.interrupted : COMMAND_COPY.endNotRecorded,
    durationMs: ms,
    time: ms === null ? null : COMMAND_COPY.seconds(ms),
    output: text,
    outputLines: count(output.lines) ?? (text ? outputLinesOf(text).length : null),
    where: said(p.where),
    ordered: typeof p.order === "number",
    orderedByBuilder: p.order_by === "builder",
    logLine: isRecord(source) ? count(source.record_index) : null,
    missing: completenessOf(p),
  };
}

/**
 * A manual step whose person ran a command (`payload.command`): its facts, or null for any other manual step. A draft made before the
 * two shapes were one holds the command's keys together under `command`.
 */
export function manualCommandOf(payload: unknown): CommandFacts | null {
  if (!isRecord(payload)) return null;
  const held = isRecord(payload.command) ? { ...payload.command, command: payload.command.command ?? payload.command.text } : payload;
  const facts = commandFactsOf(held);
  return facts.line ? { ...facts, byHand: true } : null;
}

/* ── typed in by the builder (TR-10) ── */

/** How a command ended, as the builder says it. */
export type CommandEnd = { kind: "exit"; code: number } | { kind: "interrupted" } | { kind: "not_recorded" };

/** A command as the builder types it in. */
export interface CommandInput {
  command: string;
  /** What it printed, as pasted. */
  output: string;
  /** "I pasted only part of it". */
  part: PastedPart;
  end: CommandEnd;
  durationMs: number | null;
  /** The session's harness, by its stored name; null when the session names none. */
  harness?: string | null;
  /** TR-09: whether the imported words of a changed command are kept. */
  keepOriginal?: boolean;
}

export const COMMAND_MAX = 2_000;
export const COMMAND_OUTPUT_MAX = 100_000;
/** What a shell can return. */
export const EXIT_CODE_MAX = 255;

/** Why a typed command cannot be saved, or null when it can. */
export function commandRefusal({ command, output, end, durationMs }: CommandInput): string | null {
  if (!command.trim()) return "A command needs its words.";
  if (command.length > COMMAND_MAX) return `Command: ${COMMAND_MAX.toLocaleString("en-GB")} characters max`;
  if (output.length > COMMAND_OUTPUT_MAX) return `Output: ${COMMAND_OUTPUT_MAX.toLocaleString("en-GB")} characters max`;
  if (end.kind === "exit" && !(Number.isInteger(end.code) && end.code >= 0 && end.code <= EXIT_CODE_MAX)) return `An exit code is 0 to ${EXIT_CODE_MAX}.`;
  if (durationMs !== null && !(Number.isFinite(durationMs) && durationMs >= 0)) return "A duration is a number of seconds.";
  return null;
}

/** The keys a typed command stores. `was`: the payload of one that is there, whose other keys (its folder, its shell, its place) stay. */
export function typedCommandOf(input: CommandInput, by: "harness" | "builder", was: Record<string, unknown> = {}): Record<string, unknown> {
  const { output: _output, duration_ms: _duration, ...kept } = was;
  const text = input.output.trim() ? input.output.replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd() : "";
  return withPart(
    {
      ...kept,
      command: input.command.trim(),
      requested_by: by,
      ...(input.harness ? { harness: input.harness } : null),
      end: input.end.kind === "exit" ? { kind: "exit", code: input.end.code } : { kind: input.end.kind },
      ...(input.durationMs === null ? null : { duration_ms: Math.round(input.durationMs) }),
      ...(text ? { output: { text, lines: outputLinesOf(text).length } } : null),
    },
    text ? input.part : null,
  );
}

/** "Exit code 1", "1.8 s", "31 lines": the facts at the foot of a command's tile. By hand: "Ran by hand", its end and its time. */
export const commandFooterOf = (facts: CommandFacts): string[] =>
  (facts.byHand ? [COMMAND_COPY.byHand, facts.end, facts.time] : [facts.end, facts.time, facts.outputLines ? COMMAND_COPY.lines(facts.outputLines) : null]).filter((part): part is string => Boolean(part));

/** How many lines of its output a command's tile shows. */
export const COMMAND_SAMPLE_LINES = 2;

/** A line that starts by saying something went wrong ("× keeps comments", "error TS2304"), and one that counts it ("1 failed | 5 passed"). */
const WENT_WRONG = /^\s*(?:[×✕✖✗✘]|error\b|fail(?:ed|ure)?\b|fatal\b)/i;
const COUNTS_WRONG = /\b\d+\s+(?:failed|failing|failures?|errors?)\b/i;

/** Lines moved left together, so the first of them starts at the edge. */
const flushLeft = (lines: readonly string[]): string[] => {
  const by = Math.min(...lines.map((line) => /^\s*/.exec(line)?.[0].length ?? 0));
  return lines.map((line) => line.slice(by));
};

/**
 * The output a command's tile shows, as it was printed: only when there is something to read past the footer. A command that ended with
 * exit code 0 says all of that in its footer, so it shows none. Two lines at most: the first that says what went wrong and the last
 * that counts it, where the output has both; otherwise its last two. The whole output is always in its window.
 */
export function commandSampleOf(facts: CommandFacts): string[] {
  if (!facts.output || facts.exitCode === 0) return [];
  const lines = outputLinesOf(facts.output).filter((line) => line.trim());
  const wrong = lines.findIndex((line) => WENT_WRONG.test(line));
  const counted = lines.reduce((found, line, at) => (COUNTS_WRONG.test(line) ? at : found), -1);
  return flushLeft(wrong >= 0 && counted > wrong ? [lines[wrong], lines[counted]] : lines.slice(-COMMAND_SAMPLE_LINES));
}

/** How much of a long output its window shows before Show all. */
export const OUTPUT_HEAD = 10;
export const OUTPUT_TAIL = 6;

export interface FoldedOutput {
  head: string[];
  /** How many lines are folded between the two; 0 when all of them are shown. */
  folded: number;
  tail: string[];
}

/** The first and last lines of a text, and exactly how many stand between them. One of `most` lines or fewer is not folded. */
export function foldLines(lines: readonly string[], head: number, tail: number, most = head + tail): FoldedOutput {
  if (lines.length <= Math.max(most, head + tail)) return { head: [...lines], folded: 0, tail: [] };
  return { head: lines.slice(0, head), folded: lines.length - head - tail, tail: lines.slice(-tail) };
}

/** An output's first ten and last six lines, and exactly how many stand between them. One that fits is not folded. */
export const foldedOutputOf = (text: string): FoldedOutput => foldLines(outputLinesOf(text), OUTPUT_HEAD, OUTPUT_TAIL);

/** Where a command stands among the commands of its step; null for one that is in no step. */
export function commandPlaceOf(pieces: readonly { id: string; step?: { kind: string } }[], id: string): { at: number; of: number } | null {
  const commands = pieces.filter((piece) => piece.step?.kind === "command");
  const at = commands.findIndex((piece) => piece.id === id);
  return at < 0 ? null : { at: at + 1, of: commands.length };
}

/** Pieces in their drawn order, with two or more commands next to each other held together. */
export type CommandRun<T> = { kind: "one"; piece: T } | { kind: "commands"; pieces: T[] };

/** TR-05 (Decision 10): how a step's pieces are drawn. The fold is a way of drawing: no piece changes its number or its place. */
export function commandRunsOf<T>(pieces: readonly T[], isCommand: (piece: T) => boolean): CommandRun<T>[] {
  const out: CommandRun<T>[] = [];
  let run: T[] = [];
  const close = () => {
    if (run.length > 1) out.push({ kind: "commands", pieces: run });
    else if (run.length === 1) out.push({ kind: "one", piece: run[0] });
    run = [];
  };
  for (const piece of pieces) {
    if (isCommand(piece)) run.push(piece);
    else {
      close();
      out.push({ kind: "one", piece });
    }
  }
  close();
  return out;
}

/** Commands in a row are shown until there are more than this many of them. */
export const RUN_OPEN_MAX = 3;
