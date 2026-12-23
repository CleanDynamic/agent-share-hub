// =============================================================================
// buildgallery — the Gemini CLI shared-chat reader (RT-10)
// =============================================================================
// What `/chat share <file>` writes, as JSON or Markdown. Both carry the
// messages and the tool calls and neither carries a model, a time or a version.
//
//   JSON      a bare array of { role: "user" | "model", parts }, where a part is
//             { text }, { functionCall: { name, args } } or { functionResponse }
//   Markdown  the same items under "## USER 🧑‍💻" and "## MODEL ✨", split by a
//             rule, with a call and its response as fenced JSON
//
// A user item holding only a function response is the harness answering itself,
// and the first user item is the context Gemini CLI adds: neither is a prompt.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, arr, CallLog, isRec, jsonOf, recs, sessionFileReader, str } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "gemini-cli-share";
type Format = "gemini_cli_share_json" | "gemini_cli_share_markdown";

const OWN = new Set([
  "run_shell_command", "read_file", "read_many_files", "write_file", "replace", "glob", "grep_search", "search_file_content", "list_directory", "ls",
  "google_web_search", "web_fetch", "save_memory", "write_todos", "activate_skill", "ask_user", "enter_plan_mode", "exit_plan_mode", "get_internal_docs",
  "update_topic", "complete_task", "delegate_to_agent", "codebase_investigator", "cli_help", "generalist", "browser_agent",
]);
/** The agents Gemini CLI ships, called as tools. */
const AGENTS = new Set(["codebase_investigator", "cli_help", "generalist", "browser_agent", "delegate_to_agent"]);

const KIT: ToolKit = {
  shell: ["run_shell_command"],
  write: ["write_file"],
  edit: ["replace"],
  own: (name) => OWN.has(name) || name.startsWith("tracker_"),
  // The older name for an MCP tool that two servers share: server__tool.
  server: (name) => {
    const m = /^(?!mcp_)([A-Za-z0-9.-]+)__(.+)$/.exec(name);
    return m ? { server: m[1], name: m[2] } : null;
  },
};

const ADDED = /^\s*(<session_context>|This is the Gemini CLI\. We are setting up the context)/;

const isItem = (v: unknown): v is Rec => isRec(v) && (v.role === "user" || v.role === "model") && Array.isArray(v.parts);

const HEAD = /^## (USER 🧑‍💻|MODEL ✨)\s*$/u;

/** The Markdown's items as the JSON would hold them. */
function itemsOfMarkdown(text: string): Rec[] {
  const items: Rec[] = [];
  let parts: Rec[] | null = null;
  let said: string[] = [];
  let fence: { what: "call" | "response"; lines: string[] } | null = null;
  let next: "call" | "response" | null = null;
  const flush = () => {
    const joined = said.join("\n").replace(/\n+---\s*$/, "").trim();
    if (parts && joined) parts.push({ text: joined });
    said = [];
  };
  for (const line of text.split("\n")) {
    if (fence) {
      if (line.trim() === "```") {
        const read = jsonOf(fence.lines.join("\n"));
        parts?.push(fence.what === "call" ? { functionCall: isRec(read) ? (isRec(read.functionCall) ? read.functionCall : read) : {} } : { functionResponse: isRec(read) ? (isRec(read.functionResponse) ? read.functionResponse : read) : {} });
        fence = null;
      } else fence.lines.push(line);
      continue;
    }
    const head = HEAD.exec(line);
    if (head) {
      flush();
      parts = [];
      items.push({ role: head[1].startsWith("USER") ? "user" : "model", parts });
      continue;
    }
    if (/^\*\*Tool Command\*\*:/.test(line)) {
      flush();
      next = "call";
    } else if (/^\*\*Tool Response\*\*:/.test(line)) {
      flush();
      next = "response";
    } else if (next && /^```/.test(line)) {
      fence = { what: next, lines: [] };
      next = null;
    } else if (parts) said.push(line);
  }
  flush();
  return items;
}

function itemsOf(file: IntakeFile): { format: Format; items: Rec[] } | null {
  const root = jsonOf(file.text);
  if (Array.isArray(root)) return root.length > 0 && root.every(isItem) ? { format: "gemini_cli_share_json", items: root } : null;
  const heads = file.text.split("\n", 4000).filter((line) => HEAD.test(line)).length;
  return heads > 0 ? { format: "gemini_cli_share_markdown", items: itemsOfMarkdown(file.text) } : null;
}

const responseText = (response: unknown): string | null => {
  const r = isRec(response) && isRec(response.response) ? response.response : {};
  return str(r.output) ?? str(r.error) ?? str(r.result);
};

export const geminiCliShareReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Gemini CLI shared chat",
  version: "1.0.0",
  provenance: (["gemini_cli_share_json", "gemini_cli_share_markdown"] as const).map((format) => ({
    format,
    source: "Gemini CLI's /chat share: exportHistoryToFile and serializeHistoryToMarkdown in packages/cli/src/ui/utils/historyExportUtils.ts",
    identifier: "@google/gemini-cli 0.74.1",
    read_on: "2026-12-22",
  })),

  detect(file) {
    const found = itemsOf(file);
    return found ? { score: 0.9, seen: `${found.items.length} user and model messages with parts` } : null;
  },

  read(file, options, reading) {
    const found = itemsOf(file);
    if (!found) return null;
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "Gemini CLI", reading);
    const calls = new CallLog(draft, KIT);
    let answered = false;
    found.items.forEach((item, at) => {
      const ref = { record_index: at + 1 };
      const parts = recs(item.parts);
      const text = parts.map((p) => (p.thought === true ? null : str(p.text))).filter((t): t is string => t !== null).join("\n\n");
      if (item.role === "user") {
        for (const part of parts) if (isRec(part.functionResponse)) calls.result(str(part.functionResponse.id) ?? str(part.functionResponse.name), responseText(part.functionResponse));
        if (text.trim() === "") return;
        if (ADDED.test(text)) {
          noteLoss(reading, "injected_context_not_a_prompt");
          answered = true;
          return;
        }
        answered = false;
        draft.prompt(text, null, ref);
        return;
      }
      // Gemini CLI answers the context it added with one line of its own.
      if (answered && draft.stepCount === 0) return;
      if (text.trim()) draft.reply(text);
      for (const part of parts) {
        if (!isRec(part.functionCall)) continue;
        const name = str(part.functionCall.name) ?? "";
        const args = argsOf(part.functionCall.args);
        const id = str(part.functionCall.id) ?? name;
        if (AGENTS.has(name)) {
          draft.tool(name);
          draft.subagent({ agent_id: `${name}-${at + 1}`, title: str(args.agent_name) ?? name, task: str(args.objective) ?? str(args.request) ?? str(args.question) ?? str(args.task), messages: 0, at: null, ref });
        } else calls.call({ name, args, id, at: null, ref });
      }
    });
    calls.finish();
    noteLoss(reading, "unknown_part", found.items.reduce((n, item) => n + arr(item.parts).filter((p) => isRec(p) && !("text" in p) && !("functionCall" in p) && !("functionResponse" in p)).length, 0));
    return { format: found.format, draft, sessionId: null, capture: { harness: "gemini-cli", kind: "export_file", version: null }, labels: { user: ["user"], assistant: ["model"] } };
  },
});
