// MC-12: readers for ChatGPT exports, Gemini CLI, notebooks, n8n and ComfyUI.
//
// The fixtures are synthetic: each producer's shape, every word invented
// (`supabase/functions/_shared/intake/readers/fixtures/README.md`). The n8n fixture's token and Authorization header
// are built here at run time and put where it says `__INLINE_TOKEN__` and `__AUTH_HEADER__`, so no file holds a key.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { entryOf } from "../../supabase/functions/_shared/intake/bundle.ts";
import type { SourceBundle } from "../../supabase/functions/_shared/intake/bundle.ts";
import { fileOfBundle, intakeFile } from "../../supabase/functions/_shared/intake/reader.ts";
import type { IntakeFile, ReaderResult } from "../../supabase/functions/_shared/intake/reader.ts";
import { prepareSend } from "../../supabase/functions/_shared/intake/bundle-redact.ts";
import { READ_OUTCOME } from "../../supabase/functions/_shared/intake/reader.ts";
import { chatgptReader } from "../../supabase/functions/_shared/intake/readers/chatgpt.ts";
import { comfyUiReader, pngTextChunks } from "../../supabase/functions/_shared/intake/readers/comfyui.ts";
import { geminiCliReader, reduceGeminiSession } from "../../supabase/functions/_shared/intake/readers/gemini-cli.ts";
import { INTAKE_READERS, intakeRegistry } from "../../supabase/functions/_shared/intake/readers/index.ts";
import { lovableReader } from "../../supabase/functions/_shared/intake/readers/lovable.ts";
import { n8nReader } from "../../supabase/functions/_shared/intake/readers/n8n.ts";
import { notebookReader } from "../../supabase/functions/_shared/intake/readers/notebook.ts";
import { holdUnregistered } from "../../supabase/functions/_shared/intake/readers/pieces.ts";
import { filledSource, readAs } from "../../supabase/functions/_shared/intake/reader.ts";
import { redactSecrets } from "../../supabase/functions/_shared/redact/index.ts";

const FIXTURES = join(__dirname, "..", "..", "supabase", "functions", "_shared", "intake", "readers", "fixtures");
const OPTIONS = { session_id: "import-12" };

const text = (name: string) => readFileSync(join(FIXTURES, name), "utf8");
const bundleFrom = (dir: string, selected: string, media = (_n: string) => null as string | null): SourceBundle => ({
  entries: readdirSync(join(FIXTURES, dir)).sort().map((n) => entryOf(n, text(join(dir, n)), media(n))),
  selected: [selected],
  acquisition: { method: "upload", exported_at: null, producer_version: null },
});
const lossesOf = (result: ReaderResult): Record<string, number> =>
  Object.fromEntries((result.reading?.known_losses ?? []).map((l) => [l.code, l.count]));
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a payload's keys are read by name in the expectations
const payload = (n: { payload: Record<string, unknown> }) => n.payload as Record<string, any>;
const route = (file: IntakeFile) => intakeRegistry().route(file)?.reader.id ?? null;

// -----------------------------------------------------------------------------
// Part 1: ChatGPT export
// -----------------------------------------------------------------------------

