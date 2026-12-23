/**
 * TR-03: what a stored command says (`payload` of a `command` node, design/reference/tile-rule/README.md, "Stored shapes"): how it
 * ended, how long it took, what it printed and where it ran. TR-05 draws its tile and window from this. Everything here is text and is
 * never read as HTML. PURE.
 */

import { toolName } from "@/lib/tools/registry";

export interface CommandFacts {
  /** The harness it was sent from, by its name ("Claude Code"), when the record says. */
  harness: string | null;
  /** "Exit code 1", "Interrupted" or "End not recorded". */
  end: string;
  /** The exit code; null when it did not end with one, or none was recorded. */
  exitCode: number | null;
  /** "1.8 s"; null when the time was not recorded. */
  time: string | null;
  /** What it printed; null when nothing was recorded. */
  output: string | null;
  /** How many lines it printed, as recorded; counted when the record holds the text and no number. */
  outputLines: number | null;
  /** "project root"; null when it was not recorded. */
  where: string | null;
}

export const COMMAND_COPY = {
  exit: (code: number) => `Exit code ${code}`,
  interrupted: "Interrupted",
  endNotRecorded: "End not recorded",
  seconds: (ms: number) => `${(ms / 1000).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`,
  lines: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`,
  output: "Output",
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const count = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

/** A text's lines, without the empty ones a terminal leaves at the end. */
export const outputLinesOf = (text: string): string[] => (text.trim() ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/) : []);

export function commandFactsOf(payload: unknown): CommandFacts {
  const p = isRecord(payload) ? payload : {};
  const end = isRecord(p.end) ? p.end : {};
  const output = isRecord(p.output) ? p.output : {};
  const ms = count(p.duration_ms);
  const text = typeof output.text === "string" && output.text.trim() ? output.text : null;
  const harness = said(p.harness);
  const exitCode = end.kind === "exit" && typeof end.code === "number" ? end.code : null;
  return {
    harness: harness ? (toolName(harness) ?? harness) : null,
    exitCode,
    end: exitCode !== null ? COMMAND_COPY.exit(exitCode) : end.kind === "interrupted" ? COMMAND_COPY.interrupted : COMMAND_COPY.endNotRecorded,
    time: ms === null ? null : COMMAND_COPY.seconds(ms),
    output: text,
    outputLines: count(output.lines) ?? (text ? outputLinesOf(text).length : null),
    where: said(p.where),
  };
}

/** "Exit code 1", "1.8 s", "31 lines": the facts at the foot of a command's tile. */
export const commandFooterOf = (facts: CommandFacts): string[] =>
  [facts.end, facts.time, facts.outputLines ? COMMAND_COPY.lines(facts.outputLines) : null].filter((part): part is string => Boolean(part));

/** How many lines of its output a command's tile shows. */
export const COMMAND_SAMPLE_LINES = 2;

/**
 * The output a command's tile shows: its last two lines, only when there is something to read past the footer. A command that ended
 * with exit code 0 says all of that in its footer, so it shows none; the whole output is always in its window.
 */
export function commandSampleOf(facts: CommandFacts): string[] {
  if (!facts.output || facts.exitCode === 0) return [];
  return outputLinesOf(facts.output).filter((line) => line.trim()).slice(-COMMAND_SAMPLE_LINES);
}
