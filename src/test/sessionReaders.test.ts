// MC-11: source bundles, redaction on decoded values, and the Claude Code and Codex readers.
//
// The fixtures are synthetic: the shape of each producer's records, every word invented
// (`supabase/functions/_shared/intake/readers/fixtures/README.md`). Each records its producer version and the
// losses it is expected to report (EXPECTED below). The one secret is built here at run time and put into the
// fixture where it says `__SPLIT_SECRET__`, split across a line break, so no file holds a key.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import {
  BUNDLE_FORMAT,
  bundleDocument,
  entryNamed,
  entryOf,
  MAX_BUNDLE_ENTRIES,
  MAX_ENTRY_DEPTH,
  plainName,
  readBundleDocument,
  textBundle,
} from "../../supabase/functions/_shared/intake/bundle.ts";
import type { SourceBundle } from "../../supabase/functions/_shared/intake/bundle.ts";
import { prepareSend, redactBundle } from "../../supabase/functions/_shared/intake/bundle-redact.ts";
import { bundleOf, fileOfBundle, intakeFile } from "../../supabase/functions/_shared/intake/reader.ts";
import type { ReaderResult } from "../../supabase/functions/_shared/intake/reader.ts";
import { claudeCodeReader } from "../../supabase/functions/_shared/intake/readers/claude-code.ts";
import { codexReader } from "../../supabase/functions/_shared/intake/readers/codex.ts";
import { INTAKE_READERS, intakeRegistry } from "../../supabase/functions/_shared/intake/readers/index.ts";
import { holdUnregistered } from "../../supabase/functions/_shared/intake/readers/pieces.ts";
import { redactStructured, shapeOf } from "../../supabase/functions/_shared/redact/structured.ts";
import { redactSecrets } from "../../supabase/functions/_shared/redact/index.ts";

const FIXTURES = join(__dirname, "..", "..", "supabase", "functions", "_shared", "intake", "readers", "fixtures");
const OPTIONS = { session_id: "import-1" };

/** A fake OpenAI key, built from pieces, split across a line break the way a code block wraps it. */
const FIRST = "sk-" + "proj-" + "Ab3xQ".repeat(9);
const REST = "Zq9wL".repeat(4);
const SPLIT_SECRET = `${FIRST}\n${REST}`;

/** Each fixture's producer version and the losses it must report, by code and count. */
const EXPECTED = {
  "claude-code-2.1.353": {
    producer_version: "Claude Code 2.1.353",
    losses: { unreadable_line: 1, thinking_not_carried: 1, output_cut_by_source: 1, unknown_record_type: 1 },
  },
  "claude-code-stream-2.1.353.jsonl": {
    producer_version: "Claude Code 2.1.353, stream-json",
    losses: { producing_step_not_recorded: 1, prompt_not_in_stream: 1 },
  },
  "codex-0.163.0.jsonl": {
    producer_version: "Codex 0.163.0",
    losses: { content_missing: 1, output_cut_by_source: 1, unknown_record_type: 1, reasoning_not_carried: 1 },
  },
  "codex-legacy-2025.jsonl": {
    producer_version: "Codex, earlier rollout form (2025)",
    losses: { reasoning_not_carried: 1 },
  },
} as const;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split("\\").join("/"));
    }
  };
  walk(dir);
  return out;
}

const withSecret = (text: string) => text.split("__SPLIT_SECRET__").join(JSON.stringify(SPLIT_SECRET).slice(1, -1));

/** The Claude Code fixture folder as the bundle document the plugin sends. */
function claudeCodeDocument(): string {
  const dir = join(FIXTURES, "claude-code-2.1.353");
  const entries = filesUnder(dir).map((name) => {
    const text = withSecret(readFileSync(join(dir, name), "utf8"));
    return { name, media_type: name.endsWith(".jsonl") ? "application/jsonl" : "text/plain", text };
  });
  return JSON.stringify({
    format: BUNDLE_FORMAT,
    version: 1,
    acquisition: { method: "local-exporter", exported_at: "2026-11-04T11:00:00.000Z", producer_version: "openbuilds-local.mjs 1.0.0" },
    selected: ["session.jsonl"],
    entries,
  });
}

