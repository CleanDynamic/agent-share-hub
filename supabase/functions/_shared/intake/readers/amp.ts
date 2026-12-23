// =============================================================================
// buildgallery — the Amp thread reader (RT-10)
// =============================================================================
// A thread as Amp exports it. The thread's maker can export the whole of it as
// JSON; anyone can take the Markdown, which is the fallback here.
//
//   JSON      { id: "T-…", created, title, messages: [{ role, content, usage }] },
//             content being typed blocks: text, tool_use, tool_result, thinking
//   Markdown  front matter naming the thread, then "## User" and "## Assistant"
//             sections with each tool named in bold
//
// Amp publishes no schema for either. What is not in this shape is counted and
// said, and nothing is guessed from it.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, arr, CallLog, exitOf, firstLine, isRec, jsonOf, recs, sessionFileReader, str, textOf, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "amp";
type Format = "amp_thread_json" | "amp_thread_markdown";

const OWN = new Set([
  "Bash", "Read", "Grep", "Glob", "glob", "finder", "edit_file", "create_file", "delete_file", "undo_edit", "format_file", "apply_patch", "shell_command", "todo_write", "todo_read",
  "web_search", "read_web_page", "mermaid", "get_diagnostics", "look_at", "skill", "load_skill", "read_thread", "find_thread", "handoff", "painter", "chart", "read_mcp_resource",
  "Task", "oracle", "librarian", "walkthrough", "code_review", "view_media", "send_message_to_thread",
]);
/** Amp's own agents, called as tools. */
const AGENTS = new Set(["Task", "oracle", "librarian"]);
const KIT: ToolKit = { shell: ["Bash", "shell_command"], write: ["create_file"], edit: ["edit_file"], own: (name) => OWN.has(name) || name.startsWith("tb__") };

const threadIn = (text: string): Rec | null => {
  const root = jsonOf(text);
  const thread = isRec(root) && isRec(root.thread) ? root.thread : root;
  return isRec(thread) && /^T-/.test(str(thread.id) ?? "") && Array.isArray(thread.messages) ? thread : null;
};

