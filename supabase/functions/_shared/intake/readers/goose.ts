// =============================================================================
// buildgallery — the Goose session reader (RT-10)
// =============================================================================
// What `goose session export --format json` writes: the session with its
// conversation, each message's content being typed parts (text, toolRequest,
// toolResponse, thinking). A tool is named `extension__tool`: an extension Goose
// doesn't ship is the MCP server the call went through.
//
// Goose's docs describe the export and not its keys. What is not in this shape
// is counted and said, and nothing is guessed from it.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, CallLog, firstLine, isRec, jsonOf, recs, sessionFileReader, str, textOf, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "goose";
type Format = "goose_session_json";

/** The extensions Goose ships. */
const BUILT_IN = new Set([
  "developer", "computercontroller", "memory", "autovisualiser", "tutorial", "todo", "extensionmanager", "skills", "chatrecall", "code_execution", "summon", "apps", "tom", "analyze",
  "platform", "subagent", "dynamic_task", "orchestrator", "scheduler", "recipe", "final_output",
]);
const AGENTS = new Set(["subagent", "delegate", "summon__delegate", "subagent__execute_task"]);
const split = (name: string): { server: string; name: string } | null => {
  const m = /^([A-Za-z0-9-]+(?:_[A-Za-z0-9-]+)*?)__(.+)$/.exec(name);
  return m ? { server: m[1], name: m[2] } : null;
};
const KIT: ToolKit = {
  shell: ["developer__shell", "shell"],
  write: ["developer__write", "write"],
  edit: ["developer__edit", "edit"],
  own: (name) => {
    const at = split(name);
    return at === null || BUILT_IN.has(at.server);
  },
  server: (name) => {
    const at = split(name);
    return at && !BUILT_IN.has(at.server) ? at : null;
  },
};

const messagesOf = (root: Rec): Rec[] | null => {
  const list = Array.isArray(root.conversation) ? root.conversation : isRec(root.conversation) && Array.isArray(root.conversation.messages) ? root.conversation.messages : Array.isArray(root.messages) ? root.messages : null;
  return list ? recs(list) : null;
};
const sessionIn = (text: string): Rec | null => {
  const root = jsonOf(text);
  const messages = isRec(root) ? messagesOf(root) : null;
  if (!isRec(root) || !messages || typeof root.working_dir !== "string") return null;
  return messages.every((m) => typeof m.role === "string" && Array.isArray(m.content)) ? root : null;
};

export const gooseReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Goose session export",
  version: "1.0.0",
  provenance: [{ format: "goose_session_json", source: "Goose's docs say `goose session export --format json` keeps the conversation, its metadata and its settings; the keys are not published", identifier: "goose-docs.ai", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const root = sessionIn(file.text);
    return root ? { score: 0.9, seen: `a Goose session with ${messagesOf(root)?.length ?? 0} messages and its working folder` } : null;
  },

  read(file, options, reading) {
    const root = sessionIn(file.text);
    if (!root) return null;
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "Goose", reading);
    draft.cwd = str(root.working_dir);
    const calls = new CallLog(draft, KIT);
    const agents = new Map<string, { args: Rec; step: typeof draft.openStep; at: string | null; index: number }>();
    noteLoss(reading, "shape_not_published");
    const model = isRec(root.model_config) ? str(root.model_config.model_name) : null;
    const agent = (id: string, held: { args: Rec; step: typeof draft.openStep; at: string | null; index: number }, returned: string | null) =>
      draft.within(held.step, () => draft.subagent({ agent_id: id, title: str(held.args.name) ?? str(held.args.source), task: str(held.args.instructions) ?? str(held.args.prompt) ?? str(held.args.task), model: str(held.args.model), returned, messages: 0, at: held.at, ref: { record_index: held.index } }));
    (messagesOf(root) ?? []).forEach((message, i) => {
      const at = timeOf(message.created);
      const ref = { record_index: i + 1, ...(str(message.id) ? { record_id: str(message.id) as string } : {}) };
      const parts = recs(message.content);
      const said = textOf(parts.filter((p) => p.type === "text")).text;
      if (message.role === "user") {
        for (const part of parts) {
          if (part.type !== "toolResponse") continue;
          const result = isRec(part.toolResult) ? part.toolResult : {};
          const value = isRec(result.value) ? result.value.content : result.value;
          const output = textOf(value).text || str(result.error);
          const id = str(part.id);
          const held = id ? agents.get(id) : undefined;
          if (held && id) {
            agents.delete(id);
            agent(id, held, firstLine(output));
          } else calls.result(id, output);
        }
        const meta = isRec(message.metadata) ? message.metadata : {};
        if (said.trim() === "") return;
        if (meta.userVisible === false) {
          noteLoss(reading, "injected_context_not_a_prompt");
          return;
        }
        draft.prompt(said, at, ref);
        return;
      }
      if (message.role !== "assistant") {
        noteLoss(reading, "unknown_record_type");
        return;
      }
      if (model) draft.session("model", model, at);
      draft.reply(said);
      for (const part of parts) {
        if (part.type === "toolRequest") {
          const call = isRec(part.toolCall) && isRec(part.toolCall.value) ? part.toolCall.value : isRec(part.toolCall) ? part.toolCall : {};
          const name = str(call.name) ?? "";
          const id = str(part.id);
          const args = argsOf(call.arguments);
          if (AGENTS.has(name) && id) {
            draft.tool(name);
            agents.set(id, { args, step: draft.openStep, at, index: i + 1 });
          } else calls.call({ name, args, id, at, ref });
        } else if (part.type === "thinking" || part.type === "redactedThinking" || part.type === "reasoning") noteLoss(reading, "thinking_not_carried");
        else if (part.type !== "text") noteLoss(reading, "unknown_part");
      }
    });
    for (const [id, held] of agents) agent(id, held, null);
    calls.finish();
    noteLoss(reading, "subagent_log_not_supplied", draft.nodes.filter((n) => n.type === "agent_config").length);
    return { format: "goose_session_json", draft, sessionId: str(root.id), title: str(root.name) ?? str(root.description), capture: { harness: "goose", kind: "export_file", version: str(root.goose_version) }, labels: { user: ["user"], assistant: ["assistant"] } };
  },
});
