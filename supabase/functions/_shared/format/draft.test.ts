// MC-06: a checked document as the composer's rows. Run with:
//   deno test --allow-read supabase/functions/_shared/format/
import { assert, assertEquals } from "jsr:@std/assert@^1.0.0";

import { checkBuild } from "./check.ts";
import { draftOf, patchesOf, redactDocument } from "./draft.ts";
import { FORMAT_FILES } from "./files.ts";

const iht = () => JSON.parse(FORMAT_FILES["examples/iht.json"]);
const n8n = () => JSON.parse(FORMAT_FILES["examples/n8n.json"]);
const FAKE_KEY = "sk-" + "proj-" + "abc123FAKE".repeat(4);

/** The fixture mc06-composed-drafts.sql writes from: draftOf's rows of the iht example, with today's registry. */
export function ihtRows() {
  const doc = iht();
  const check = checkBuild(doc);
  return { rows: { ...draftOf(doc, (t) => TODAY.has(t)), secrets_removed: [] }, check: { errors: check.errors, counts: check.counts, classification: check.classification } };
}

/** The node types the live registry holds today: no command, no text (the TR series adds them). */
const TODAY = new Set(["prompt", "manual_step", "eval_run", "code", "document", "integration", "agent_config", "team", "decision", "system_prompt", "dataset", "retrieval_config", "repo", "result"]);

Deno.test("the iht example: one session row per session, its steps in order, each piece inside the step that made it", () => {
  const doc = iht();
  assertEquals(checkBuild(doc).errors, []);
  const rows = draftOf(doc, (t) => TODAY.has(t));
  assertEquals(rows.title, "Inheritance tax desk calculator");
  assertEquals(rows.sessions.map((s) => s.key), doc.sessions.map((s: { key: string }) => s.key));
  assertEquals(rows.workstreams.length, doc.parts.length);
  // Every step of the document is a node, of a step type.
  const steps = doc.sessions.flatMap((s: { steps: { key: string }[] }) => s.steps.map((t) => t.key));
  for (const key of steps) {
    const n = rows.nodes.find((x) => x.key === key);
    assert(n, key);
    assert(["prompt", "manual_step", "eval_run"].includes(n.type), `${key} is a step`);
    assertEquals(n.parent, null);
    assertEquals(n.made_by, null);
  }
  // No output is drawn as a step: every piece sits inside its step (nested) or names it.
  for (const s of doc.sessions) {
    for (const t of s.steps) {
      for (const p of t.pieces) {
        const n = rows.nodes.find((x) => x.key === p.key);
        if (!n) {
          assert(rows.skipped.some((k) => k.key === p.key), `${p.key} kept or named as skipped`);
          continue;
        }
        if (p.role === "sent") assertEquals(n.parent, t.key);
        else assertEquals(n.made_by, t.key);
      }
    }
  }
  // Commands and the plan wait for the TR series' node types, and say so.
  assert(rows.skipped.some((k) => k.kind === "command" && k.why === "no_node_type"));
  // The rebuilt prompt is flagged.
  const rebuilt = doc.sessions.flatMap((s: { steps: { key: string; text?: { source: string } }[] }) => s.steps.filter((t) => t.text?.source === "rebuilt").map((t) => t.key));
  assertEquals(rows.rebuilt, rebuilt);
  assertEquals(rebuilt.length, 1);
});

Deno.test("payload keys are the composer's: reply, columns, source, title, system_prompt", () => {
  const rows = draftOf(iht());
  const prompt = rows.nodes.find((n) => n.key === "rules-1");
  assert(typeof prompt?.payload.text === "string");
  assert(typeof prompt?.payload.reply === "string");
  assertEquals(prompt?.values.text.source, "quoted");
  assertEquals(prompt?.payload.session, undefined, "the database writes the session key");
  const file = rows.nodes.find((n) => n.key === "rules-1.1");
  assertEquals(file?.type, "document");
  assertEquals(file?.payload.title, "iht-rules-2026-27.md");
  const dataset = rows.nodes.find((n) => n.key === "data-1.1");
  assertEquals(dataset?.type, "dataset");
  assert(Array.isArray(dataset?.payload.columns));
});

Deno.test("with the TR types live, commands and the plan are stored inside their step", () => {
  const rows = draftOf(iht());
  const commands = rows.nodes.filter((n) => n.type === "command");
  assert(commands.length > 0);
  for (const c of commands) assert(c.made_by || c.parent, "inside a step");
  assertEquals(rows.skipped.filter((k) => k.why === "no_node_type"), []);
});