const fixture = (name: string) => readFileSync(join(FIXTURES, name), "utf8");

function lossesOf(result: ReaderResult): Record<string, number> {
  return Object.fromEntries((result.reading?.known_losses ?? []).map((l) => [l.code, l.count]));
}

const STEP_KINDS = new Set(["prompt"]);
const PIECE_TYPES = new Set(["agent_config", "command", "text", "code"]);

/** Every piece sits inside a step (its source_ref.index is a step's), or on the session (index 0). Never a step itself. */
function assertTileRule(result: ReaderResult) {
  const stepIndexes = new Set(result.envelope.events.map((e) => e.source_ref.index));
  for (const e of result.envelope.events) expect(STEP_KINDS.has(e.kind)).toBe(true);
  for (const n of result.envelope.nodes) {
    expect(PIECE_TYPES.has(n.type)).toBe(true);
    expect(n.source_ref.index === 0 || stepIndexes.has(n.source_ref.index)).toBe(true);
  }
  // No command, plan or edited file's text was made into a step.
  const stepTexts = new Set(result.envelope.events.map((e) => e.payload.text));
  for (const n of result.envelope.nodes) {
    const p = n.payload as Record<string, unknown>;
    for (const value of [p.command, p.text, p.source]) if (typeof value === "string" && value) expect(stepTexts.has(value)).toBe(false);
  }
}

const piecesOfStep = (result: ReaderResult, step: number) => {
  const index = result.envelope.events[step - 1].source_ref.index;
  return result.envelope.nodes.filter((n) => n.source_ref.index === index);
};
const payload = (n: { payload: Record<string, unknown> }) => n.payload as Record<string, any>;

// -----------------------------------------------------------------------------
// Part 1: bundles
// -----------------------------------------------------------------------------

