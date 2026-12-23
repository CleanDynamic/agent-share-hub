// =============================================================================
// buildgallery — the Claude Code /export reader (RT-10)
// =============================================================================
// What `/export` writes: the conversation as the terminal drew it. A prompt
// starts with ">" or "❯", an answer or a tool call with "⏺", and a result with
// "⎿". The heading names the version and the model.
//
// The layout is the screen's, not a format, so this keeps what it can and says
// so. The session log (~/.claude/projects) holds more: the whole of each result,
// each subagent's own conversation, and every change of model.
// =============================================================================

import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { firstLine, mcpName, sessionFileReader } from "./session-file.ts";

const SOURCE = "claude-code-export";
type Format = "claude_code_export_text";

const PROMPT = /^\s?[>❯] (.*)$/;
const ANSWER = /^\s?[⏺●] (.*)$/;
const RESULT = /^\s+⎿\s?(.*)$/;
const MODEL = /\b((?:Opus|Sonnet|Haiku|Fable) \d+(?:\.\d+)?)\b/;
/** "Bash(npm test)", and "higgsfield - generate_video (MCP)(prompt: …)". */
const MCP_CALL = /^(\S(?:.*?\S)?) - (\S+) \(MCP\)\s*\(/;
const CALL = /^([A-Z][A-Za-z]+|mcp__\S+?)\((.*)$/;

const shape = (text: string): { prompts: number; answers: number } => {
  const lines = text.split("\n", 6000);
  return { prompts: lines.filter((l) => PROMPT.test(l)).length, answers: lines.filter((l) => ANSWER.test(l)).length };
};

export const claudeCodeExportReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "Claude Code export",
  version: "1.0.0",
  provenance: [{ format: "claude_code_export_text", source: "Claude Code's /export: the conversation as plain text, as the terminal draws it. The layout isn't documented", identifier: "code.claude.com/docs, commands", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const { prompts, answers } = shape(file.text);
    return prompts > 0 && answers > 0 ? { score: 0.85, seen: `${prompts} prompts and ${answers} answers as Claude Code draws them` } : null;
  },

  read(file, options, reading) {
    const lines = file.text.replace(/\r\n/g, "\n").split("\n");
    const { prompts, answers } = shape(file.text);
    if (prompts === 0 || answers === 0) return null;
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, "Claude Code", reading);
    const top = lines.slice(0, Math.max(0, lines.findIndex((l) => PROMPT.test(l)))).join("\n");
    const version = /Claude Code v?(\d+(?:\.\d+)+)/.exec(top)?.[1] ?? null;
    let model = MODEL.exec(top)?.[1] ?? null;

    // Blocks: a line that opens one, and the indented lines under it.
    const blocks: { kind: "prompt" | "answer" | "result"; text: string[]; line: number }[] = [];
    lines.forEach((line, i) => {
      const opened = ([["prompt", PROMPT], ["answer", ANSWER], ["result", RESULT]] as const).map(([kind, at]) => ({ kind, m: at.exec(line) })).find((x) => x.m);
      if (opened?.m) blocks.push({ kind: opened.kind, text: [opened.m[1].trimEnd()], line: i + 1 });
      else if (blocks.length > 0) blocks[blocks.length - 1].text.push(line.replace(/^ {2,5}/, "").trimEnd());
    });

    blocks.forEach((block, i) => {
      const text = block.text.join("\n").trim();
      const next = blocks[i + 1];
      const result = next?.kind === "result" ? next.text.join("\n").trim() : null;
      const ref = { record_index: block.line };
      if (block.kind === "prompt") {
        if (text === "") return;
        if (/^\/[a-z][\w:-]*(\s|$)/i.test(text) && result !== null) {
          model = /^\/model/.test(text) ? (MODEL.exec(result)?.[1] ?? model) : model;
          noteLoss(reading, "command_not_a_prompt");
          return;
        }
        draft.prompt(text, null, ref);
        return;
      }
      if (block.kind !== "answer") return;
      if (model) draft.session("model", model, null);
      const mcp = MCP_CALL.exec(text);
      const call = mcp ? null : CALL.exec(text);
      if (mcp) {
        draft.tool(mcp[2], { server: mcp[1] });
      } else if (call && result !== null) {
        const [, name, rest] = call;
        const inside = rest.replace(/\)\s*$/, "");
        const server = mcpName(name);
        draft.tool(server?.name ?? name, { server: server?.server });
        if (name === "Bash") {
          const local = draft.command({ command: inside, shell: "bash", tool: name, end: { kind: "not_recorded" }, at: null, ref });
          draft.completeCommand(local, { output: result, ...(/^Error: Exit code (\d+)/.test(result) ? { end: { kind: "exit" as const, code: Number(/\d+/.exec(result)?.[0]) } } : {}) });
        } else if (name === "Task" || name === "Agent") {
          draft.subagent({ agent_id: `line-${block.line}`, title: inside, returned: /^Done \(/.test(result) ? null : firstLine(result), messages: 0, at: null, ref });
          noteLoss(reading, "subagent_log_not_supplied");
        }
      } else if (text) draft.reply(text);
    });
    noteLoss(reading, "outcome_not_recorded", draft.nodes.some((n) => n.type === "command") ? 1 : 0);
    return { format: "claude_code_export_text", draft, sessionId: null, capture: { harness: "claude-code", kind: "export_file", version }, labels: { user: [">"], assistant: ["⏺"] } };
  },
});
