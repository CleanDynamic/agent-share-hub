// =============================================================================
// buildgallery — the Kiro session reader (RT-10)
// =============================================================================
// The ZIP Kiro IDE 1.0 exports, already unpacked into a bundle by the site: a
// folder named for the session holding session.json, messages.jsonl and, when
// it handed work to a subagent, one log per run in sub-executions/.
//
// Kiro's docs name the files and what each is for ("agent name, model,
// timestamps"), and not their keys. So a message is read by what it holds: a
// role, some text, and tool calls by name. What has neither a role nor text is
// counted and said.
// =============================================================================

import type { BundleEntry, SourceBundle } from "../bundle.ts";
import { entryText } from "../bundle.ts";
import type { IntakeFile } from "../reader.ts";
import { bundleOf, noteLoss } from "../reader.ts";
import { jsonLines } from "./claude-code.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, CallLog, firstLine, isRec, jsonOf, recs, sessionFileReader, str, textOf, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "kiro";
type Format = "kiro_session_zip";

const camel = (name: string) => name.replace(/[_-]([a-z])/g, (_, c: string) => c.toUpperCase());
const OWN = new Set([
  "executeBash", "executePwsh", "shell", "runCommand", "controlPwshProcess", "controlBashProcess", "listProcesses", "getProcessOutput", "readFile", "readMultipleFiles", "readCode", "read",
  "fsRead", "fsWrite", "fsAppend", "write", "strReplace", "editCode", "deleteFile", "listDirectory", "fileSearch", "grepSearch", "glob", "grep", "code", "getDiagnostics", "semanticRename",
  "smartRelocate", "userInput", "taskStatus", "invokeSubAgent", "subagent", "useSubagent", "prework", "kiroPowers", "createHook", "updatePBTStatus", "webFetch", "remoteWebSearch", "webSearch",
  "knowledge", "thinking", "todoList", "introspect", "discloseContext", "delegate",
]);
const KIT: ToolKit = {
  shell: ["executeBash", "executePwsh", "execute_bash", "execute_pwsh", "shell", "runCommand"],
  write: ["fsWrite", "fs_write", "write"],
  edit: ["strReplace", "str_replace"],
  own: (name) => OWN.has(camel(name)),
  // Kiro names an MCP tool @server/tool, or mcp_server_tool with the server unsaid.
  server: (name) => {
    const m = /^@([^/]+)\/(.+)$/.exec(name);
    return m ? { server: m[1], name: m[2] } : null;
  },
};

const under = (bundle: SourceBundle, file: string): BundleEntry | null => bundle.entries.find((e) => e.name === file || e.name.endsWith(`/${file}`)) ?? null;
const runsOf = (bundle: SourceBundle): BundleEntry[] => bundle.entries.filter((e) => /(^|\/)sub-executions\/[^/]+\.jsonl$/.test(e.name));

interface Message {
  role: "user" | "assistant" | null;
  text: string;
  calls: { id: string | null; name: string; args: Rec; server: string | null }[];
  results: { id: string | null; text: string | null }[];
  model: string | null;
  at: string | null;
}

const ROLES: Record<string, Message["role"]> = { user: "user", human: "user", prompt: "user", assistant: "assistant", agent: "assistant", bot: "assistant", model: "assistant" };

/** One record as a message, by what it holds. */
function messageOf(rec: Rec): Message {
  const inner = isRec(rec.message) ? rec.message : rec;
  const named = [inner.role, rec.role, inner.sender, inner.author, rec.type, inner.type].map((v) => str(v)?.toLowerCase()).find((v): v is string => v !== undefined && v in ROLES);
  const content = inner.content ?? inner.text ?? inner.prompt ?? rec.text;
  const blocks = recs(content);
  const calls = [...blocks.filter((b) => /tool_?(use|call)/i.test(str(b.type) ?? "")), ...recs(inner.toolCalls), ...recs(inner.tool_calls), ...recs(inner.toolUses)];
  const results = [...blocks.filter((b) => /tool_?(use_?)?(result|response)/i.test(str(b.type) ?? "")), ...recs(inner.toolResults), ...recs(inner.tool_results)];
  return {
    role: named ? ROLES[named] : null,
    text: textOf(Array.isArray(content) ? content.filter((b) => !isRec(b) || b.type === undefined || b.type === "text") : content).text,
    calls: calls.map((c) => ({ id: str(c.id) ?? str(c.toolCallId) ?? str(c.toolUseId), name: str(c.name) ?? str(c.toolName) ?? "", args: argsOf(c.input ?? c.args ?? c.arguments), server: str(c.serverName) ?? str(c.mcpServer) })).filter((c) => c.name !== ""),
    results: results.map((r) => ({ id: str(r.id) ?? str(r.toolCallId) ?? str(r.toolUseId) ?? str(r.tool_use_id), text: textOf(r.content ?? r.output ?? r.result).text || null })),
    model: str(inner.model) ?? str(inner.modelId) ?? str(rec.model) ?? str(rec.modelId),
    at: timeOf(rec.timestamp ?? rec.createdAt ?? inner.timestamp ?? inner.createdAt ?? rec.time),
  };
}