describe("MC-11 Part 1: bundles", () => {
  it("a string is a one-entry bundle, and today's readers read exactly what they read before", () => {
    const file = intakeFile("Human: hi\n\nAssistant: hello");
    const bundle = bundleOf(file);
    expect(bundle.entries).toHaveLength(1);
    expect(bundle.selected).toEqual([bundle.entries[0].name]);
    expect(fileOfBundle(bundle).text).toBe(file.text);
    const registry = intakeRegistry();
    const plain = registry.read(file, OPTIONS)!;
    const viaBundle = registry.read(fileOfBundle(bundle), OPTIONS)!;
    expect(viaBundle.reader.id).toBe(plain.reader.id);
    expect(viaBundle.envelope).toEqual(plain.envelope);
  });

  it("names: plain relative paths only", () => {
    for (const bad of ["", "/etc/passwd", "../x", "a/../b", "a//b", "./a", "C:x", "a\\b", "a\u0000b", "x".repeat(241)]) expect(plainName(bad)).toBeNull();
    expect(plainName("subagents/agent-a.jsonl")).toBe("subagents/agent-a.jsonl");
  });

  it("looks an entry up inside the bundle and nowhere else; a path read from a record reaches nothing", () => {
    const bundle: SourceBundle = { entries: [entryOf("tool-results/x.txt", "out")], selected: ["tool-results/x.txt"], acquisition: { method: "upload", exported_at: null, producer_version: null } };
    expect(entryNamed(bundle, "tool-results/x.txt")?.name).toBe("tool-results/x.txt");
    expect(entryNamed(bundle, "/home/dev/.claude/projects/p/s/tool-results/x.txt")).toBeNull();
    expect(entryNamed(bundle, "../tool-results/x.txt")).toBeNull();
  });

  it("is bounded before any reader runs: count, nesting, names, duplicates", () => {
    const doc = (entries: unknown[], selected = ["a.txt"]) => JSON.stringify({ format: BUNDLE_FORMAT, version: 1, selected, entries });
    const many = Array.from({ length: MAX_BUNDLE_ENTRIES + 1 }, (_, i) => ({ name: `f${i}.txt`, text: "x" }));
    expect(readBundleDocument(doc(many))).toMatchObject({ kind: "refused", refusal: { code: "too_many_entries", limit: MAX_BUNDLE_ENTRIES } });
    const deep = Array.from({ length: MAX_ENTRY_DEPTH + 1 }, () => "d").join("/");
    expect(readBundleDocument(doc([{ name: deep, text: "x" }], [deep]))).toMatchObject({ kind: "refused", refusal: { code: "too_deep" } });
    expect(readBundleDocument(doc([{ name: "../a.txt", text: "x" }]))).toMatchObject({ kind: "refused", refusal: { code: "bad_name", entry: 1 } });
    expect(readBundleDocument(doc([{ name: "a.txt", text: "x" }, { name: "a.txt", text: "y" }]))).toMatchObject({ kind: "refused", refusal: { code: "duplicate_name", entry: 2 } });
    expect(readBundleDocument(doc([{ name: "a.txt", text: "x" }], ["b.txt"]))).toMatchObject({ kind: "refused", refusal: { code: "nothing_selected" } });
    expect(readBundleDocument("{\"format\":\"something-else\"}")).toEqual({ kind: "not_bundle" });
    expect(readBundleDocument("Human: hi")).toEqual({ kind: "not_bundle" });
    expect(readBundleDocument(`{"format":"${BUNDLE_FORMAT}","version":1,"entries":[`)).toEqual({ kind: "refused", refusal: { code: "malformed" } });
  });

  it("a refusal names no file and quotes nothing", () => {
    const secretName = "s3cret-plan-name.md";
    const r = readBundleDocument(JSON.stringify({ format: BUNDLE_FORMAT, version: 1, selected: [], entries: [{ name: `../${secretName}`, text: "private words" }] }));
    expect(JSON.stringify(r)).not.toContain(secretName);
    expect(JSON.stringify(r)).not.toContain("private words");
  });

  it("round-trips a bundle through its document, hashing the bytes", () => {
    const read = readBundleDocument(claudeCodeDocument());
    expect(read.kind).toBe("bundle");
    if (read.kind !== "bundle") return;
    expect(read.bundle.acquisition).toEqual({ method: "local-exporter", exported_at: "2026-11-04T11:00:00.000Z", producer_version: "openbuilds-local.mjs 1.0.0" });
    expect(read.bundle.entries.every((e) => /^[0-9a-f]{64}$/.test(e.hash))).toBe(true);
    const again = readBundleDocument(bundleDocument(read.bundle));
    expect(again.kind === "bundle" && again.bundle.entries.map((e) => e.hash)).toEqual(read.bundle.entries.map((e) => e.hash));
  });
});

describe("MC-11 Part 1: secrets removed on decoded values", () => {
  it("finds the split key whole inside a JSON string value, keeping ids, keys and the other lines byte for byte", () => {
    const line = JSON.stringify({ uuid: "5d1c7e2a-0b4f-4c1e-9d55-7f3a2b6c8e01", tool_use_id: "toolu_01ABCdef", content: `key: "${SPLIT_SECRET}",` });
    const other = '{"uuid":"u-2",  "text":"nothing here"}';
    const r = redactStructured(`${line}\n${other}\n`);
    expect(r.shape).toBe("jsonl");
    expect(r.findings).toEqual([{ kind: "openai_key", count: 1 }]);
    expect(r.text).not.toContain(REST);
    expect(r.text).not.toContain(FIRST.slice(0, 20));
    const [first, second] = r.text.split("\n");
    expect(JSON.parse(first)).toMatchObject({ uuid: "5d1c7e2a-0b4f-4c1e-9d55-7f3a2b6c8e01", tool_use_id: "toolu_01ABCdef" });
    expect(second).toBe(other);
  });

  it("reads a value with its key, as an assignment would be read", () => {
    const r = redactStructured(JSON.stringify({ env: { DATABASE_PASSWORD: "correct-horse-battery-staple-42" } }));
    expect(r.shape).toBe("json");
    expect(r.findings.map((f) => f.kind)).toEqual(["generic_assignment"]);
    expect(JSON.parse(r.text).env).toHaveProperty("DATABASE_PASSWORD");
  });

  it("leaves text that is not JSON to the text scanner, and changes nothing with nothing found", () => {
    expect(shapeOf("Human: hi")).toBe("text");
    const plain = "Human: hi\nAssistant: hello";
    expect(redactStructured(plain)).toEqual({ ...redactSecrets(plain), shape: "text" });
    const jsonl = '{"a": 1}\n{"b": 2}\n';
    expect(redactStructured(jsonl).text).toBe(jsonl);
  });

  it("prepares a send: a bundle's every entry is redacted and the stored copy holds no secret", () => {
    const prepared = prepareSend(claudeCodeDocument());
    expect(prepared.kind).toBe("ready");
    if (prepared.kind !== "ready") return;
    expect(prepared.bundled).toBe(true);
    expect(prepared.findings).toEqual([{ kind: "openai_key", count: 2 }]); // the Write's content and the Edit's original file
    expect(prepared.stored).not.toContain(REST);
    expect(prepared.entries.map((e) => e.name)).toEqual(["session.jsonl", "subagents/agent-a1f0.jsonl", "subagents/agent-b2e9.jsonl", "tool-results/toolu_t9.txt"]);
    expect(prepared.file.text.startsWith('{"type":"file-history-snapshot"')).toBe(true);
  });
});