describe("MC-12 Part 1: the ChatGPT export reader", () => {
  const exportFile = () => fileOfBundle(bundleFrom("chatgpt-export-2026", "conversations-000.json"));
  const read = () => chatgptReader.parse(exportFile(), OPTIONS);

  it("finds conversations by content across numbered files, whatever the entries are called", () => {
    expect(route(exportFile())).toBe("chatgpt");
    const renamed: SourceBundle = {
      ...bundleFrom("chatgpt-export-2026", "conversations-000.json"),
    };
    const shuffled: SourceBundle = {
      ...renamed,
      entries: renamed.entries.map((e, i) => entryOf(`part-${i}.txt`, new TextDecoder().decode(e.bytes))),
      selected: ["part-0.txt"],
    };
    const a = read();
    const b = chatgptReader.parse(fileOfBundle(shuffled), OPTIONS);
    expect(b.envelope.events.map((e) => e.payload.text)).toEqual(a.envelope.events.map((e) => e.payload.text));
    expect(a.reading?.recognition[0]).toBe("ChatGPT export: 2 conversations in 2 files, read by content.");
  });

  it("walks back from current_node and reverses: the edited prompt is the one read, and its latest answer", () => {
    const r = read();
    expect(r.outcome).toBe("session");
    const first = r.envelope.events.filter((e) => e.source_ref.entry === "conversations-000.json");
    expect(first.map((e) => e.payload.text)).toEqual([
      "Write a parser for my shopping list notes. The notes file is attached.",
      "Make it handle grams and kilograms, like the list in this photo.",
    ]);
    expect(first[1].payload.response_summary).toBe("Both units are read now, and kilograms are turned into grams.");
    // Tool activity is not prose: the first step's reply is the assistant's own words.
    expect(first[0].payload.response_summary).toBe("Here is a parser that reads one item per line, with an optional count after an x.");
    expect(lossesOf(r).tool_activity_not_carried).toBe(2);
  });

  it("offers the earlier wording and the other answer as branches, never as prompts that followed", () => {
    const r = read();
    const branches = r.envelope.branches ?? [];
    const edit = branches.find((b) => b.kind === "edit")!;
    expect(edit.prompts.map((p) => p.text)).toEqual(["Make it handle grams."]);
    expect(edit.from_turn).toBe(2);
    expect(branches.find((b) => b.kind === "regeneration")?.replies).toBe(1);
    expect(r.envelope.events.some((e) => e.payload.text === "Make it handle grams.")).toBe(false);
  });

  it("with no current_node, reads the latest leaf as an inference and offers the other", () => {
    const r = read();
    const named = r.envelope.events.find((e) => e.source_ref.entry === "conversations-001.json")!;
    expect(named.inferred).toBe(true);
    expect(named.payload.response_summary).toBe("Basket Notes.");
    expect(r.envelope.branches?.find((b) => b.kind === "alternative")?.conversation).toBe("conv-0002");
    expect(r.reading?.grouping_doubts.join(" ")).toContain("no current branch");
  });

  it("keeps attachments as references; only bytes the bundle holds get a hash", () => {
    const items = read().envelope.events[0].payload.items ?? [];
    expect(items.map((i) => [i.name, i.hash !== null])).toEqual([["notes.md", true], ["old-list.pdf", false]]);
    const r = read();
    expect(lossesOf(r).attachment_bytes_not_supplied).toBe(1);
    expect(lossesOf(r).image_reference_only).toBe(1);
    // An object-valued part is never written out as text.
    for (const e of r.envelope.events) expect(e.payload.text).not.toContain("[object Object]");
  });

  it("checks pointers: a cycle and a missing parent stop the walk, counted", () => {
    const conv = {
      id: "c", current_node: "b",
      mapping: {
        a: { id: "a", parent: "b", message: { id: "a", author: { role: "user" }, content: { content_type: "text", parts: ["one"] } } },
        b: { id: "b", parent: "a", message: { id: "b", author: { role: "assistant" }, content: { content_type: "text", parts: ["two"] } } },
      },
    };
    const cyc = chatgptReader.parse(intakeFile(JSON.stringify([conv])), OPTIONS);
    expect(lossesOf(cyc).graph_cycle).toBe(1);
    const broken = { ...conv, mapping: { b: { ...conv.mapping.b, parent: "gone" }, a: conv.mapping.a } };
    expect(lossesOf(chatgptReader.parse(intakeFile(JSON.stringify([broken])), OPTIONS)).graph_pointer_missing).toBe(1);
  });

  it("carries no cost, effort or token counts, and one conversation gives its id", () => {
    const one = text("chatgpt-export-2026/conversations-000.json");
    const r = chatgptReader.parse(intakeFile(one), OPTIONS);
    expect(r.source_session_id).toBe("conv-0001");
    const json = JSON.stringify(r.envelope);
    for (const word of ["token", "cost", "effort"]) expect(json).not.toContain(`"${word}`);
  });
});

// -----------------------------------------------------------------------------
// Part 2: Gemini CLI
// -----------------------------------------------------------------------------

