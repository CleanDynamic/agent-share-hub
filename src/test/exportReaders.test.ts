// RT-10 Part 2: a reader for what each harness exports.
//
// One made-up fixture per format, all the same small job: a stock list page for a bakery, then an issue on GitHub. Each is
// read as the site reads it (secrets out first, then routed by what it holds), and checked for its steps, the tools each step
// called, its models and its subagents. Where each shape was read from is in the reader's own provenance.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { bundleDocument, entryOf } from "../../supabase/functions/_shared/intake/bundle.ts";
import { prepareSend } from "../../supabase/functions/_shared/intake/bundle-redact.ts";
import type { ParseResult } from "../../supabase/functions/_shared/intake/envelope.ts";
import { lossSentence } from "../../supabase/functions/_shared/intake/losses.ts";
import { readIntakeFile } from "../../supabase/functions/_shared/intake/read-file.ts";
import type { ReaderResult } from "../../supabase/functions/_shared/intake/reader.ts";
import { INTAKE_READERS, intakeRegistry } from "../../supabase/functions/_shared/intake/readers/index.ts";
import { serviceOf } from "../../supabase/functions/_shared/intake/readers/n8n-execution.ts";

const FIXTURES = join(__dirname, "../../supabase/functions/_shared/intake/readers/fixtures");
const text = (name: string) => readFileSync(join(FIXTURES, name), "utf8");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)).map((inner) => `${name}/${inner}`) : [name]));

/** A fixture as the site sends it: a file's text, or a folder's files as one bundle. */
const sent = (name: string, selected?: string): string =>
  selected
    ? bundleDocument({ entries: walk(join(FIXTURES, "rt-10", name)).sort().map((file) => entryOf(`kiro-bakery/${file}`, text(`rt-10/${name}/${file}`))), selected: [`kiro-bakery/${selected}`], acquisition: { method: "upload", exported_at: null, producer_version: null } })
    : text(`rt-10/${name}`);

const read = (raw: string): ReaderResult & { envelope: ParseResult } => {
  const prepared = prepareSend(raw);
  if (prepared.kind !== "ready") throw new Error("refused");
  const routed = intakeRegistry().route(prepared.file);
  if (!routed) throw new Error("no reader");
  return routed.reader.parse(prepared.file, { session_id: "import-rt10" }) as ReaderResult & { envelope: ParseResult };
};

const P1 = "Make a stock list page for the bakery: name, count and a low mark.";
const P2 = "Now open an issue for the low stock email.";
const steps = (result: ReturnType<typeof read>) => result.envelope.events.map((event) => event.payload.text);
const tools = (result: ReturnType<typeof read>) =>
  result.envelope.events.map((event) => (event.payload.tools ?? []).map((tool) => `${tool.server ? `${tool.server}/` : ""}${tool.name}${tool.outside ? "?" : ""}`));
const models = (result: ReturnType<typeof read>) => (result.envelope.session_events ?? []).filter((event) => event.kind === "model").map((event) => event.value);
const subagents = (result: ReturnType<typeof read>) =>
  result.envelope.nodes
    .filter((node) => node.type === "agent_config")
    .map((node) => ({ title: node.title, model: node.payload.model ?? null, returned: node.payload.returned ?? null, messages: node.payload.messages ?? null, step: result.envelope.events.findIndex((event) => event.source_ref.index === node.source_ref.index) + 1 }));
const losses = (result: ReturnType<typeof read>) => result.envelope.warnings.map((warning) => warning.code);

interface Expected {
  name: string;
  from: () => string;
  reader: string;
  capture: { harness: string; kind: string; format: string; version: string | null };
  steps?: string[];
  tools: string[][];
  models: string[];
  subagents: { title: string | null; model: string | null; returned: string | null; messages: number | null; step: number }[];
  title?: string | null;
  losses: string[];
}

const CHECK = { title: "Check the low marks", returned: "Two items have no low mark.", step: 1 };

