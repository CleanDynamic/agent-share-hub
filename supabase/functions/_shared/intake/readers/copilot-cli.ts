// =============================================================================
// buildgallery — the GitHub Copilot CLI events reader (RT-10)
// =============================================================================
// The events file Copilot CLI keeps for each session: JSON Lines, each record
// { id, parentId, timestamp, type, data }. An event of a subagent carries its
// `agentId`. An MCP call names its server (`mcpServerName`), so nothing about a
// route is worked out from a tool's name here.
//
// Not the person's words, and never a step: a message autopilot sent itself,
// and one whose `source` names a skill or an agent.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { jsonLines } from "./claude-code.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, CallLog, exitOf, firstLine, isRec, recs, sessionFileReader, str, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "copilot-cli";
type Format = "copilot_cli_events";

const KIT: ToolKit = { shell: ["bash", "powershell", "local_shell"], write: ["create"], edit: ["edit", "str_replace_editor"], own: () => true };

const isEvent = (rec: Rec): boolean => typeof rec.id === "string" && typeof rec.timestamp === "string" && isRec(rec.data) && /^(session|user|assistant|tool|subagent)\./.test(str(rec.type) ?? "");
const eventsIn = (text: string): { events: Rec[]; unreadable: number } => {
  if (!text.trimStart().startsWith("{")) return { events: [], unreadable: 0 };
  const { lines, unreadable } = jsonLines(text);
  return { events: lines.map((l) => l.rec).filter(isEvent), unreadable };
};

export const copilotCliReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Copilot CLI session log",
  version: "1.0.0",
  provenance: [{ format: "copilot_cli_events", source: "Copilot CLI's own event types, generated from its schema (session-events.d.ts)", identifier: "@github/copilot-sdk 1.0.34", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const { events } = eventsIn(file.text.slice(0, 2_000_000));
    return events.length > 0 ? { score: events.some((e) => e.type === "session.start") ? 0.95 : 0.8, seen: `${events.length} Copilot CLI events` } : null;
  },

  read(file, options, reading) {
    const found = eventsIn(file.text);
    if (found.events.length === 0) return null;
    noteLoss(reading, "unreadable_line", found.unreadable);
    // A rewind takes out the events it lists, or the one it names and everything after it; a replay checkpoint repeats what is already there.
    const events: Rec[] = [];
    for (const event of found.events) {
      if (event.checkpoint === true) continue;
      if (event.type !== "session.snapshot_rewind") {
        events.push(event);
        continue;
      }
      const { eventIds, upToEventId } = event.data as Rec;
      const at = events.findIndex((e) => e.id === upToEventId);
      if (Array.isArray(eventIds)) {
        const gone = new Set(eventIds);
        events.splice(0, events.length, ...events.filter((e) => !gone.has(e.id)));
      } else if (at >= 0) events.splice(at);
    }
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "GitHub Copilot CLI", reading);
    const calls = new CallLog(draft, KIT);
    const start = events.find((e) => e.type === "session.start");
    const first = start ? (start.data as Rec) : {};
    if (isRec(first.context)) draft.cwd = str(first.context.cwd);
    let model = str(first.selectedModel);
    let title: string | null = null;
    const messagesOf = (agentId: string | null) => (agentId ? events.filter((e) => e.agentId === agentId && e.type === "assistant.message" && str((e.data as Rec).content)).length : 0);
    const started = new Map<string, { step: typeof draft.openStep; data: Rec; at: string | null; agentId: string | null; index: number; args: Rec }>();
    const asked = new Map<string, Rec>();
    const named = new Set<string>();

    const close = (id: string, done: Rec | null, returned: string | null) => {
      const held = started.get(id);
      if (!held) return;
      started.delete(id);
      const messages = messagesOf(held.agentId);
      draft.within(held.step, () => draft.subagent({
        agent_id: held.agentId ?? id,
        title: str(held.args.description) ?? str(held.data.agentDisplayName) ?? str(held.data.agentName),
        task: str(held.args.prompt),
        model: str(done?.model) ?? str(held.data.model),
        returned: firstLine(returned),
        messages: messages > 0 ? messages + 1 : 0,
        at: held.at,
        ref: { record_index: held.index },
      }));
    };
    const ends = new Map<string, Rec>();

    events.forEach((event, i) => {
      const data = event.data as Rec;
      const at = timeOf(event.timestamp);
      const agentId = str(event.agentId);
      const ref = { record_index: i + 1, record_id: event.id as string };
      switch (event.type) {
        case "user.message": {
          const source = str(data.source);
          if (agentId || data.isAutopilotContinuation === true || (source && /^(skill|agent|system)/.test(source))) {
            if (!agentId) noteLoss(reading, "injected_context_not_a_prompt");
            return;
          }
          const text = str(data.content);
          if (text) draft.prompt(text, at, ref);
          const files = recs(data.attachments);
          const step = draft.openStep;
          if (text && step && files.length > 0) step.payload.items = files.map((f, n) => ({ role: "sent", name: str(f.displayName) ?? `attachment-${n + 1}`, text: null, mime: str(f.mimeType), size: null, hash: null }));
          return;
        }
        case "assistant.message": {
          for (const request of recs(data.toolRequests)) if (str(request.toolCallId)) asked.set(str(request.toolCallId) as string, argsOf(request.arguments));
          if (agentId) return;
          const ran = str(data.model) ?? model;
          if (ran) draft.session("model", ran, at);
          draft.reply(str(data.content) ?? "");
          return;
        }
        case "session.model_change":
          model = str(data.newModel) ?? model;
          return;
        case "session.title_changed":
          title = str(data.title) ?? title;
          return;
        case "session.compaction_complete":
          draft.session("compaction", null, at);
          return;
        case "tool.execution_start": {
          const id = str(data.toolCallId);
          const name = str(data.mcpToolName) ?? str(data.toolName) ?? "";
          if (id) named.add(id);
          calls.call({ name, args: argsOf(data.arguments), id, at, ref, server: str(data.mcpServerName), subagent: agentId });
          return;
        }
        case "tool.execution_complete": {
          const id = str(data.toolCallId);
          const result = isRec(data.result) ? data.result : {};
          const output = str(result.content) ?? str(result.detailedContent);
          if (id && started.has(id)) close(id, ends.get(id) ?? null, output);
          else calls.result(id, output, exitOf(isRec(data.toolTelemetry) ? data.toolTelemetry.exitCode : undefined));
          return;
        }
        case "subagent.started": {
          const id = str(data.toolCallId) ?? (event.id as string);
          started.set(id, { step: draft.openStep, data, at, agentId, index: i + 1, args: asked.get(id) ?? {} });
          if (!named.has(id)) draft.tool("task");
          return;
        }
        case "subagent.completed":
        case "subagent.failed": {
          const id = str(data.toolCallId);
          if (id) ends.set(id, data);
        }
      }
    });
    for (const id of [...started.keys()]) close(id, ends.get(id) ?? null, null);
    calls.finish();
    return { format: "copilot_cli_events", draft, sessionId: str(first.sessionId), title, capture: { harness: "copilot-cli", kind: "session_log", version: str(first.copilotVersion) }, labels: { user: ["user"], assistant: ["assistant"] } };
  },
});
