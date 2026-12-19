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
import { chatgptReader } from "../../supabase/functions/_shared/intake/readers/chatgpt.ts";
import { geminiCliReader, reduceGeminiSession } from "../../supabase/functions/_shared/intake/readers/gemini-cli.ts";
import { intakeRegistry } from "../../supabase/functions/_shared/intake/readers/index.ts";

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
