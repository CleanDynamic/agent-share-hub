// =============================================================================
// buildgallery — the OpenCode 2 session reader
// =============================================================================
// OpenCode 2's export keeps the 1.x wrapper, { info: Session, messages: [...] },
// but its messages are flat: each has a `type`, a user's words are `text`, and
// an assistant's are typed parts in `content`. `opencode.ts` reads the 1.x
// shape, where every message is { info, parts }.
//
// Every assistant message names its model. A `subagent` call starts a session of
// its own, which is a separate export: the call says what was asked, and a later
// `synthetic` message, marked with the child's id, brings back what it returned.
//
// `execute` runs a program that calls tools itself. Those calls are listed in
// the call's metadata by name, and are the step's as much as a direct call is.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, CallLog, exitOf, firstLine, isRec, jsonOf, recs, sessionFileReader, str, textOf, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "opencode-2";
type Format = "opencode_2_export";

/** The tools OpenCode 2 ships. */
const OWN = new Set([
  "shell", "read", "write", "edit", "patch", "glob", "grep", "webfetch", "websearch", "subagent", "skill", "question", "todowrite", "execute", "cancel", "classify",
  "generate_image", "generate_video",
]);
const KIT: ToolKit = { shell: ["shell"], write: ["write"], edit: ["edit"], own: (name) => OWN.has(name) };

/** Messages that change a setting or mark the end of a run: nothing was said in them. */
const MARKERS = new Set(["agent-switched", "model-switched", "location-switched", "idle"]);
/** Text OpenCode adds to the conversation itself. */
const ADDED = new Set(["synthetic", "system", "skill"]);

const sessionIn = (text: string): Rec | null => {
  const root = jsonOf(text);
  if (!isRec(root) || !isRec(root.info) || typeof root.info.id !== "string" || !Array.isArray(root.messages)) return null;
  const messages = recs(root.messages);
  const flat = messages.every((m) => typeof m.type === "string" && !isRec(m.info) && (m.type !== "user" || typeof m.text === "string") && (m.type !== "assistant" || Array.isArray(m.content)));
  return messages.length > 0 && flat ? root : null;
};

const modelOf = (ref: unknown): string | null => (isRec(ref) ? str(ref.id) : null);

/** What a subagent returned, out of the tag OpenCode wraps it in. */
const returnedIn = (text: string | null): string | null => firstLine(text?.replace(/<\/?background-result[^>]*>/g, ""));

export const openCode2Reader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "OpenCode 2 session export",
  version: "1.0.0",
  provenance: [{ format: "opencode_2_export", source: "OpenCode 2's own schema for a session transfer, its messages and their content, and its built-in tools", identifier: "@opencode/schema 2.6.7, @opencode/core 2.6.7", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const root = sessionIn(file.text);
    return root ? { score: 0.95, seen: `an OpenCode 2 session with ${recs(root.messages).length} messages, each with its own type` } : null;
  },

  read(file, options, reading) {
    const root = sessionIn(file.text);
    if (!root) return null;
    const info = root.info as Rec;
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "OpenCode", reading);
    draft.cwd = isRec(info.location) ? str(info.location.directory) : null;
    const calls = new CallLog(draft, KIT);
    const nodes = new Map<string, string>();

    const subagent = (part: Rec, args: Rec, at: string | null, ref: { record_index: number }) => {
      const state = isRec(part.state) ? part.state : {};
      const child = (isRec(state.metadata) ? str(state.metadata.sessionID) : null) ?? str(args.sessionID);
      // The same subagent, spoken to again.
      if (child && nodes.has(child)) return;
      const id = child ?? str(part.id) ?? `subagent-${ref.record_index}`;
      nodes.set(id, draft.subagent({ agent_id: id, title: str(args.description) ?? str(args.agent), task: str(args.prompt), model: str(args.model)?.replace(/#.*$/, ""), returned: null, messages: 0, at, ref }));
    };

    recs(root.messages).forEach((message, i) => {
      const at = timeOf(isRec(message.time) ? message.time.created : null);
      const ref = { record_index: i + 1, ...(str(message.id) ? { record_id: str(message.id) as string } : {}) };
      const type = message.type as string;
      if (type === "user") {
        const files = recs(message.files);
        const said = str(message.text) ?? "";
        if (said.trim() === "" && files.length === 0) return;
        draft.prompt(said, at, ref);
        const step = draft.openStep;
        if (step && files.length > 0) step.payload.items = files.map((f, n) => ({ role: "sent", name: str(f.name) ?? `file-${n + 1}`, text: null, mime: str(f.mime), size: typeof f.bytes === "number" ? f.bytes : null, hash: null }));
        return;
      }
      if (ADDED.has(type)) {
        const meta = isRec(message.metadata) ? message.metadata : {};
        const node = meta.source === "subagent" ? draft.node(nodes.get(str(meta.childID) ?? "") ?? "") : null;
        const returned = node ? returnedIn(str(message.text)) : null;
        if (node && returned) node.payload.returned = returned.slice(0, 300);
        else noteLoss(reading, "injected_context_not_a_prompt");
        return;
      }
      if (type === "compaction") {
        if (message.status === "failed") return;
        draft.session("compaction", null, at);
        if (str(message.summary)) noteLoss(reading, "derived_text_not_carried");
        return;
      }
      if (type === "shell") {
        // A command the person ran themselves, not one they asked for.
        noteLoss(reading, "command_not_a_prompt");
        return;
      }
      if (type !== "assistant") {
        if (!MARKERS.has(type)) noteLoss(reading, "unknown_record_type");
        return;
      }
      const model = modelOf(message.model);
      if (model) draft.session("model", model, at);
      const content = recs(message.content);
      draft.reply(textOf(content.filter((p) => p.type === "text")).text);
      for (const part of content) {
        if (part.type === "tool") {
          const state = isRec(part.state) ? part.state : {};
          const args = argsOf(state.input);
          const name = str(part.name) ?? "";
          const id = str(part.id);
          const meta = isRec(state.metadata) ? state.metadata : {};
          if (name === "subagent") {
            draft.tool(name);
            subagent(part, args, at, ref);
            continue;
          }
          calls.call({ name, args, id, at, ref });
          for (const inner of name === "execute" ? recs(meta.toolCalls) : []) {
            const called = str(inner.tool);
            if (called) draft.tool(called, { outside: !OWN.has(called) });
          }
          const output = textOf(state.content).text || (isRec(state.error) ? str(state.error.message) : null);
          if (state.status === "completed" || state.status === "error") calls.result(id, output || null, exitOf(meta.exit));
        } else if (part.type === "reasoning") noteLoss(reading, "reasoning_not_carried");
        else if (part.type !== "text") noteLoss(reading, "unknown_part");
      }
    });
    calls.finish();
    noteLoss(reading, "subagent_log_not_supplied", nodes.size);
    // The export doesn't name the OpenCode version that wrote it.
    return { format: "opencode_2_export", draft, sessionId: str(info.id), title: str(info.title), capture: { harness: "opencode", kind: "export_file", version: null }, labels: { user: ["user"], assistant: ["assistant"] } };
  },
});