const CASES: Expected[] = [
  {
    name: "Gemini CLI's shared chat, JSON", from: () => sent("gemini-cli-share-0.74.1.json"), reader: "gemini-cli-share",
    capture: { harness: "gemini-cli", kind: "export_file", format: "gemini_cli_share_json", version: null },
    tools: [["write_file"], ["mcp_github_create_issue?", "run_shell_command"]], models: [], subagents: [],
    losses: ["injected_context_not_a_prompt", "model_not_recorded"],
  },
  {
    name: "Gemini CLI's shared chat, Markdown", from: () => sent("gemini-cli-share-0.74.1.md"), reader: "gemini-cli-share",
    capture: { harness: "gemini-cli", kind: "export_file", format: "gemini_cli_share_markdown", version: null },
    tools: [["write_file"], ["mcp_github_create_issue?", "run_shell_command"]], models: [], subagents: [],
    losses: ["injected_context_not_a_prompt", "model_not_recorded"],
  },
  {
    name: "OpenCode's session export", from: () => sent("opencode-1.19.6.json"), reader: "opencode",
    capture: { harness: "opencode", kind: "export_file", format: "opencode_export", version: "1.19.6" },
    tools: [["write", "task"], ["github_create_issue?", "bash"]], models: ["claude-opus-4-7", "claude-sonnet-4-6"],
    subagents: [{ ...CHECK, model: "claude-haiku-4-5", messages: null }], title: "Bakery stock list",
    losses: ["reasoning_not_carried", "subagent_log_not_supplied"],
  },
  {
    name: "OpenCode 2's session export", from: () => sent("opencode-2.6.7.json"), reader: "opencode-2",
    capture: { harness: "opencode", kind: "export_file", format: "opencode_2_export", version: null },
    tools: [["write", "subagent"], ["execute", "github.create_issue?", "shell"]], models: ["claude-opus-4-7", "claude-sonnet-4-6"],
    subagents: [{ ...CHECK, model: "anthropic/claude-haiku-4-5", messages: null }], title: "Bakery stock list",
    losses: ["injected_context_not_a_prompt", "reasoning_not_carried", "derived_text_not_carried", "subagent_log_not_supplied"],
  },
  {
    name: "an Amp thread, JSON", from: () => sent("amp-thread.json"), reader: "amp",
    capture: { harness: "amp", kind: "export_file", format: "amp_thread_json", version: null },
    tools: [["create_file", "Task"], ["github/create_issue"]], models: ["claude-opus-4-7", "claude-sonnet-4-6"],
    subagents: [{ ...CHECK, model: null, messages: null }], title: "Bakery stock list",
    losses: ["shape_not_published", "thinking_not_carried", "subagent_log_not_supplied"],
  },
  {
    name: "an Amp thread, Markdown", from: () => sent("amp-thread.md"), reader: "amp",
    capture: { harness: "amp", kind: "export_file", format: "amp_thread_markdown", version: null },
    tools: [["create_file"], ["github/create_issue"]], models: [], subagents: [], title: "Bakery stock list",
    losses: ["shape_not_published", "model_not_recorded"],
  },
  {
    name: "a Goose session", from: () => sent("goose-session.json"), reader: "goose",
    capture: { harness: "goose", kind: "export_file", format: "goose_session_json", version: null },
    tools: [["developer__shell", "delegate"], ["github/create_issue"]], models: ["claude-opus-4-7"],
    subagents: [{ ...CHECK, title: null, model: "claude-haiku-4-5", messages: null }], title: "Bakery stock list",
    losses: ["subagent_log_not_supplied"],
  },
  {
    name: "a Goose session whose messages say what they ran on", from: () => sent("goose-session-inference.json"), reader: "goose",
    capture: { harness: "goose", kind: "export_file", format: "goose_session_json", version: null },
    tools: [["developer__shell", "delegate"], ["github/create_issue"]], models: ["claude-opus-4-7", "claude-sonnet-4-6"],
    subagents: [{ ...CHECK, title: null, model: "claude-haiku-4-5", messages: null }], title: "Bakery stock list",
    losses: ["injected_context_not_a_prompt", "derived_text_not_carried", "subagent_log_not_supplied"],
  },
  {
    name: "Kiro's ZIP", from: () => sent("kiro-1.0", "messages.jsonl"), reader: "kiro",
    capture: { harness: "kiro", kind: "export_file", format: "kiro_session_zip", version: "1.0.38" },
    tools: [["fsWrite", "invokeSubAgent"], ["github/create_issue"]], models: ["claude-opus-4-7"],
    subagents: [{ ...CHECK, title: "checker", model: "claude-haiku-4-5", messages: 2 }], title: "Bakery stock list",
    losses: ["shape_not_published", "unknown_record_type"],
  },
  {
    name: "Devin CLI's ATIF export", from: () => sent("devin-cli-atif-1.8.json"), reader: "atif",
    capture: { harness: "devin-cli", kind: "export_file", format: "atif", version: "ATIF-v1.8" },
    tools: [["exec", "run_subagent"], ["github/create_issue"]], models: ["claude-opus-4-7", "claude-sonnet-4-6"],
    subagents: [{ ...CHECK, model: "claude-haiku-4-5", messages: 2 }], losses: [],
  },
  {
    name: "Copilot CLI's events", from: () => sent("copilot-cli-1.0.34.jsonl"), reader: "copilot-cli",
    capture: { harness: "copilot-cli", kind: "session_log", format: "copilot_cli_events", version: "1.0.34" },
    tools: [["bash", "task"], ["github/create_issue"]], models: ["claude-opus-4-7", "gpt-5.4"],
    subagents: [{ ...CHECK, model: "claude-haiku-4-5", messages: 2 }], losses: ["injected_context_not_a_prompt"],
  },
  {
    name: "Aider's chat history", from: () => sent("aider-0.86.1.md"), reader: "aider",
    capture: { harness: "aider", kind: "session_log", format: "aider_chat_history", version: "0.86.1" },
    steps: [`${P1}\nKeep it to one file.`, "What sends the low stock email?"],
    tools: [[], []], models: ["anthropic/claude-opus-4-7", "gpt-5.4"], subagents: [], losses: ["command_not_a_prompt", "edited_file_named_only"],
  },
  {
    name: "Claude Code's /export", from: () => sent("claude-code-export-2.1.txt"), reader: "claude-code-export",
    capture: { harness: "claude-code", kind: "export_file", format: "claude_code_export_text", version: "2.1.353" },
    steps: [`${P1}\nKeep it to one file.`, P2],
    tools: [["Bash", "Task"], ["github/create_issue"]], models: ["Opus 4.7", "Sonnet 4.6"],
    subagents: [{ ...CHECK, model: null, returned: null, messages: null }], losses: ["subagent_log_not_supplied", "command_not_a_prompt", "outcome_not_recorded"],
  },
];

