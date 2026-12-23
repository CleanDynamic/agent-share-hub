/**
 * TR-02: the line over a piece a step brought back, and its name: "Code · TypeScript · 84 lines", "Plan · Proposed approach",
 * "Command · Claude Code", "File". The step it sits in is said by where it is drawn, so the line never says "Output" or "Made by".
 * PURE, read from the stored node.
 */

import { LANGUAGE_LABEL } from "./codeFields";
import { CODE_TYPE, COMMAND_TYPE, TEXT_TYPE } from "./graph";
import { TEXT_COPY, textFactsOf } from "./textFacts";
import { WORKFLOW_COPY, workflowFactsOf } from "./workflowFacts";
import { toolName } from "@/lib/tools/registry";

export const OUTPUT_KIND_COPY = {
  file: "File",
  code: "Code",
  command: "Command",
  text: "Text",
  plan: "Plan",
  workflow: "Workflow",
  lines: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const lineCount = (text: string): number => (text.trim() ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/).length : 0);

/** The kind of an output and at most two short facts. `revises` is the number of the plan a revision changes, once the pieces are numbered. */
export function outputEyebrowOf(node: { type: string; payload?: unknown }, revises?: string): string {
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
      const { plan } = textFactsOf(payload);
      if (!plan) return [OUTPUT_KIND_COPY.text];
      return [OUTPUT_KIND_COPY.plan, revises ? TEXT_COPY.revisionOf(revises) : plan.kind ? TEXT_COPY.kinds[plan.kind] : null];
    }
    const workflow = workflowFactsOf(payload);
    if (!workflow) return [OUTPUT_KIND_COPY.file];
    return [OUTPUT_KIND_COPY.workflow, workflow.platformName, workflow.nodes.length > 0 ? WORKFLOW_COPY.nodes(workflow.nodes.length) : null];
  })();
  return parts.filter(Boolean).join(" · ");
}

const FIRST_LINE_MAX = 80;

/** What a command or a text is called when nobody titled it: the command itself, the text's heading, or its first line. */
export function outputNameOf(node: { type: string; payload?: unknown }): string | null {
  const payload = isRecord(node.payload) ? node.payload : {};
  if (node.type === COMMAND_TYPE) return str(payload.command);
  if (node.type !== TEXT_TYPE) return null;
  // TR-06: a plan that is only its list is called by the first thing on it.
  const facts = textFactsOf(payload);
  const first = str(str(payload.text)?.split(/\r?\n/)[0]) ?? facts.plan?.items[0]?.text ?? null;
  return str(payload.heading) ?? (first && first.length > FIRST_LINE_MAX ? `${first.slice(0, FIRST_LINE_MAX - 1)}…` : first);
}
