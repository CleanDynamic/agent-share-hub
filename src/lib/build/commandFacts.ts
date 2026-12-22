// TR-02: what a Command and a Text say on their card, in their window and to Find, read from the stored shapes in
// design/reference/tile-rule/README.md ("Stored shapes"). TR-05 and TR-06 give both kinds their own tiles and windows from the same
// reader; until then this is the one place that reads the two payloads. PURE. Everything here is text: nothing is ever read as HTML.

import { toolName } from "@/lib/tools/registry";

import type { Step } from "./graph";

export interface CommandFacts {
  /** The harness it was sent from, by its name ("Claude Code"), when the record says. */
  harness: string | null;
  /** "Exit code 1", "Interrupted" or "End not recorded". */
  end: string;
  /** "1.8 s"; null when the time was not recorded. */
  time: string | null;
  /** What it printed; null when nothing was recorded. */
  output: string | null;
  /** How many lines it printed, as recorded. */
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
  command: "Command",
  output: "Output",
  noOutput: "No output recorded.",
  ranIn: (where: string) => `In ${where}`,
} as const;

/** How many lines of output a command's card shows. */
export const COMMAND_OUTPUT_LINES = 2;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const count = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

export function commandFactsOf(payload: unknown): CommandFacts {
  const p = isRecord(payload) ? payload : {};
  const end = isRecord(p.end) ? p.end : {};
  const output = isRecord(p.output) ? p.output : {};
  const ms = count(p.duration_ms);
  const text = typeof output.text === "string" && output.text.trim() ? output.text : null;
  return {
    harness: said(p.harness) ? (toolName(said(p.harness) as string) ?? said(p.harness)) : null,
    end: end.kind === "exit" && typeof end.code === "number" ? COMMAND_COPY.exit(end.code) : end.kind === "interrupted" ? COMMAND_COPY.interrupted : COMMAND_COPY.endNotRecorded,
    time: ms === null ? null : COMMAND_COPY.seconds(ms),
    output: text,
    outputLines: count(output.lines) ?? (text ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/).length : null),
    where: said(p.where),
  };
}

/** "Exit code 1", "1.8 s", "31 lines". */
export const commandFooterOf = (facts: CommandFacts): string[] => [facts.end, facts.time, facts.outputLines === null ? null : COMMAND_COPY.lines(facts.outputLines)].filter((part): part is string => Boolean(part));

/** The words Find searches in a piece besides its title: a command's output, a text's words, code's source, a prompt's text. */
export const searchedWordsOf = (step: Pick<Step, "text" | "command">): string => [step.text, step.command?.output].filter(Boolean).join("\n");