// -----------------------------------------------------------------------------
// Parts 2 and 4: Claude Code
// -----------------------------------------------------------------------------

describe("MC-11 Part 2: the Claude Code reader", () => {
  const prepared = prepareSend(claudeCodeDocument());
  if (prepared.kind !== "ready") throw new Error("fixture bundle refused");
  const result = claudeCodeReader.parse(prepared.file, OPTIONS);

  it("routes to the Claude Code reader, ahead of the transcript fallback", () => {
    const routed = intakeRegistry().route(prepared.file)!;
    expect(routed.reader.id).toBe("claude-code");
    expect(INTAKE_READERS.map((r) => r.id)).toEqual(["lovable", "claude", "chatgpt", "claude-code", "codex", "gemini-cli", "atif", "opencode", "opencode-2", "amp", "goose", "kiro", "copilot-cli", "gemini-cli-share", "aider", "claude-code-export", "n8n-execution", "notebook", "n8n", "comfyui", "transcript"]);
    expect(result.outcome).toBe("session");
    expect(result.source_session_id).toBe("5d1c7e2a-0b4f-4c1e-9d55-7f3a2b6c8e01");
  });

  it("makes a step of each message the person sent, and of nothing else", () => {
    expect(result.envelope.events.map((e) => e.payload.text)).toEqual([
      "Write the schema from the audit",
      "Add the migration from v1 files",
      "Commit it",
    ]);
    expect(result.envelope.summary.user_turn_count).toBe(3);
    assertTileRule(result);
  });

  // LP-08: both subagents were started before either one's work, so their places are the calls'.
  it("puts the plan, both subagents with their commands and the first file inside step 1, in the log's order", () => {
    const pieces = piecesOfStep(result, 1);
    expect(pieces.map((n) => [n.type, payload(n).order])).toEqual([["text", 1], ["agent_config", 2], ["command", 4], ["agent_config", 3], ["command", 5], ["code", 6]]);
    const plan = payload(pieces[0]);
    expect(plan.variant).toBe("plan");
    expect(plan.plan).toMatchObject({ kind: "task_list", states_from: "Claude Code's to-do list" });
    expect(plan.plan.items).toEqual([
      { text: "Read the audit", recorded_state: "in_progress" },
      { text: "Write the schema", recorded_state: "pending" },
      { text: "Migrate v1 files", recorded_state: "pending" },
    ]);
    expect([payload(pieces[2]).command, payload(pieces[2]).subagent]).toEqual(["ls test/fixtures", "a1f0"]);
    expect([payload(pieces[4]).command, payload(pieces[4]).subagent]).toEqual(["grep -rn version test/fixtures", "b2e9"]);
    // RT-06: each subagent transcript is a subagent node, with its own model and messages.
    expect(pieces[1].title).toBe("Survey fixtures");
    expect(payload(pieces[1])).toMatchObject({ subagent: true, agent_id: "a1f0", model: "claude-haiku-4-5", system_prompt: "List the v1 fixtures", messages: 3 });
    expect(payload(pieces[1])).not.toHaveProperty("started_by");
    expect(payload(pieces[3])).toMatchObject({ subagent: true, agent_id: "b2e9" });
    expect(payload(pieces[5])).toMatchObject({ filename: "src/config/schema.ts", language: "ts" });
    expect(payload(pieces[5]).completeness).toEqual({ secrets_removed: [{ kind: "openai_key", count: 1 }] });
  });

  it("step 2 runs three commands and edits two files; the second edit of a path is a version of the first", () => {
    const pieces = piecesOfStep(result, 2);
    const commands = pieces.filter((n) => n.type === "command").map(payload);
    expect(commands.map((c) => c.command)).toEqual(["npx tsc --noEmit", "npx vitest run test/migrate.test.ts", "npx vitest run"]);
    expect(commands[1].end).toEqual({ kind: "exit", code: 1 });
    expect(commands[1].completeness).toEqual({ cut_by_source: { lines: 120 } });
    expect(commands[0].end).toEqual({ kind: "not_recorded" }); // Claude Code does not record a zero exit
    // The spilled output is read from the bundle's own tool-results entry.
    expect(commands[2].output.text).toContain("Tests  4 passed");
    const code = pieces.filter((n) => n.type === "code");
    expect(code.map((n) => payload(n).filename)).toEqual(["src/config/schema.ts", "src/config/migrate.ts"]);
    const schemaV1 = piecesOfStep(result, 1).find((n) => n.type === "code")!;
    expect(payload(code[0]).based_on_local).toBe(schemaV1.local_id);
    // The edit applied exactly to the recorded file before it, so the whole file is known.
    expect(payload(code[0]).source).toContain("migrate: true,");
    expect(payload(code[0]).completeness?.unknown).toBeUndefined();
    // The revised to-do list links to the first.
    const revised = pieces.find((n) => n.type === "text")!;
    expect(payload(revised).plan.revision_of_local).toBe(piecesOfStep(result, 1)[0].local_id);
    expect(payload(revised).plan.items.map((i: { recorded_state: string }) => i.recorded_state)).toEqual(["completed", "completed", "completed"]);
  });

  it("an interrupted command says so", () => {
    const [commit] = piecesOfStep(result, 3);
    expect(payload(commit)).toMatchObject({ command: "git commit -am 'schema and migration'", end: { kind: "interrupted" } });
  });

  it("records model, folder, branch, version, permission mode and the compaction as session events", () => {
    const events = result.envelope.session_events!;
    expect(events.filter((e) => e.kind === "model").map((e) => e.value)).toEqual(["claude-opus-4-7", "claude-sonnet-4-6"]);
    expect(events.find((e) => e.kind === "cwd")?.value).toBe("cli-config");
    expect(events.find((e) => e.kind === "version")?.value).toBe("2.1.353");
    expect(events.filter((e) => e.kind === "compaction")).toHaveLength(1);
    // The model changed at step 2's turn, not at the start.
    const change = events.filter((e) => e.kind === "model")[1];
    expect(change.turn).toBe(result.envelope.events[1].source_ref.index);
  });

  it("reports its losses and recognition in its own words, never the source's", () => {
    expect(lossesOf(result)).toEqual(EXPECTED["claude-code-2.1.353"].losses);
    expect(result.reading!.missing_references).toEqual([]);
    const said = JSON.stringify(result.reading);
    for (const phrase of ["Write the schema", "npx", "schema.ts", "Survey"]) expect(said).not.toContain(phrase);
    expect(result.reader.provenance.map((p) => p.identifier)).toContain("Claude Code 2.1.353");
  });

  it("a subagent or spilled output the bundle does not hold is a missing reference, never fetched", () => {
    const main = readFileSync(join(FIXTURES, "claude-code-2.1.353", "session.jsonl"), "utf8");
    const alone = claudeCodeReader.parse(intakeFile(withSecret(main)), OPTIONS);
    expect(lossesOf(alone)).toMatchObject({ subagent_log_not_supplied: 2, spilled_output_not_supplied: 1 });
    expect(alone.reading!.missing_references).toEqual([
      "2 subagent logs named in the session but not in the bundle.",
      "1 spilled output named in the session but not in the bundle.",
    ]);
    expect(alone.envelope.events).toHaveLength(3);
  });

  it("the stream-json profile skips partial events, never makes a tool result a prompt, and leaves unplaced work on the session", () => {
    const stream = claudeCodeReader.parse(intakeFile(fixture("claude-code-stream-2.1.353.jsonl")), OPTIONS);
    expect(stream.envelope.summary.detected_format).toBe("claude_code_stream");
    expect(stream.envelope.events).toHaveLength(0);
    expect(stream.envelope.nodes).toHaveLength(1); // the complete message, read once
    expect(stream.envelope.nodes[0].source_ref.index).toBe(0);
    expect(payload(stream.envelope.nodes[0])).toMatchObject({ order: null, end: { kind: "exit", code: 2 } });
    expect(lossesOf(stream)).toEqual(EXPECTED["claude-code-stream-2.1.353.jsonl"].losses);
    expect(stream.reading!.grouping_doubts[0]).toContain("Producing step not recorded");
  });
});