describe("MC-12 Part 2: the Gemini CLI reader", () => {
  const file = () => intakeFile(text("gemini-cli-0.64.0.jsonl"));
  const read = () => geminiCliReader.parse(file(), OPTIONS);

  it("routes to the Gemini CLI reader and reads the session id", () => {
    expect(route(file())).toBe("gemini-cli");
    expect(read().source_session_id).toBe("gem-sess-0001");
  });

  it("applies the operations in order: a rewind removes what followed, a patch fills a result, a removal and an order hold", () => {
    const r = read();
    expect(r.envelope.events.map((e) => e.payload.text)).toEqual([
      "Add a test for the shopping list parser in @src/parser.ts",
      "Run the tests again.",
    ]);
    // The patched update replaced the reply in place.
    expect(r.envelope.events[1].payload.response_summary).toBe("Both tests pass now.");
    // The first command's result arrived by $patch.
    const first = r.envelope.nodes.find((n) => n.type === "command")!;
    expect(payload(first).end).toEqual({ kind: "exit", code: 1 });
    expect(payload(first).output.text).toBe("1 failing: parses counts");
    expect(payload(first).where).toBe("project root");
  });

  it("a rewind is a branch, from the last turn still standing", () => {
    const branches = read().envelope.branches ?? [];
    expect(branches).toHaveLength(1);
    expect(branches[0]).toMatchObject({ kind: "rewind", replies: 1, prompts: [{ text: "Actually, use snapshot tests instead.", record_id: "m4" }] });
    expect(branches[0].from_turn).toBe(3);
  });

  it("keeps the history apart from the rebuilt conversation, ids and names only", () => {
    const history = read().envelope.source_history ?? [];
    expect(history.map((h) => h.op)).toEqual(["metadata", "message", "message", "patch", "message", "message", "message", "rewind", "message", "message", "message", "patch", "remove", "order", "set", "unknown"]);
    expect(JSON.stringify(history)).not.toContain("snapshot");
  });

  it("never reads summary or memoryScratchpad as a prompt", () => {
    const r = read();
    expect(lossesOf(r).derived_text_not_carried).toBe(2);
    const all = JSON.stringify(r.envelope.events);
    expect(all).not.toContain("Added parser tests and fixed counts");
    expect(all).not.toContain("Tests then fix");
  });

  it("places tool calls by the tile rule: a plan, a command, two files inside step 1; a command inside step 2", () => {
    const r = read();
    const inStep = (i: number) => r.envelope.nodes.filter((n) => n.source_ref.index === r.envelope.events[i].source_ref.index);
    expect(inStep(0).map((n) => n.type)).toEqual(["text", "command", "code", "code"]);
    expect(payload(inStep(0)[0]).plan.items[0]).toEqual({ text: "Write a test for counts", recorded_state: "in_progress" });
    expect(payload(inStep(0)[3]).change.old_text).toBe("export function parse() {}");
    expect(inStep(1).map((n) => n.type)).toEqual(["command"]);
    expect(payload(inStep(1)[0]).end).toEqual({ kind: "exit", code: 0 });
    // The model change is a session event, never a step; token counts are not added up.
    expect(r.envelope.session_events?.filter((s) => s.kind === "model").map((s) => s.value)).toEqual(["gemini-2.5-pro", "gemini-2.5-flash"]);
    expect(JSON.stringify(r.envelope)).not.toContain("5330");
  });

  it("the reducer follows the loader: an unknown rewind target clears everything, a checkpoint replaces all", () => {
    const lines = [
      { rec: { sessionId: "s", projectHash: "p" }, index: 1 },
      { rec: { id: "a", timestamp: "t", type: "user", content: "one" }, index: 2 },
      { rec: { $rewindTo: "nope" }, index: 3 },
    ];
    const cleared = reduceGeminiSession(lines);
    expect(cleared.messages).toHaveLength(0);
    expect(cleared.rewinds[0].removed).toHaveLength(1);
    const checkpoint = reduceGeminiSession([...lines.slice(0, 2), { rec: { $set: { messages: [{ id: "z", timestamp: "t", type: "user", content: "two" }] } }, index: 3 }]);
    expect(checkpoint.messages.map((m) => m.rec.id)).toEqual(["z"]);
  });

  it("reads the earlier single-record form", () => {
    const legacy = JSON.stringify({
      sessionId: "old-1", projectHash: "p", startTime: "2025-08-01T10:00:00Z", lastUpdated: "2025-08-01T10:05:00Z",
      messages: [
        { id: "1", timestamp: "2025-08-01T10:00:00Z", type: "user", content: "Rename the module." },
        { id: "2", timestamp: "2025-08-01T10:01:00Z", type: "gemini", content: "Renamed." },
      ],
    }, null, 2);
    const r = geminiCliReader.parse(intakeFile(legacy), OPTIONS);
    expect(r.envelope.summary.detected_format).toBe("gemini_cli_json");
    expect(r.envelope.events.map((e) => e.payload.text)).toEqual(["Rename the module."]);
    expect(route(intakeFile(legacy))).toBe("gemini-cli");
  });
});