describe("RT-10 Part 2: what each harness exports", () => {
  it.each(CASES)("$name", (expected) => {
    const result = read(expected.from());
    expect(result.reader.id).toBe(expected.reader);
    expect(result.outcome).toBe("session");
    expect(result.envelope.capture).toEqual(expected.capture);
    expect(steps(result)).toEqual(expected.steps ?? [P1, P2]);
    expect(tools(result)).toEqual(expected.tools);
    expect(models(result)).toEqual(expected.models);
    expect(subagents(result)).toEqual(expected.subagents);
    expect(result.envelope.summary.proposed_title?.value ?? null).toBe(expected.title ?? null);
    expect(losses(result)).toEqual(expected.losses);
    // Every step got an answer, and what was left out is said in words.
    expect(result.envelope.events.every((event) => event.payload.response_summary)).toBe(true);
    for (const warning of result.envelope.warnings) expect(warning.message).not.toMatch(/×|_/);
  });

  it("an n8n execution: the chat's message, then each node that ran", () => {
    const result = read(sent("n8n-execution.json"));
    expect(result.reader.id).toBe("n8n-execution");
    expect(steps(result)).toEqual(["What is running low?"]);
    expect(result.envelope.nodes.map((node) => [node.type, node.title, node.payload.service, node.payload.scopes ?? null, node.payload.models ?? null, node.payload.tools ?? null])).toEqual([
      ["integration", "Stock agent", "Agent", null, ["claude-sonnet-4-6"], ["Google Sheets"]],
      ["integration", "Tell the baker", "Slack", "post message", null, null],
    ]);
    expect(result.envelope.events[0].payload.response_summary).toBe("Rye flour and butter are low.");
    expect(result.envelope.capture?.harness).toBe("n8n");
    expect(JSON.stringify(result.envelope)).not.toContain("Bakery Anthropic");
  });

  it("OpenCode 2: a file sent with a prompt is named, and a follow-up to a subagent is not a second one", () => {
    const doc = JSON.parse(sent("opencode-2.6.7.json"));
    expect(read(JSON.stringify(doc)).envelope.events[0].payload.items).toEqual([{ role: "sent", name: "stock.csv", text: null, mime: "text/csv", size: null, hash: null }]);
    const again = structuredClone(doc.messages[2].content[2]);
    again.id = "c9";
    again.state.input.sessionID = "ses_child";
    doc.messages[7].content.push(again);
    expect(subagents(read(JSON.stringify(doc)))).toHaveLength(1);
  });

  it("Goose: the model that answered is kept only when it is not the one asked for", () => {
    const events = read(sent("goose-session-inference.json")).envelope.session_events ?? [];
    // A release date on the end is the same model; Haiku answering for Sonnet is not.
    expect(events.filter((event) => event.kind === "ran_as").map((event) => event.value)).toEqual(["claude-haiku-4-5"]);
  });

  it("an n8n run without its data says it was too large, and is not read as a chat", () => {
    const run = { id: "912", finished: true, mode: "trigger", status: "success", workflowId: "w1", dataTooLargeToDisplay: true, jsonSizeBytes: 90_000_000, data: {}, workflowData: { name: "Low stock", nodes: [], connections: {} } };
    const why = lossSentence("run_data_too_large", 1);
    for (const raw of [run, { data: [run], nextCursor: null }]) expect(readIntakeFile(JSON.stringify(raw), { session_id: "import-rt10" }, new Set())).toEqual({ kind: "empty", why });
    // Beside a run that has its data, it is one more run left out.
    const whole = JSON.parse(sent("n8n-execution.json"));
    const both = readIntakeFile(JSON.stringify([run, whole]), { session_id: "import-rt10" }, new Set());
    expect(both.kind === "read" && both.result.warnings.map((warning) => warning.code)).toContain("more_runs_in_file");
  });

  it("an n8n workflow is a recipe: no step, and one file", () => {
    const result = read(text("n8n-1.x-branching.json"));
    expect(result.outcome).toBe("source_only");
    expect(result.envelope.events).toEqual([]);
    expect(result.envelope.nodes.map((node) => node.type)).toEqual(["document"]);
    expect(result.envelope.capture?.harness).toBe("n8n");
  });

  it("the readers that were there say their tools, models and version too", () => {
    const log = readdirSync(join(FIXTURES, "claude-code-2.1.353")).find((name) => name.endsWith(".jsonl")) as string;
    const claude = read(text(`claude-code-2.1.353/${log}`));
    expect(claude.envelope.capture).toEqual({ harness: "claude-code", kind: "session_log", format: "claude_code_transcript", version: "2.1.353" });
    expect(tools(claude).flat()).toContain("Bash");
    expect(read(text("codex-0.163.0.jsonl")).envelope.capture?.harness).toBe("codex");
    expect(read(text("gemini-cli-0.64.0.jsonl")).envelope.capture?.harness).toBe("gemini-cli");
    const chat = read(text("chatgpt-export-2026/conversations-000.json"));
    expect(chat.envelope.capture?.harness).toBe("chatgpt");
  });

  it("no reader takes another's file", () => {
    const names = [...CASES.map((c) => ({ raw: c.from(), id: c.reader })), { raw: sent("n8n-execution.json"), id: "n8n-execution" }];
    for (const { raw, id } of names) {
      const prepared = prepareSend(raw);
      if (prepared.kind !== "ready") throw new Error("refused");
      const bids = INTAKE_READERS.map((reader) => ({ id: reader.id, at: reader.detect(prepared.file).confidence })).sort((a, b) => b.at - a.at);
      expect(bids[0].id).toBe(id);
      // The fallback takes any words, so it bids on everything; nothing else comes near.
      expect(bids.slice(1).filter((bid) => bid.at > 0.2 && bid.id !== "transcript"), id).toEqual([]);
      expect(bids[1].at).toBeLessThan(bids[0].at);
    }
  });

  it("names an n8n node's service, and says a loss in words", () => {
    expect(["n8n-nodes-base.googleSheets", "@n8n/n8n-nodes-langchain.lmChatOpenAi", "n8n-nodes-base.gmailTool", "n8n-nodes-base.httpRequest"].map(serviceOf)).toEqual(["Google Sheets", "OpenAI", "Gmail", "HTTP Request"]);
    expect(lossSentence("unreadable_line", 1)).toBe("1 line couldn't be read.");
    expect(lossSentence("model_not_recorded", 1)).toBe("The file doesn't name the model.");
  });
});
