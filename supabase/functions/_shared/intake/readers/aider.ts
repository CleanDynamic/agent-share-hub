// =============================================================================
// buildgallery — the Aider chat history reader (RT-10)
// =============================================================================
// `.aider.chat.history.md`, which Aider appends to as it runs. Each run opens
// with "# aider chat started at …". The person's lines start with "####",
// everything Aider said itself is quoted with ">", and the rest is the model's
// reply. The model is in the lines Aider prints as it starts ("Main model: …"),
// again after each /model.
//
// The file keeps every run in one folder, so it is read as one session and the
// note says how many runs it holds. A line starting with "/" is a command to
// Aider, unless it carries words for the model (/ask, /code, /architect).
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { sessionFileReader } from "./session-file.ts";

const SOURCE = "aider";
type Format = "aider_chat_history";

const STARTED = /^# aider chat started at (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\s*$/;
const SPEAKS = /^\/(ask|code|architect|context)\s+(?=\S)/;

export const aiderReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Aider chat history",
  version: "1.0.0",
  provenance: [{ format: "aider_chat_history", source: "Aider's own writer: append_chat_history, user_input, ai_output and tool_output in aider/io.py, and get_announcements in aider/coders/base_coder.py", identifier: "aider-chat 0.86.1", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const runs = file.text.split("\n").filter((line) => STARTED.test(line)).length;
    return runs > 0 ? { score: 0.95, seen: `${runs} ${runs === 1 ? "run" : "runs"} started by Aider` } : null;
  },

  read(file, options, reading) {
    const lines = file.text.replace(/\r\n/g, "\n").split("\n");
    if (!lines.some((line) => STARTED.test(line))) return null;
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "Aider", reading);
    let model: string | null = null;
    let version: string | null = null;
    let at: string | null = null;
    let runs = 0;
    let edited = 0;
    let asked: string[] = [];
    let askedFrom = 0;
    let answer: string[] = [];

    const endAsked = () => {
      if (asked.length === 0) return;
      const text = asked.join("\n").trim();
      asked = [];
      if (text === "") return;
      if (text.startsWith("/") && !SPEAKS.test(text)) {
        noteLoss(reading, "command_not_a_prompt");
        return;
      }
      // Aider writes a time for the run, not for each message: only the first prompt has one.
      draft.prompt(text.replace(SPEAKS, ""), at, { record_index: askedFrom });
      at = null;
    };
    const endAnswer = () => {
      const text = answer.join("\n").trim();
      answer = [];
      if (text === "" || draft.stepCount === 0) return;
      if (model) draft.session("model", model, null);
      draft.reply(text);
    };

    lines.forEach((line, i) => {
      const started = STARTED.exec(line);
      if (started) {
        endAsked();
        endAnswer();
        runs += 1;
        at = `${started[1]}T${started[2]}`;
        return;
      }
      if (line.startsWith("#### ") || line.trimEnd() === "####") {
        endAnswer();
        if (asked.length === 0) askedFrom = i + 1;
        asked.push(line.slice(5).trimEnd());
        return;
      }
      endAsked();
      if (line.startsWith("> ")) {
        const said = line.slice(2).trim();
        const ran = /^(?:Main model|Model): (\S+)/.exec(said);
        const from = /^Aider v(\S+)/.exec(said);
        if (ran) model = ran[1];
        if (from) version = from[1];
        if (/^Applied edit to /.test(said)) edited += 1;
        return;
      }
      answer.push(line);
    });
    endAsked();
    endAnswer();
    noteLoss(reading, "edited_file_named_only", edited);
    if (runs > 1) reading.grouping_doubts.push(`The file holds ${runs} runs of Aider, read as one session.`);
    return { format: "aider_chat_history", draft, sessionId: null, capture: { harness: "aider", kind: "session_log", version }, labels: { user: ["####"], assistant: [] } };
  },
});
