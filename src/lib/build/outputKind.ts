/**
 * TR-02: the line over a piece a step brought back, and its name: "Code · TypeScript · 84 lines", "Plan · Proposed approach",
 * "Command · Claude Code", "File". The step it sits in is said by where it is drawn, so the line never says "Output" or "Made by".
 * PURE, read from the stored node.
 */

import { LANGUAGE_LABEL } from "./codeFields";
import { CODE_TYPE, COMMAND_TYPE, TEXT_TYPE } from "./graph";
import { toolName } from "@/lib/tools/registry";

export const OUTPUT_KIND_COPY = {
  file: "File",
  code: "Code",
  command: "Command",
  text: "Text",
  plan: "Plan",
  workflow: "Workflow",
  planKinds: { proposed_approach: "Proposed approach", task_list: "Recorded task list" } as Record<string, string>,
  lines: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const lineCount = (text: string): number => (text.trim() ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/).length : 0);

/** The kind of an output and at most two short facts. */
export function outputEyebrowOf(node: { type: string; payload?: unknown }): string {
  const payload = isRecord(node.payload) ? node.payload : {};
  const parts = ((): (string | null)[] => {
    if (node.type === CODE_TYPE) {
      const language = str(payload.language);
      const n = lineCount(str(payload.source) ?? "");
      return [OUTPUT_KIND_COPY.code, language && language !== "other" ? (LANGUAGE_LABEL[language] ?? null) : null, n > 0 ? OUTPUT_KIND_COPY.lines(n) : null];
    }
    if (node.type === COMMAND_TYPE) {
      const harness = str(payload.harness);
      return [OUTPUT_KIND_COPY.command, harness ? (toolName(harness) ?? harness) : null];
    }
    if (node.type === TEXT_TYPE) {
      if (payload.variant !== "plan") return [OUTPUT_KIND_COPY.text];
      const kind = isRecord(payload.plan) ? str(payload.plan.kind) : null;
      return [OUTPUT_KIND_COPY.plan, kind ? (OUTPUT_KIND_COPY.planKinds[kind] ?? null) : null];
    }
    return [isRecord(payload.workflow) ? OUTPUT_KIND_COPY.workflow : OUTPUT_KIND_COPY.file];
  })();
  return parts.filter(Boolean).join(" · ");
}

const FIRST_LINE_MAX = 80;

/** What a command or a text is called when nobody titled it: the command itself, the text's heading, or its first line. */
export function outputNameOf(node: { type: string; payload?: unknown }): string | null {
  const payload = isRecord(node.payload) ? node.payload : {};
  if (node.type === COMMAND_TYPE) return str(payload.command);
  if (node.type !== TEXT_TYPE) return null;
  const first = str(str(payload.text)?.split(/\r?\n/)[0]);
  return str(payload.heading) ?? (first && first.length > FIRST_LINE_MAX ? `${first.slice(0, FIRST_LINE_MAX - 1)}…` : first);
}