export const kiroReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Kiro session export",
  version: "1.0.0",
  provenance: [{ format: "kiro_session_zip", source: "Kiro's docs: the exported ZIP holds session.json (agent name, model, timestamps), messages.jsonl and sub-executions/*.jsonl; the keys are not published", identifier: "kiro.dev/docs", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const bundle = bundleOf(file);
    return under(bundle, "session.json") && under(bundle, "messages.jsonl") ? { score: 0.95, seen: "session.json with messages.jsonl beside it" } : null;
  },

  read(file, options, reading) {
    const bundle = bundleOf(file);
    const log = under(bundle, "messages.jsonl");
    const about = under(bundle, "session.json");
    if (!log || !about) return null;
    const found = jsonOf(entryText(about));
    const session = isRec(found) ? found : {};
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "Kiro", reading);
    draft.cwd = str(session.workspacePath) ?? str(session.cwd);
    const calls = new CallLog(draft, KIT);
    noteLoss(reading, "shape_not_published");
    const model = str(session.model) ?? str(session.modelId) ?? (isRec(session.model) ? str(session.model.id) ?? str(session.model.name) : null);
    const { lines, unreadable } = jsonLines(entryText(log));
    noteLoss(reading, "unreadable_line", unreadable);

    const runs = runsOf(bundle).map((entry) => ({ entry, id: (entry.name.split("/").pop() as string).replace(/\.jsonl$/, ""), lines: jsonLines(entryText(entry)).lines.map(({ rec }) => ({ rec, message: messageOf(rec) })) }));
    const placed = new Set<string>();
    const place = (run: (typeof runs)[number]) => {
      placed.add(run.id);
      const said = run.lines.map((l) => l.message).filter((m) => m.role !== null);
      const last = [...said].reverse().find((m) => m.role === "assistant" && m.text.trim());
      const head = run.lines[0]?.rec ?? {};
      draft.subagent({
        agent_id: run.id,
        title: str(head.agentName) ?? str(head.agent) ?? str(head.name),
        task: said.find((m) => m.role === "user")?.text ?? null,
        model: said.find((m) => m.model)?.model ?? str(head.model),
        returned: firstLine(last?.text),
        messages: said.filter((m) => m.text.trim() !== "").length,
        at: said.find((m) => m.at)?.at ?? null,
        ref: { entry: run.entry.name },
      });
      for (const m of said) for (const call of m.calls) calls.call({ ...call, at: m.at, ref: { entry: run.entry.name }, subagent: run.id });
    };

    for (const { rec, index } of lines) {
      const message = messageOf(rec);
      const ref = { entry: log.name, record_index: index, ...(str(rec.id) ? { record_id: str(rec.id) as string } : {}) };
      for (const result of message.results) calls.result(result.id, result.text);
      if (message.role === "user") {
        if (message.text.trim()) draft.prompt(message.text, message.at, ref);
      } else if (message.role === "assistant") {
        const ran = message.model ?? model;
        if (ran) draft.session("model", ran, message.at);
        draft.reply(message.text);
        for (const call of message.calls) calls.call({ ...call, at: message.at, ref });
      } else if (message.results.length === 0) noteLoss(reading, "unknown_record_type");
      // A run belongs to the step whose record names it.
      const words = runs.length > 0 ? JSON.stringify(rec) : "";
      for (const run of runs) if (!placed.has(run.id) && words.includes(run.id)) place(run);
    }
    const loose = runs.filter((run) => !placed.has(run.id));
    for (const run of loose) draft.within(null, () => place(run));
    if (loose.length > 0) reading.grouping_doubts.push(`${loose.length} ${loose.length === 1 ? "subagent run" : "subagent runs"} no message names: Producing step not recorded.`);
    calls.finish();
    return { format: "kiro_session_zip", draft, sessionId: str(session.id) ?? str(session.sessionId), title: str(session.title) ?? str(session.name), capture: { harness: "kiro", kind: "export_file", version: str(session.kiroVersion) ?? str(session.version) }, labels: { user: ["user"], assistant: ["assistant"] } };
  },
});