// -----------------------------------------------------------------------------
// Parts 3 and 4: Codex
// -----------------------------------------------------------------------------

describe("MC-11 Part 3: the Codex reader", () => {
  const result = codexReader.parse(intakeFile(fixture("codex-0.163.0.jsonl")), OPTIONS);

  it("routes to the Codex reader and reads the session id from session_meta", () => {
    expect(intakeRegistry().route(intakeFile(fixture("codex-0.163.0.jsonl")))!.reader.id).toBe("codex");
    expect(result.outcome).toBe("session");
    expect(result.source_session_id).toBe("0199a2b3-c4d5-7e6f-8a9b-0c1d2e3f4a5b");
  });

  it("steps come from user_message events; injected context, turn_context and the user-role duplicate are not steps", () => {
    expect(result.envelope.events.map((e) => e.payload.text)).toEqual(["Write the send workflow and test it", "Revise the plan and run it again"]);
    assertTileRule(result);
  });

  it("step 1: the plan, three commands joined by call_id, and two files from one patch", () => {
    const pieces = piecesOfStep(result, 1).map(payload);
    expect(piecesOfStep(result, 1).map((n) => n.type)).toEqual(["text", "command", "code", "code", "command", "command"]);
    expect(pieces[0].plan).toMatchObject({ kind: "task_list", states_from: "Codex's plan (update_plan)" });
    expect(pieces[1]).toMatchObject({ command: "npm test", shell: "bash", where: "project root", end: { kind: "exit", code: 1 }, duration_ms: 2400, completeness: { cut_by_source: { lines: 40 } } });
    expect(pieces[2]).toMatchObject({ filename: "src/send.ts", completeness: { unknown: true } });
    expect(pieces[2].patch).toContain("+const audience = process.env.AUDIENCE;");
    expect(pieces[3]).toMatchObject({ filename: "src/cover.ts", source: "export const cover = 'cover-142.png';" });
    expect(pieces[4]).toMatchObject({ command: "npm run lint", where: "packages/web", end: { kind: "exit", code: 0 }, duration_ms: 1500 });
    expect(pieces[5]).toMatchObject({ command: "npx tsc --noEmit", end: { kind: "exit", code: 0 }, duration_ms: 3100 });
  });

  it("step 2: the revised plan links to the first, and the aborted turn's command is interrupted", () => {
    const [plan, test] = piecesOfStep(result, 2);
    expect(payload(plan).plan.revision_of_local).toBe(piecesOfStep(result, 1)[0].local_id);
    expect(payload(test)).toMatchObject({ command: "npm test", end: { kind: "interrupted" } });
  });

  it("turn_context is a session event per turn: model, effort, approval, sandbox; a compaction is kept", () => {
    const events = result.envelope.session_events!;
    expect(events.filter((e) => e.kind === "model").map((e) => e.value)).toEqual(["gpt-5.3-codex", "gpt-5.3-codex-mini"]);
    expect(events.filter((e) => e.kind === "effort").map((e) => e.value)).toEqual(["high", "medium"]);
    expect(events.find((e) => e.kind === "approval")?.value).toBe("on-request");
    expect(events.find((e) => e.kind === "sandbox")?.value).toBe("workspace-write");
    expect(events.filter((e) => e.kind === "compaction")).toHaveLength(1);
    expect(events.filter((e) => e.kind === "version")).toHaveLength(1); // the resume repeats it; kept once
  });

  it("keeps incomplete content as missing and counts unknown tags", () => {
    expect(lossesOf(result)).toEqual(EXPECTED["codex-0.163.0.jsonl"].losses);
    expect(result.reading!.missing_references).toEqual(["1 message block is kept by the rollout as missing."]);
  });

  it("reads the earlier rollout form as its own profile", () => {
    const legacy = codexReader.parse(intakeFile(fixture("codex-legacy-2025.jsonl")), OPTIONS);
    expect(legacy.envelope.summary.detected_format).toBe("codex_rollout_legacy");
    expect(legacy.source_session_id).toBe("legacy-0001");
    expect(legacy.envelope.events.map((e) => e.payload.text)).toEqual(["Add a retry to the fetch"]);
    expect(legacy.envelope.nodes.map(payload)).toMatchObject([{ command: "npm test", end: { kind: "exit", code: 0 }, duration_ms: 800 }]);
    expect(lossesOf(legacy)).toEqual(EXPECTED["codex-legacy-2025.jsonl"].losses);
    assertTileRule(legacy);
  });

  it("the two readers never claim each other's files", () => {
    expect(claudeCodeReader.detect(intakeFile(fixture("codex-0.163.0.jsonl"))).confidence).toBe(0);
    expect(codexReader.detect(intakeFile(fixture("claude-code-stream-2.1.353.jsonl"))).confidence).toBe(0);
    const prepared = prepareSend(claudeCodeDocument());
    if (prepared.kind === "ready") expect(codexReader.detect(prepared.file).confidence).toBe(0);
  });
});