// -----------------------------------------------------------------------------
// Part 3: sources that are not conversations
// -----------------------------------------------------------------------------

/** A Slack token and a bearer value, built here so no fixture holds a key. */
const INLINE_TOKEN = "xoxb-" + "4815162342" + "-" + "AbCdEfGhIjKlMnOp";
const AUTH_HEADER = "Bearer " + "q8Zr2".repeat(6);
const withKeys = (t: string) => t.split("__INLINE_TOKEN__").join(INLINE_TOKEN).split("__AUTH_HEADER__").join(AUTH_HEADER);

/** A send as finish_import reads it: redacted on decoded values first, then read. */
const sent = (t: string): IntakeFile => {
  const prepared = prepareSend(t);
  if (prepared.kind !== "ready") throw new Error("refused");
  return prepared.file;
};

describe("MC-12 Part 3: the notebook reader", () => {
  const read = () => notebookReader.parse(intakeFile(text("notebook-colab-error.ipynb")), OPTIONS);

  it("routes by content and returns source_only with what it filled, never a session", () => {
    expect(route(intakeFile(text("notebook-colab-error.ipynb")))).toBe("notebook");
    const r = read();
    expect(r.outcome).toBe(READ_OUTCOME.SOURCE_ONLY);
    expect(r.envelope.events).toEqual([]);
    expect(r.envelope.summary.detected_format).toBe("colab_notebook");
  });

  it("each code cell is a code prompt, in cell order, with its saved outputs and errors inside it", () => {
    const nodes = read().envelope.nodes;
    expect(nodes.map((n) => n.type)).toEqual(["code", "code", "code"]);
    // Cell order, not execution order: the third cell ran second and stays third.
    expect(nodes.map((n) => payload(n).execution_count)).toEqual([1, 3, 2]);
    expect(nodes.map((n) => n.source_ref.index)).toEqual([2, 3, 4]);
    expect(payload(nodes[0]).language).toBe("python");
    expect(payload(nodes[0]).outputs).toEqual([{ kind: "stream", name: "stdout", text: "2\n" }]);
    const error = payload(nodes[2]).outputs[0];
    expect(error).toMatchObject({ kind: "error", ename: "NameError", evalue: "name 'unit' is not defined" });
    expect(error.traceback).not.toContain("\u001b");
    expect(error.traceback).toContain("----> 1 total = sum(q for _, q in items) / unit");
    // No made-up times, no made-up prompts.
    for (const n of nodes) expect(payload(n).made_by).toBeUndefined();
  });

  it("counts what it does not carry: the markdown cell, the image output; leaves out the empty cell", () => {
    const r = read();
    expect(lossesOf(r)).toEqual({ image_output_not_carried: 1, note_cell_not_carried: 1 });
    expect(r.reading?.recognition.join(" ")).toContain("1 empty code cell was left out");
    expect(r.reading?.grouping_doubts.join(" ")).toContain("Cells are in the file's order");
  });
});

