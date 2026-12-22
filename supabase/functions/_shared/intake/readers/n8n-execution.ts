// =============================================================================
// buildgallery — the n8n execution reader (RT-10)
// =============================================================================
// One run of a workflow, as n8n's API gives it with `includeData=true`: the
// workflow it ran, and what each node did, in `data.resultData.runData`.
//
// Each node that ran is a step in n8n, so each is one here: a Tool step, in the
// order they ran, with the models and tools that were plugged into it. A chat
// trigger's message is the one thing a person sent, so it is the only prompt.
// The rest of what a node was given and passed on is that run's own data, and is
// never carried.
// =============================================================================

import type { ProposedNode } from "../envelope.ts";
import { createLocalIdMinter } from "../local-id.ts";
import type { IntakeFile } from "../reader.ts";
import { RUN_TOO_LARGE } from "../losses.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { arr, isRec, jsonOf, recs, sessionFileReader, str, timeOf } from "./session-file.ts";
import type { Rec } from "./session-file.ts";

const SOURCE = "n8n-execution";
type Format = "n8n_execution";

const runDataOf = (execution: Rec): Rec | null => {
  const data = isRec(execution.data) ? execution.data : {};
  const result = isRec(data.resultData) ? data.resultData : {};
  return isRec(result.runData) ? result.runData : null;
};
const isExecution = (v: unknown): v is Rec => isRec(v) && runDataOf(v) !== null && isRec(v.workflowData) && Array.isArray(v.workflowData.nodes);
/** n8n sends a run without its data, and says so, when the data is over its size limit. */
const isTooLarge = (v: unknown): v is Rec => isRec(v) && v.dataTooLargeToDisplay === true && runDataOf(v) === null;
/** One execution, or a page of them ({ data: [...] }). */
function executionsIn(text: string): { runs: Rec[]; tooLarge: number } {
  const root = jsonOf(text);
  const list = Array.isArray(root) ? root : isRec(root) && Array.isArray(root.data) ? root.data : [root];
  return { runs: list.filter(isExecution), tooLarge: list.filter(isTooLarge).length };
}

/** "n8n-nodes-base.googleSheets" as "Google Sheets"; "lmChatAnthropic" as "Anthropic". */
export function serviceOf(type: string): string {
  const last = type.split(".").pop() ?? type;
  const bare = last.replace(/^(lmChat|lm|tool|memory|embeddings|vectorStore)(?=[A-Z])/, "").replace(/(Trigger|Tool)$/, "") || last;
  const words = bare.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  return (words.charAt(0).toUpperCase() + words.slice(1)).replace(/\bOpen Ai\b/, "OpenAI").replace(/\b(Http|Html|Ai|Ftp|Ssh|Rss|Aws|Mcp)\b/g, (w) => w.toUpperCase());
}

