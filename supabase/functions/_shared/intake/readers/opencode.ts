// =============================================================================
// buildgallery — the OpenCode 1.x session reader (RT-10)
// =============================================================================
// What `opencode export <session>` writes: { info: Session, messages: [{ info:
// Message, parts: Part[] }] }. Every message names its model, so a change of
// model part way is read from the messages. A `task` call or a `subtask` part is
// a subagent: its own session is a separate export, so its messages are not
// here, and its model is only when the call records it.
//
// OpenCode 2 kept the wrapper and changed the messages: `opencode-2.ts`.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, CallLog, exitOf, firstLine, isRec, jsonOf, recs, sessionFileReader, str, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "opencode";
type Format = "opencode_export";

const OWN = new Set([
  "bash", "edit", "write", "read", "grep", "glob", "list", "ls", "patch", "apply_patch", "multiedit", "todowrite", "todoread", "webfetch", "websearch",
  "codesearch", "task", "skill", "question", "lsp", "batch", "plan_enter", "plan_exit", "invalid", "StructuredOutput",
]);
const KIT: ToolKit = { shell: ["bash"], write: ["write"], edit: ["edit"], own: (name) => OWN.has(name) };

const sessionIn = (text: string): Rec | null => {
  const root = jsonOf(text);
  if (!isRec(root) || !isRec(root.info) || !Array.isArray(root.messages)) return null;
  const messages = recs(root.messages);
  return typeof root.info.id === "string" && messages.every((m) => isRec(m.info) && Array.isArray(m.parts)) ? root : null;
};

const modelOf = (info: Rec): string | null => str(info.modelID) ?? (isRec(info.model) ? str(info.model.modelID) : null);

export const openCodeReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "OpenCode session export",
  version: "1.0.0",
  provenance: [{ format: "opencode_export", source: "OpenCode's own types for a session, its messages and their parts; the export wraps them as { info, messages }", identifier: "@opencode-ai/sdk 1.19.6", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const root = sessionIn(file.text);
    return root ? { score: 0.95, seen: `a session with ${recs(root.messages).length} messages, each with info and parts` } : null;
  },

  read(file, options, reading) {
    const root = sessionIn(file.text);
    if (!root) return null;
    const info = root.info as Rec;
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "OpenCode", reading);
    draft.cwd = str(info.directory);
    const calls = new CallLog(draft, KIT);
    recs(root.messages).forEach((message, i) => {
      const head = message.info as Rec;
      const parts = recs(message.parts);
      const at = timeOf(isRec(head.time) ? head.time.created : null);
      const ref = { record_index: i + 1, ...(str(head.id) ? { record_id: str(head.id) as string } : {}) };
      const said = parts.filter((p) => p.type === "text" && p.synthetic !== true && p.ignored !== true).map((p) => str(p.text)).filter((t): t is string => t !== null).join("\n\n");
      const subagent = (args: Rec, extra: { id: string; model?: string | null; returned?: string | null }) =>
        draft.subagent({ agent_id: extra.id, title: str(args.description) ?? str(args.agent) ?? str(args.subagent_type), task: str(args.prompt), model: extra.model, returned: extra.returned, messages: 0, at, ref });
      if (head.role === "user") {
        const files = parts.filter((p) => p.type === "file");
        if (said.trim() === "" && files.length === 0) {
          noteLoss(reading, "injected_context_not_a_prompt", parts.some((p) => p.type === "text") ? 1 : 0);
          return;
        }
        draft.prompt(said, at, ref);
        const step = draft.openStep;
        if (step && files.length > 0) step.payload.items = files.map((p, n) => ({ role: "sent", name: str(p.filename) ?? `file-${n + 1}`, text: null, mime: str(p.mime), size: null, hash: null }));
      } else {
        // A compaction's own message is a summary the harness wrote.
        if (head.summary === true) {
          draft.session("compaction", null, at);
          noteLoss(reading, "derived_text_not_carried");
          return;
        }
        const model = modelOf(head);
        if (model) draft.session("model", model, at);
        draft.reply(said);
      }
      for (const part of parts) {
        if (part.type === "tool") {
          const state = isRec(part.state) ? part.state : {};
          const args = argsOf(state.input);
          const name = str(part.tool) ?? "";
          const meta = isRec(state.metadata) ? state.metadata : {};
          const id = str(part.callID);
          const output = str(state.output) ?? str(state.error);
          if (name === "task") {
            draft.tool(name);
            subagent(args, { id: str(meta.sessionId) ?? str(meta.sessionID) ?? id ?? `task-${i + 1}`, model: isRec(meta.model) ? str(meta.model.modelID) : null, returned: firstLine(output?.replace(/<\/?task[^>]*>/g, "")) });
          } else {
            calls.call({ name, args, id, at, ref });
            calls.result(id, output, exitOf(meta.exit));
          }
        } else if (part.type === "subtask") subagent(part, { id: str(part.id) ?? `subtask-${i + 1}`, model: isRec(part.model) ? str(part.model.modelID) : null });
        else if (part.type === "compaction") draft.session("compaction", null, at);
        else if (part.type === "reasoning") noteLoss(reading, "reasoning_not_carried");
      }
    });
    calls.finish();
    noteLoss(reading, "subagent_log_not_supplied", draft.nodes.filter((n) => n.type === "agent_config").length);
    return { format: "opencode_export", draft, sessionId: str(info.id), title: str(info.title), capture: { harness: "opencode", kind: "export_file", version: str(info.version) }, labels: { user: ["user"], assistant: ["assistant"] } };
  },
});