describe("MC-12 Part 3: the n8n reader", () => {
  const send = () => sent(withKeys(text("n8n-1.x-send-issue.json")));
  const read = () => n8nReader.parse(send(), OPTIONS);

  it("routes by content to n8n, and returns one File with a workflow on the session", () => {
    expect(route(send())).toBe("n8n");
    const r = read();
    expect(r.outcome).toBe(READ_OUTCOME.SOURCE_ONLY);
    expect(r.envelope.events).toEqual([]);
    expect(r.envelope.nodes).toHaveLength(1);
    const file = r.envelope.nodes[0];
    expect(file.type).toBe("document");
    expect(file.title).toBe("Send the issue");
    expect(file.source_ref.index).toBe(0);
    expect(r.reading?.grouping_doubts.join(" ")).toContain("Producing step not recorded");
  });

  it("lists the nodes as written, with credential names only, and the edges from connections", () => {
    const wf = payload(read().envelope.nodes[0]).workflow;
    expect(wf.platform).toBe("n8n");
    expect(wf.nodes.map((n: { name: string }) => n.name)).toEqual(["Every Monday 07:00", "Get the approved page", "Approved?", "Create campaign", "Send campaign"]);
    expect(wf.nodes[1].credential).toBe("Newsletter Notion");
    expect(wf.edges).toContainEqual({ from: "a1f0c2d4-0003-4b1e-9e01-000000000003", to: "a1f0c2d4-0004-4b1e-9e01-000000000004", label: "true" });
    expect(wf.edges).toHaveLength(4);
    expect(wf.importable).toBe(true);
  });

  it("removes the inline token and the Authorization header, counts them, and says what to supply", () => {
    const r = read();
    const file = r.envelope.nodes[0];
    const all = JSON.stringify(r.envelope);
    expect(all).not.toContain(INLINE_TOKEN);
    expect(all).not.toContain(AUTH_HEADER);
    expect(all).not.toContain("Xq7cN1"); // a credential's id is dropped; its name is kept
    expect(all).not.toContain("Issue 142"); // pinned execution data is never carried
    expect(lossesOf(r).pinned_data_not_carried).toBe(1);
    const kinds = Object.fromEntries((payload(file).completeness.secrets_removed as { kind: string; count: number }[]).map((f) => [f.kind, f.count]));
    expect(kinds).toEqual({ slack_token: 1, authentication_header: 1 });
    // The token inside the body was found by the send's own redaction before the reader ran; read raw, the reader finds it too.
    const raw = n8nReader.parse(intakeFile(withKeys(text("n8n-1.x-send-issue.json"))), OPTIONS);
    expect(JSON.stringify(raw.envelope)).not.toContain(INLINE_TOKEN);
    expect(JSON.stringify(raw.envelope)).not.toContain(AUTH_HEADER);
    const rawKinds = (payload(raw.envelope.nodes[0]).completeness.secrets_removed as { kind: string }[]).map((f) => f.kind);
    expect(rawKinds).toEqual(expect.arrayContaining(["authentication_header", "slack_token"]));
    const toUse = payload(file).workflow.to_use;
    expect(toUse).toContainEqual({ action: "connect", what: "Newsletter Notion", where: "a1f0c2d4-0002-4b1e-9e01-000000000002", note: "notionApi" });
    expect(toUse).toContainEqual({ action: "connect", what: "Newsletter Mailchimp", where: "a1f0c2d4-0005-4b1e-9e01-000000000005", note: "mailchimpApi" });
    expect(toUse).toContainEqual({ action: "supply", what: "Authorization header", where: "a1f0c2d4-0004-4b1e-9e01-000000000004", note: "Removed on import" });
    // The cleaned file still parses and keeps its shape, for Download JSON.
    const clean = JSON.parse(payload(file).text);
    expect(clean.nodes).toHaveLength(5);
    expect(clean.connections["Approved?"].main).toHaveLength(2);
  });

  it("a branching workflow keeps every branch in its node list, and labels the outputs as n8n names them", () => {
    const r = n8nReader.parse(intakeFile(text("n8n-1.x-branching.json")), OPTIONS);
    const wf = payload(r.envelope.nodes[0]).workflow;
    expect(wf.nodes.map((n: { name: string }) => n.name)).toEqual(["Support form", "Which kind?", "Billing queue", "Urgent?", "Tell the team", "Bug backlog", "Model", "Other requests"]);
    const label = (from: string, to: string) =>
      wf.edges.find((e: { from: string; to: string }) => e.from.endsWith(from) && e.to.endsWith(to))?.label;
    expect(label("02", "03")).toBe("output 1");
    expect(label("02", "04")).toBe("output 2");
    expect(label("02", "08")).toBe("output 3");
    expect(label("04", "05")).toBe("true");
    expect(label("04", "06")).toBe("false");
    expect(label("07", "08")).toBe("ai_languageModel");
    expect(label("01", "02")).toBeUndefined();
  });
});