const modelOf = (node: Rec): string | null => {
  const p = isRec(node.parameters) ? node.parameters : {};
  const said = [p.model, p.modelId, p.modelName].map((m) => str(m) ?? (isRec(m) ? str(m.value) : null)).find((m) => m !== null) ?? null;
  return said && !said.startsWith("=") ? said.replace(/^models\//, "") : null;
};

/** What a node was set to do: "append on sheet". */
const didOf = (node: Rec): string | null => {
  const p = isRec(node.parameters) ? node.parameters : {};
  const [resource, operation] = [str(p.resource), str(p.operation)];
  return operation ? `${operation}${resource ? ` ${resource}` : ""}` : null;
};

const firstJson = (run: Rec): Rec => {
  const main = isRec(run.data) ? arr(run.data.main) : [];
  const item = recs(main[0])[0];
  return item && isRec(item.json) ? item.json : {};
};

export const n8nExecutionReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "n8n execution",
  version: "1.1.0",
  provenance: [{ format: "n8n_execution", source: "n8n's API, an execution with includeData=true: workflowData with its nodes and connections, and data.resultData.runData by node name", identifier: "docs.n8n.io/api; the outer fields, @n8n/api-types 2.7.3", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const { runs: found, tooLarge } = executionsIn(file.text);
    if (found.length === 0 && tooLarge > 0) return { score: 0.97, seen: "an n8n execution without its data, which n8n says was too large" };
    return found.length > 0 ? { score: 0.97, seen: `${found.length} n8n ${found.length === 1 ? "execution" : "executions"} with the data of each node` } : null;
  },

  read(file, options, reading) {
    const { runs: found, tooLarge } = executionsIn(file.text);
    if (found.length === 0 && tooLarge > 0) {
      noteLoss(reading, RUN_TOO_LARGE);
      return null;
    }
    const execution = found[0];
    const runData = execution ? runDataOf(execution) : null;
    if (!execution || !runData) return null;
    noteLoss(reading, "more_runs_in_file", found.length - 1 + tooLarge);
    const workflow = execution.workflowData as Rec;
    const nodes = new Map(recs(workflow.nodes).map((n) => [str(n.name) ?? "", n]));
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "n8n", reading);
    const mint = createLocalIdMinter();

    // What is plugged into a node (a model, a tool, a memory) runs inside it: ai_* connections, source to target.
    const plugged = new Map<string, { name: string; as: string }[]>();
    const inside = new Set<string>();
    for (const [from, byType] of Object.entries(isRec(workflow.connections) ? workflow.connections : {})) {
      if (!isRec(byType)) continue;
      for (const [as, outputs] of Object.entries(byType)) {
        if (!as.startsWith("ai_")) continue;
        inside.add(from);
        for (const target of arr(outputs).flatMap(recs)) plugged.set(str(target.node) ?? "", [...(plugged.get(str(target.node) ?? "") ?? []), { name: from, as }]);
      }
    }

    const ran = Object.entries(runData)
      .map(([name, runs]) => ({ name, runs: recs(runs) }))
      .filter((r) => r.runs.length > 0)
      .map((r) => ({ ...r, order: typeof r.runs[0].executionIndex === "number" ? r.runs[0].executionIndex : Number(r.runs[0].startTime ?? 0) }))
      .sort((a, b) => a.order - b.order);

    const made: ProposedNode<typeof SOURCE>[] = [];
    for (const { name, runs } of ran) {
      const node = nodes.get(name) ?? {};
      const type = str(node.type) ?? "";
      if (type.endsWith("stickyNote") || inside.has(name)) continue;
      const at = timeOf(runs[0].startTime);
      const asked = /chatTrigger$/i.test(type) ? str(firstJson(runs[0]).chatInput) : null;
      if (asked) {
        draft.prompt(asked, at, { record_id: name });
        continue;
      }
      const parts = plugged.get(name) ?? [];
      const models = [modelOf(node), ...parts.filter((p) => p.as === "ai_languageModel").map((p) => modelOf(nodes.get(p.name) ?? {}))].filter((m): m is string => m !== null);
      const tools = parts.filter((p) => p.as === "ai_tool" && runData[p.name] !== undefined).map((p) => serviceOf(str(nodes.get(p.name)?.type) ?? p.name));
      for (const model of models) draft.session("model", model, at);
      const failed = runs.some((r) => r.executionStatus === "error" || isRec(r.error));
      const did = [didOf(node), failed ? "stopped with an error" : null, runs.length > 1 ? `ran ${runs.length} times` : null].filter((x) => x !== null).join(", ");
      const step = draft.openStep;
      made.push({
        local_id: mint(),
        type: "integration",
        title: name,
        note: null,
        payload: { order: made.length + 1, step: true, service: serviceOf(type), ...(did ? { scopes: did } : {}), ...(models.length > 0 ? { models: [...new Set(models)] } : {}), ...(tools.length > 0 ? { tools: [...new Set(tools)] } : {}), ...(at ? { recorded_at: at } : {}) },
        source_ref: { source: SOURCE, session_id: options.session_id, index: step?.source_ref.index ?? 0, record_id: name },
        inferred: false,
        inferred_reason: null,
      });
    }
    // The last node to answer in words is the reply to the chat's message.
    const answer = [...ran].reverse().map((r) => firstJson(r.runs[r.runs.length - 1])).map((j) => str(j.output) ?? str(j.text)).find((t) => t !== null);
    if (draft.openStep && answer) draft.reply(answer);
    draft.nodes.push(...made);
    noteLoss(reading, "node_data_not_carried", made.length);
    const meta = isRec(execution.workflowData) ? execution.workflowData : {};
    return { format: "n8n_execution", draft, sessionId: str(execution.id) ?? (typeof execution.id === "number" ? String(execution.id) : null), title: str(meta.name), capture: { harness: "n8n", kind: "export_file", version: null }, labels: { user: ["chatInput"], assistant: [] } };
  },
});