const FRONT = /^---\n([\s\S]*?)\n---\n/;
const frontOf = (text: string): Record<string, string> | null => {
  const m = FRONT.exec(text.replace(/\r\n/g, "\n").trimStart());
  if (!m) return null;
  const front = Object.fromEntries(m[1].split("\n").map((l) => /^(\w+):\s*(.*)$/.exec(l)).filter((x): x is RegExpExecArray => x !== null).map((x) => [x[1], x[2].replace(/^["']|["']$/g, "")]));
  return /^T-/.test(front.threadId ?? front.id ?? "") ? front : null;
};

export const ampReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Amp thread",
  version: "1.0.0",
  provenance: (["amp_thread_json", "amp_thread_markdown"] as const).map((format) => ({ format, source: "Amp's manual says a thread exports as Markdown, and as JSON for its maker; the shape of neither is published", identifier: "ampcode.com/manual", read_on: "2026-12-22" })),

  detect(file: IntakeFile) {
    const thread = threadIn(file.text);
    if (thread) return { score: 0.95, seen: `an Amp thread with ${recs(thread.messages).length} messages` };
    return frontOf(file.text) ? { score: 0.9, seen: "front matter naming an Amp thread" } : null;
  },

  read(file, options, reading) {
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "Amp", reading);
    const calls = new CallLog(draft, KIT);
    const labels = { user: ["user"], assistant: ["assistant"] };
    noteLoss(reading, "shape_not_published");
    const thread = threadIn(file.text);
    if (!thread) {
      const front = frontOf(file.text);
      if (!front) return null;
      const body = file.text.replace(/\r\n/g, "\n").trimStart().replace(FRONT, "");
      const sections = body.split(/^## (User|Assistant)[ \t]*$/m);
      const created = timeOf(front.created);
      for (let i = 1; i < sections.length; i += 2) {
        const text = sections[i + 1] ?? "";
        const ref = { record_index: (i + 1) / 2 };
        const prose = text.replace(/\*\*Tool (?:Use|Result):\*\*[^\n]*\n+(?:```[\s\S]*?\n```|~~~[\s\S]*?\n~~~)?/g, "").replace(/\n---\s*$/, "").trim();
        if (sections[i] === "User") {
          if (prose) draft.prompt(prose, i === 1 ? created : null, ref);
          continue;
        }
        if (prose) draft.reply(prose);
        for (const m of text.matchAll(/\*\*Tool Use:\*\*\s*`([^`]+)`\s*\n+(?:```(?:json)?\n([\s\S]*?)\n```)?/g)) {
          const args = argsOf(m[2]);
          if (AGENTS.has(m[1])) {
            draft.tool(m[1]);
            draft.subagent({ agent_id: `${m[1]}-${i}`, title: str(args.description) ?? m[1], task: str(args.prompt) ?? str(args.task) ?? str(args.query), messages: 0, at: null, ref });
          } else calls.call({ name: m[1], args, at: null, ref });
        }
      }
      return { format: "amp_thread_markdown", draft, sessionId: front.threadId ?? front.id, title: front.title, capture: { harness: "amp", kind: "export_file", version: null }, labels };
    }

    const agents = new Map<string, { name: string; args: Rec; step: typeof draft.openStep; at: string | null; index: number }>();
    recs(thread.messages).forEach((message, i) => {
      const meta = isRec(message.meta) ? message.meta : {};
      const at = timeOf(message.created) ?? timeOf(meta.sentAt) ?? (i === 0 ? timeOf(thread.created) : null);
      const ref = { record_index: i + 1 };
      const blocks = arr(message.content);
      const said = textOf(typeof message.content === "string" ? message.content : blocks.filter((b) => isRec(b) && b.type === "text")).text;
      for (const block of recs(blocks)) {
        if (block.type !== "tool_result") continue;
        const id = str(block.toolUseID) ?? str(block.tool_use_id);
        const run = isRec(block.run) ? block.run : {};
        const result = isRec(run.result) ? run.result : {};
        const output = str(run.result) ?? str(result.output) ?? (textOf(block.content).text || null);
        const agent = id ? agents.get(id) : undefined;
        if (agent && id) {
          agents.delete(id);
          draft.within(agent.step, () => draft.subagent({ agent_id: id, title: str(agent.args.description) ?? agent.name, task: str(agent.args.prompt) ?? str(agent.args.task) ?? str(agent.args.query), returned: firstLine(output), messages: 0, at: agent.at, ref: { record_index: agent.index } }));
        } else calls.result(id, output, exitOf(result.exitCode));
      }
      if (message.role === "user") {
        if (said.trim()) draft.prompt(said, at, ref);
      } else if (message.role === "assistant") {
        const model = isRec(message.usage) ? str(message.usage.model) : str(message.model);
        if (model) draft.session("model", model, at);
        draft.reply(said);
        for (const block of recs(blocks)) {
          if (block.type === "tool_use") {
            const name = str(block.name) ?? "";
            const args = argsOf(block.input);
            const id = str(block.id);
            if (AGENTS.has(name) && id) {
              draft.tool(name);
              agents.set(id, { name, args, step: draft.openStep, at, index: i + 1 });
            } else calls.call({ name, args, id, at, ref });
          } else if (block.type === "thinking" || block.type === "redacted_thinking") noteLoss(reading, "thinking_not_carried");
          else if (block.type !== "text") noteLoss(reading, "unknown_part");
        }
      } else noteLoss(reading, "unknown_record_type");
    });
    for (const [id, agent] of agents) draft.within(agent.step, () => draft.subagent({ agent_id: id, title: str(agent.args.description) ?? agent.name, task: str(agent.args.prompt), messages: 0, at: agent.at, ref: { record_index: agent.index } }));
    calls.finish();
    noteLoss(reading, "subagent_log_not_supplied", draft.nodes.filter((n) => n.type === "agent_config").length);
    return { format: "amp_thread_json", draft, sessionId: str(thread.id), title: str(thread.title), capture: { harness: "amp", kind: "export_file", version: null }, labels };
  },
});