describe("MC-12 Part 3: the ComfyUI reader", () => {
  const pngBytes = () => new Uint8Array(readFileSync(join(FIXTURES, "comfyui-0.3.40-basket.png")));
  const pngBundle = (): SourceBundle => {
    const bytes = pngBytes();
    const entry = { ...entryOf("basket.png", ""), bytes, media_type: "image/png" };
    return { entries: [entry], selected: ["basket.png"], acquisition: { method: "upload", exported_at: null, producer_version: null } };
  };

  it("reads a PNG's workflow and prompt chunks from its bytes", () => {
    const { chunks } = pngTextChunks(pngBytes());
    expect([...chunks.keys()].sort()).toEqual(["prompt", "workflow"]);
    const file = fileOfBundle(pngBundle());
    expect(route(file)).toBe("comfyui");
    const r = comfyUiReader.parse(file, OPTIONS);
    expect(r.outcome).toBe(READ_OUTCOME.SOURCE_ONLY);
    expect(r.envelope.events).toEqual([]);
    const doc = r.envelope.nodes[0];
    expect(doc.type).toBe("document");
    expect(doc.source_ref.index).toBe(0);
    expect(payload(doc).format).toBe("png");
    const wf = payload(doc).workflow;
    expect(wf.platform).toBe("comfyui");
    expect(wf.nodes).toHaveLength(8);
    expect(wf.edges).toHaveLength(11);
    expect(wf.importable).toBe(true);
  });

  it("keeps its prompts as text, and says what to supply and install", () => {
    const r = comfyUiReader.parse(fileOfBundle(pngBundle()), OPTIONS);
    const p = payload(r.envelope.nodes[0]);
    expect(p.prompts).toEqual([
      { node: "6", text: "a watercolour shopping basket of eggs and flour, soft light" },
      { node: "7", text: "blurry, text, watermark" },
    ]);
    expect(p.workflow.to_use).toEqual([
      { action: "supply", what: "sd_xl_base_1.0.safetensors", where: "4", note: "Model file named in the workflow" },
      { action: "install", what: "comfyui-impact-pack", where: "12", note: "version 8.8.1" },
    ]);
  });

  it("reads the same PNG when it arrived as text, and the JSON forms on their own", () => {
    const asText = comfyUiReader.parse(intakeFile(text("comfyui-0.3.40-basket.png")), OPTIONS);
    expect(asText.outcome).toBe(READ_OUTCOME.SOURCE_ONLY);
    expect(payload(asText.envelope.nodes[0]).workflow.nodes).toHaveLength(8);
    const { chunks } = pngTextChunks(pngBytes());
    const ui = comfyUiReader.parse(intakeFile(chunks.get("workflow")!), OPTIONS);
    expect(ui.envelope.summary.detected_format).toBe("comfyui_workflow");
    expect(route(intakeFile(chunks.get("workflow")!))).toBe("comfyui");
    const api = comfyUiReader.parse(intakeFile(chunks.get("prompt")!), OPTIONS);
    expect(api.envelope.summary.detected_format).toBe("comfyui_api_prompt");
    expect(payload(api.envelope.nodes[0]).workflow.importable).toBe(false);
    expect(payload(api.envelope.nodes[0]).workflow.edges).toContainEqual({ from: "4", to: "3", label: "model" });
  });

  it("removes a key an API node carries", () => {
    const key = "sk-" + "ant-" + "Zx81q".repeat(6);
    const prompt = JSON.stringify({ "1": { class_type: "GeminiImageNode", inputs: { prompt: "a basket", api_key: "plain-secret-value" } }, "2": { class_type: "SaveImage", inputs: { images: ["1", 0], filename_prefix: key } } });
    const r = comfyUiReader.parse(intakeFile(prompt), OPTIONS);
    const all = JSON.stringify(r.envelope);
    expect(all).not.toContain("plain-secret-value");
    expect(all).not.toContain(key);
    expect(payload(r.envelope.nodes[0]).workflow.to_use).toContainEqual({ action: "supply", what: "api_key", where: "1", note: "Removed on import" });
  });
});