// -----------------------------------------------------------------------------
// Part 4: kinds the registry does not hold yet
// -----------------------------------------------------------------------------

describe("MC-11 Part 4: pieces wait for their kind", () => {
  it("holds command and text nodes back until the registry has them, and counts them", () => {
    const result = codexReader.parse(intakeFile(fixture("codex-0.163.0.jsonl")), OPTIONS);
    const reading = { known_losses: [], recognition: [], missing_references: [], grouping_doubts: [] };
    const held = holdUnregistered(result.envelope, new Set(), reading);
    expect(held.nodes.map((n) => n.type)).toEqual(["code", "code"]);
    expect(held.summary.node_count).toBe(2);
    expect(reading.known_losses).toEqual([{ code: "piece_kind_not_live", count: 6 }]);
    const live = holdUnregistered(result.envelope, new Set(["command", "text"]), { ...reading, known_losses: [] });
    expect(live).toBe(result.envelope);
  });
});

describe("MC-11 Part 5: fixtures", () => {
  it("every fixture is listed with its producer version and expected losses", () => {
    const listed = Object.keys(EXPECTED).sort();
    const onDisk = readdirSync(FIXTURES).filter((n) => /^(claude-code|codex)/.test(n)).sort();
    expect(onDisk).toEqual(listed);
    for (const e of Object.values(EXPECTED)) expect(e.producer_version).toBeTruthy();
    const readme = readFileSync(join(FIXTURES, "README.md"), "utf8");
    for (const name of listed) expect(readme).toContain(name);
  });

  it("no fixture holds a secret", () => {
    for (const name of filesUnder(FIXTURES)) expect(redactSecrets(readFileSync(join(FIXTURES, name), "utf8")).findings, name).toEqual([]);
  });

  it("textBundle names a nameless string", () => {
    expect(textBundle("x").selected).toEqual(["source.txt"]);
  });
});