Deno.test("TR-09: code or a file no step brought back says so, and stays on its session; one a step brought back does not", () => {
  type Piece = { key: string; kind: string; role?: string };
  type Session = { steps: { pieces: Piece[] }[]; pieces?: Piece[] };
  const made = (p: Piece) => ["file", "code"].includes(p.kind) && p.role !== "sent";
  const doc = iht() as { sessions: Session[] };
  const session = doc.sessions.find((s) => s.steps.some((t) => t.pieces.some(made))) as Session;
  const step = session.steps.find((t) => t.pieces.some(made)) as Session["steps"][number];
  const piece = step.pieces.find(made) as Piece;
  const before = draftOf(doc).nodes.find((n) => n.key === piece.key);
  assert(before?.made_by);
  assertEquals(before.payload.unplaced, undefined);
  step.pieces = step.pieces.filter((p) => p !== piece);
  session.pieces = [...(session.pieces ?? []), piece];
  const loose = draftOf(doc).nodes.find((n) => n.key === piece.key);
  assertEquals([loose?.payload.unplaced, loose?.made_by ?? null, loose?.parent ?? null], [true, null, null]);
});

Deno.test("the n8n example: the workflow is a File inside the step it came back with", () => {
  const rows = draftOf(n8n());
  const wf = rows.nodes.find((n) => n.type === "document" && n.payload.workflow);
  assert(wf);
  assert(wf.made_by);
});

Deno.test("links become uses on the node that uses the piece", () => {
  const doc = iht();
  const rows = draftOf(doc);
  for (const link of doc.links) {
    const to = rows.nodes.find((n) => n.key === link.to);
    if (!to || !rows.nodes.some((n) => n.key === link.from)) continue;
    assert(to.uses.some((u) => u.key === link.from), `${link.from} -> ${link.to}`);
  }
});

Deno.test("CN-07: a link from a file a step made is a file use, so its tag and Used in are drawn; from a step it is its output", () => {
  const rows = draftOf(iht());
  let files = 0;
  for (const node of rows.nodes) {
    for (const use of node.uses) {
      const from = rows.nodes.find((n) => n.key === use.key);
      if (!from) continue;
      const madeFile = from.made_by !== null && (from.type === "document" || from.type === "code");
      if (madeFile) files++;
      assertEquals(use.kind === "file", madeFile, `${use.key} -> ${node.key}`);
    }
  }
  assert(files > 0);
});

Deno.test("a fake key in any value, or a property name, is removed before anything is built", () => {
  const doc = iht();
  doc.sessions[0].steps[0].text.value += ` ${FAKE_KEY}`;
  doc.description.value = `OPENAI_API_KEY=${FAKE_KEY}`;
  const { doc: clean, findings } = redactDocument(doc);
  assert(!JSON.stringify(clean).includes(FAKE_KEY));
  assert(findings.length > 0);
  assert(findings.every((f) => Object.keys(f).sort().join() === "count,kind"));
  assertEquals(checkBuild(clean).secrets, []);
  assert(!JSON.stringify(draftOf(clean)).includes(FAKE_KEY));
});

Deno.test("patches: a replacement carries content only; a patch it cannot read refuses", () => {
  const { patches, refused } = patchesOf([
    { op: "replace", key: "rules-1", step: { kind: "prompt", text: { value: "New", source: "quoted", source_ref: { source_id: "s", entry: "e" } } } },
    { op: "remove", key: "rules-1.1" },
    { op: "set_title", value: { value: "A title", source: "ai_written" } },
    { op: "replace", key: "x" },
  ]);
  assertEquals(refused, [3]);
  const first = patches[0];
  assert(first.op === "replace");
  assertEquals(first.type, "prompt");
  assertEquals(first.payload, { text: "New" });
  assertEquals(first.values.text.source, "quoted");
});

Deno.test("supabase/tests/mc06-iht-rows.json is draftOf's rows of the iht example", async () => {
  const path = new URL("../../../tests/mc06-iht-rows.json", import.meta.url);
  if (Deno.env.get("UPDATE_FORMAT")) await Deno.writeTextFile(path, `${JSON.stringify(ihtRows())}\n`);
  assertEquals(JSON.parse(await Deno.readTextFile(path)), ihtRows());
});

Deno.test("LP-07: how the sessions fit together waits as a proposal on the first session, and is no use of a piece", () => {
  const doc = iht();
  const plain = draftOf(doc, () => true);
  assert(plain.sessions.every((s) => !("composed_key" in s.meta) && !("proposed_links" in s.meta)));
  const link = { id: "l1", kind: "parallel", parts: doc.sessions.slice(0, 2).map((s: { key: string }) => ({ type: "session", key: s.key })), joined_in: "not_recorded", source: "session", intent: "recorded" };
  const rows = draftOf({ ...doc, links: [...doc.links, link] }, () => true);
  assertEquals(rows.sessions[0].meta.proposed_links, [{ ...link, found: "composed" }]);
  assertEquals(rows.sessions.map((s) => s.meta.composed_key), doc.sessions.map((s: { key: string }) => s.key));
  assertEquals(rows.nodes, plain.nodes);
});