describe("MC-12 Part 3: finish_import keeps a source that is not a session", () => {
  it("a source_only result that filled something is kept, and its proposal says what it was read as", () => {
    const r = n8nReader.parse(intakeFile(text("n8n-1.x-branching.json")), OPTIONS);
    expect(filledSource(r)).toBe(true);
    expect(readAs(r)).toEqual({ read_as: "source_only" });
  });

  it("a source-code download still fills nothing, and stays the wrong file", () => {
    const pkg = JSON.stringify({ name: "my-lovable-app", dependencies: { react: "^18.3.1", vite: "^5.4.0" }, scripts: { dev: "vite" } });
    const r = lovableReader.parse(intakeFile(pkg), OPTIONS);
    if (r.outcome === READ_OUTCOME.SOURCE_ONLY) expect(filledSource(r)).toBe(false);
    const session = geminiCliReader.parse(intakeFile(text("gemini-cli-0.64.0.jsonl")), OPTIONS);
    expect(readAs(session)).toEqual({});
  });

  it("a document node is a kind the registry already holds: nothing is held back", () => {
    const r = n8nReader.parse(intakeFile(text("n8n-1.x-branching.json")), OPTIONS);
    const reading = r.reading!;
    expect(holdUnregistered(r.envelope, new Set<string>(), reading).nodes).toHaveLength(1);
  });

  it("every new reader is registered, before the transcript fallback, and no two claim each other's files", () => {
    expect(INTAKE_READERS.map((x) => x.id)).toEqual(["lovable", "claude", "chatgpt", "claude-code", "codex", "gemini-cli", "atif", "opencode", "opencode-2", "amp", "goose", "kiro", "copilot-cli", "gemini-cli-share", "aider", "claude-code-export", "n8n-execution", "notebook", "n8n", "comfyui", "transcript"]);
    const files: [string, IntakeFile][] = [
      ["chatgpt", exportFileOf()],
      ["gemini-cli", intakeFile(text("gemini-cli-0.64.0.jsonl"))],
      ["notebook", intakeFile(text("notebook-colab-error.ipynb"))],
      ["n8n", intakeFile(text("n8n-1.x-branching.json"))],
      ["claude-code", intakeFile(text("claude-code-stream-2.1.353.jsonl"))],
      ["codex", intakeFile(text("codex-0.163.0.jsonl"))],
      ["claude", intakeFile(text("claude-one-conversation.json"))],
    ];
    for (const [id, file] of files) {
      expect(route(file), id).toBe(id);
      for (const reader of INTAKE_READERS) {
        if (reader.id === id || reader.id === "transcript") continue;
        expect(reader.detect(file).confidence, `${reader.id} on ${id}`).toBeLessThan(intakeRegistry().route(file)!.detection.confidence);
      }
    }
  });
});

function exportFileOf(): IntakeFile {
  return fileOfBundle(bundleFrom("chatgpt-export-2026", "conversations-000.json"));
}

// -----------------------------------------------------------------------------
// Part 4: fixtures
// -----------------------------------------------------------------------------

describe("MC-12 Part 4: fixtures", () => {
  const NEW = ["chatgpt-export-2026", "gemini-cli-0.64.0.jsonl", "notebook-colab-error.ipynb", "n8n-1.x-send-issue.json", "n8n-1.x-branching.json", "comfyui-0.3.40-basket.png"];

  it("every fixture is listed in the README", () => {
    const readme = text("README.md");
    for (const name of NEW) expect(readme).toContain(name);
    const onDisk = readdirSync(FIXTURES).filter((n) => /^(chatgpt|gemini|notebook|n8n|comfyui)/.test(n)).sort();
    expect(onDisk).toEqual([...NEW].sort());
  });

  it("no fixture holds a key: the token and header are built at run time", () => {
    for (const name of ["n8n-1.x-send-issue.json", "n8n-1.x-branching.json", "notebook-colab-error.ipynb", "gemini-cli-0.64.0.jsonl"]) {
      expect(redactSecrets(text(name)).findings, name).toEqual([]);
    }
    expect(text("n8n-1.x-send-issue.json")).toContain("__INLINE_TOKEN__");
    expect(text("n8n-1.x-send-issue.json")).toContain("__AUTH_HEADER__");
  });
});
