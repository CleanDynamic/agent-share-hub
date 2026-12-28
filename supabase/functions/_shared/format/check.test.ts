// =============================================================================
// openbuilds-build: checkBuild tests (MC-04)
// =============================================================================
// Run with:
//   deno test supabase/functions/_shared/format/
//
// The fake key here is BUILT AT RUN TIME from pieces, as the redact tests do,
// so no line of this file carries a string shaped like a real credential.
// =============================================================================

import { assert, assertEquals } from "jsr:@std/assert@^1.0.0";

import { checkBuild, FORMAT_FILES, FORMAT_SCHEMA, MAX_COMPOSED_CHARS, PIECE_KINDS, STEP_KINDS, VALUE_SOURCES } from "./index.ts";
import { KNOWN_KEYWORDS, keywordsIn, type Schema } from "./validate.ts";
import { resolveClassification } from "./check.ts";
import { MAX_RAW_TEXT_CHARS } from "../intake/parsers/transcript.ts";

// deno-lint-ignore no-explicit-any -- the tests reach into example documents by their known shape.
type Doc = Record<string, any>;
const example = (name: "iht" | "n8n"): Doc => JSON.parse(FORMAT_FILES[`examples/${name}.json`]);
const codes = (findings: { code: string }[]) => findings.map((f) => f.code);
const stepsOf = (doc: Doc) => doc.sessions.flatMap((s: Doc) => s.steps as Doc[]);
const step = (doc: Doc, key: string): Doc => stepsOf(doc).find((s: Doc) => s.key === key);

/** A fake Anthropic key, assembled here so the source never holds one whole. */
const FAKE_KEY = ["sk", "ant", "api03", "Zq7Xw2Lm9Pt4Rv8Ks1Nb6Hc3Jd5Fg0Ya2Ue7Wi4Oo9"].join("-");
const MARKER = "CANARY-7f3e-do-not-echo";

// ---- the examples ------------------------------------------------------------

Deno.test("MC-04: both examples pass the checker with no errors", () => {
  for (const name of ["iht", "n8n"] as const) {
    const result = checkBuild(example(name));
    assertEquals(result.errors, [], name);
    assertEquals(result.secrets, [], name);
    assert(result.size.chars < MAX_COMPOSED_CHARS, name);
  }
});

Deno.test("MC-04: the iht example holds a plan, code and three commands inside one step", () => {
  const engine = step(example("iht"), "engine-1");
  const kinds = engine.pieces.map((p: Doc) => p.kind);
  assertEquals(kinds.filter((k: string) => k === "command").length, 3);
  assert(kinds.includes("code"));
  const plan = engine.pieces.find((p: Doc) => p.kind === "text");
  assertEquals(plan.text.variant, "plan");
  assert(plan.text.plan.items.every((i: Doc) => typeof i.recorded_state === "string"));
  // Commands in the order the session recorded.
  const orders = engine.pieces.filter((p: Doc) => p.kind === "command").map((p: Doc) => p.order);
  assertEquals(orders, [...orders].sort((a, b) => a - b));
  // And the check after it lists one of them.
  assertEquals(step(example("iht"), "engine-2").tried_with, ["engine-1.6"]);
});

Deno.test("MC-04: the n8n example holds a Workflow inside the step it came back with", () => {
  const doc = example("n8n");
  const made = step(doc, "workflow-1").pieces.find((p: Doc) => p.workflow);
  assertEquals(made.kind, "file");
  assertEquals(made.role, "came_back");
  assertEquals(made.workflow.platform, "n8n");
  assert(!stepsOf(doc).some((s: Doc) => s.kind === "file" || s.kind === "workflow"), "the workflow is not a step of its own");
  // Used later by a link, never copied.
  assert(doc.links.some((l: Doc) => l.from === made.key && l.to === "n8n-1"));
});

Deno.test("MC-04: the iht example counts its values by source, and reports its rebuilt prompt and unplaced pieces as gaps", () => {
  const { counts, gaps } = checkBuild(example("iht"));
  assertEquals(counts.by_source.rebuilt, 1);
  assertEquals(Object.keys(counts.by_source), [...VALUE_SOURCES]);
  assertEquals(Object.values(counts.by_source).reduce((a, b) => a + b, 0), counts.values);
  assertEquals(counts.commands, 3);
  assert(codes(gaps).includes("rebuilt"));
  assertEquals(codes(gaps).filter((c) => c === "producing_step_not_recorded").length, 2);
  assertEquals(codes(gaps).filter((c) => c === "declared").length, 2);
});

// ---- the broken document -----------------------------------------------------

/** The iht example with a missing link, a rebuilt prompt claiming a source, an unknown kind and a fake key. */
function broken(): Doc {
  const doc = example("iht");
  doc.links.push({ from: "engine-1.3", to: "engine-99" });
  step(doc, "edges-1").text = { value: "Find the edge cases", source: "rebuilt", source_ref: { source_id: "src-edges-cursor", entry: "chat.json" } };
  step(doc, "gifts-1").pieces[0].kind = "spreadsheet";
  step(doc, "rules-1").fields.response = { value: `Use ${FAKE_KEY} for the API. ${MARKER}`, source: "ai_written" };
  return doc;
}

Deno.test("MC-04: a document with a missing link, a rebuilt prompt, an unknown kind and a fake key fails with the expected codes", () => {
  const result = checkBuild(broken());
  const found = codes(result.errors);
  for (const code of ["missing_link", "rebuilt_with_source_ref", "unknown_kind", "secret_in_document"]) assert(found.includes(code), `${code} in ${found}`);
  assertEquals(result.secrets, [{ kind: "anthropic_key", count: 1 }]);
  assert(codes(result.gaps).filter((c) => c === "rebuilt").length >= 2, "the rebuilt prompt is a gap too");
  // A path an error already names is not repeated by the schema.
  const unknown = result.errors.find((e) => e.code === "unknown_kind")!;
  assertEquals(result.errors.filter((e) => e.path === unknown.path).length, 1);
});

Deno.test("MC-04: the checker never echoes a matched secret, a marker, or any text from the document", () => {
  const doc = broken();
  doc.links.push({ from: FAKE_KEY.slice(0, 20), to: MARKER });
  doc.sessions[0][`${MARKER}-name`] = { value: MARKER, source: "quoted" };
  const said = JSON.stringify(checkBuild(doc));
  for (const piece of [FAKE_KEY, FAKE_KEY.slice(0, 12), FAKE_KEY.slice(-12), MARKER, "Find the edge cases", "engine-99", "spreadsheet"]) {
    assert(!said.includes(piece), `the result carries ${piece.slice(0, 6)}…`);
  }
  // And it is the same for the JSON text.
  assert(!JSON.stringify(checkBuild(JSON.stringify(doc))).includes(MARKER));
});

// ---- each rule ---------------------------------------------------------------

Deno.test("MC-04: an output written as a step of its own is an error", () => {
  for (const kind of ["code", "file", "plan", "workflow", "text"]) {
    const doc = example("n8n");
    doc.sessions[1].steps.push({ key: "extra", kind, pieces: [] });
    assert(codes(checkBuild(doc).errors).includes("output_as_step"), kind);
  }
});

Deno.test("MC-04: a command run by the harness written as a step is an error; one the builder ran is a manual step", () => {
  const asStep = example("n8n");
  asStep.sessions[1].steps.push({ key: "extra", kind: "command", command: { text: { value: "npm test", source: "from_conversation" }, requested_by: "harness" }, pieces: [] });
  assert(codes(checkBuild(asStep).errors).includes("harness_command_as_step"));

  const asManual = example("n8n");
  asManual.sessions[1].steps.push({ key: "extra", kind: "manual", command: { text: { value: "npm test", source: "from_conversation" }, requested_by: "harness" }, pieces: [] });
  assert(codes(checkBuild(asManual).errors).includes("harness_command_as_step"));

  const byHand = example("n8n");
  byHand.sessions[1].steps.push({ key: "extra", kind: "manual", text: { value: "Ran the tests", source: "from_conversation" }, command: { text: { value: "npm test", source: "from_conversation" }, requested_by: "builder" }, pieces: [] });
  assertEquals(checkBuild(byHand).errors, []);
});

Deno.test("MC-04: an input that copies a piece instead of linking to it is an error", () => {
  const doc = example("n8n");
  const copy = structuredClone(doc.sessions[1].steps[0].pieces[0]);
  doc.sessions[2].steps[0].pieces.push({ ...copy, key: "n8n-1.1", role: "sent", order: 1 });
  assert(codes(checkBuild(doc).errors).includes("input_copies_piece"));
});

Deno.test("MC-04: required sections missing are errors; a wrong format or version is refused", () => {
  const doc = example("n8n");
  delete doc.title;
  doc.sessions = [];
  doc.version = 2;
  const found = codes(checkBuild(doc).errors);
  assertEquals(found.filter((c) => c === "missing_section").length, 2);
  assert(found.includes("unsupported_version"));
  assert(codes(checkBuild({ ...example("n8n"), format: "something-else" }).errors).includes("wrong_format"));
  assertEquals(codes(checkBuild("not json {").errors), ["not_json"]);
  assertEquals(codes(checkBuild([1, 2]).errors), ["not_an_object"]);
});

Deno.test("MC-04: a quoted value with no source_ref, and a duplicate key, are errors", () => {
  const doc = example("n8n");
  doc.title = { value: "Invoices to Sheets", source: "quoted" };
  doc.sessions[2].steps[1].key = "n8n-1";
  const found = codes(checkBuild(doc).errors);
  assert(found.includes("no_source_ref"));
  assert(found.includes("duplicate_key"));
});

Deno.test("MC-04: the gaps it sees: no recorded order, no producing step, no result link, no prompt, an empty setup", () => {
  const doc = example("iht");
  step(doc, "engine-1").pieces[4].order = null;
  delete doc.result;
  delete step(doc, "edges-1").text;
  doc.sessions[3].setup = [];
  const result = checkBuild(doc);
  assertEquals(result.errors, []);
  for (const code of ["order_not_recorded", "producing_step_not_recorded", "no_result_link", "step_without_prompt", "empty_setup", "declared"]) {
    assert(codes(result.gaps).includes(code), code);
  }
});

Deno.test("MC-04: a link inside a workflow names that workflow's own nodes; tried_with names a command", () => {
  const doc = example("n8n");
  doc.sessions[1].steps[0].pieces[0].workflow.edges.push({ from: "n5", to: "n9" });
  doc.sessions[2].steps[1].tried_with = ["workflow-1.1"];
  assertEquals(codes(checkBuild(doc).errors), ["missing_link", "missing_link"]);
});

Deno.test("MC-04: size is measured against the composed document limit", () => {
  const doc = example("n8n");
  doc.description = { value: "x".repeat(MAX_COMPOSED_CHARS), source: "ai_written" };
  const result = checkBuild(doc);
  assert(result.size.chars > MAX_COMPOSED_CHARS);
  assert(codes(result.errors).includes("too_large"));
});

Deno.test("MC-04: checkBuild never changes the document it is given", () => {
  const doc = broken();
  const before = JSON.stringify(doc);
  checkBuild(doc);
  assertEquals(JSON.stringify(doc), before);
});

// ---- the schema --------------------------------------------------------------

Deno.test("MC-04: the schema uses only keywords the validator reads", () => {
  const unread = [...keywordsIn(FORMAT_SCHEMA as Schema)].filter((k) => !KNOWN_KEYWORDS.has(k));
  assertEquals(unread, []);
});

Deno.test("MC-04: the schema is 2020-12, openbuilds-build v1, and names the kinds the checker knows", () => {
  const schema = FORMAT_SCHEMA as Doc;
  assertEquals(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assertEquals(schema.properties.format.const, "openbuilds-build");
  assertEquals(schema.properties.version.const, 1);
  assertEquals(schema.$defs.Step.properties.kind.enum, [...STEP_KINDS]);
  assertEquals(schema.$defs.Piece.properties.kind.enum, [...PIECE_KINDS]);
  assertEquals(schema.$defs.Source.enum, [...VALUE_SOURCES]);
});

// ---- classification: ids stored, labels accepted ----------------------------

const v = (value: string) => ({ value, source: "ai_written" });

Deno.test("MC-04: the examples write classification as ids, every one known", () => {
  for (const name of ["iht", "n8n"] as const) {
    const { classification, gaps } = checkBuild(example(name));
    assertEquals(classification.labels_converted, 0, name);
    assert(!gaps.some((g) => g.code.startsWith("classification_")), name);
    const doc = example(name);
    assertEquals(classification.stack, doc.classification.stack.map((x: Doc) => x.value), name);
    assertEquals(classification.autonomy, doc.classification.autonomy.value, name);
  }
});

Deno.test("MC-04: a label is accepted and turned into its id, in any letter case", () => {
  const doc = example("n8n");
  doc.classification = { built: [v("automation workflow")], method: [v("Automation platform")], autonomy: v("FULLY AUTONOMOUS"), stack: [v("n8n"), v("Google Sheets"), v("applications.gmail")] };
  const { classification, gaps, errors } = checkBuild(doc);
  assertEquals(errors, []);
  assertEquals(classification, { built: ["automation-workflow"], method: ["automation-platform"], autonomy: "fully-autonomous", stack: ["applications.n8n", "applications.google-sheets", "applications.gmail"], labels_converted: 5 });
  assert(!gaps.some((g) => g.code.startsWith("classification_")));
});

Deno.test("MC-04: a label that matches nothing, or more than one value, is a gap, and is left out of the ids", () => {
  const doc = example("n8n");
  doc.classification = { stack: [v("Claude"), v(`Microsoft 365 ${MARKER}`), v("applications.n8n")] };
  const result = checkBuild(doc);
  assertEquals(result.classification.stack, ["applications.n8n"]);
  const ambiguous = result.gaps.find((g) => g.code === "classification_ambiguous")!;
  assertEquals(ambiguous.path, "/classification/stack/0");
  assert(ambiguous.message.includes("ai-applications.claude") && ambiguous.message.includes("models.claude"), "names the ids to choose from");
  assertEquals(result.gaps.find((g) => g.code === "classification_unmatched")?.path, "/classification/stack/1");
  assert(!JSON.stringify(result).includes(MARKER), "never repeats what was written");
  assertEquals(resolveClassification("stack", "ai-applications.claude"), { id: "ai-applications.claude", fromLabel: false });
});

Deno.test("MC-04: the composed document limit is the intake's own, 400,000 characters", () => {
  assertEquals(MAX_COMPOSED_CHARS, MAX_RAW_TEXT_CHARS);
  assertEquals(MAX_COMPOSED_CHARS, 400_000);
});

Deno.test("LP-07: a link that says how the work fits together names parts the document holds, and a group says where it joined", () => {
  const doc = example("iht");
  const [a, b] = doc.sessions.map((s: Doc) => s.key);
  const step = stepsOf(doc)[0].key;
  const beside = (more: Doc = {}) => ({ id: "l1", kind: "parallel", parts: [{ type: "session", key: a }, { type: "session", key: b }], source: "session", intent: "recorded", ...more });
  const at = doc.links.length;
  const checked = (...links: Doc[]) => checkBuild({ ...doc, links: [...doc.links, ...links] });

  const joined = checked(beside({ joined_in: step }));
  assertEquals(joined.errors, []);
  assert(!codes(joined.gaps).includes("no_join"));
  for (const link of [beside(), beside({ joined_in: "not_recorded" })]) {
    const open = checked(link);
    assertEquals(open.errors, []);
    assertEquals(open.gaps.filter((g) => g.code === "no_join").map((g) => g.path), [`/links/${at}`]);
  }
  // Work that stayed separate has no join to miss, and nor does a loop.
  assert(!codes(checked(beside({ joined_in: "not_applicable" })).gaps).includes("no_join"));
  assert(!codes(checked({ id: "l2", kind: "repeats", parts: [{ type: "step", node: step }], source: "session", intent: "recorded" }).gaps).includes("no_join"));

  const missing = checked(beside({ parts: [{ type: "session", key: MARKER }, { type: "step", node: MARKER }], joined_in: MARKER, definition: { node: MARKER } }));
  assertEquals(missing.errors.filter((e) => e.code === "missing_link").map((e) => e.path), [`/links/${at}/parts/0/key`, `/links/${at}/parts/1/node`, `/links/${at}/definition/node`, `/links/${at}/joined_in`]);
  assert(!JSON.stringify(missing).includes(MARKER), "never repeats what was written");
  assertEquals(checked(beside(), beside()).errors.map((e) => e.path), [`/links/${at + 1}/id`]);
});

// ---- RE-01: a build made from its output -------------------------------------

const made = (): Doc => JSON.parse(FORMAT_FILES["examples/from-output.json"]);
const written = (value: string) => ({ value, source: "written_from_output" });

Deno.test("RE-01: the example made from an output passes, with only the gaps it lists and no result link", () => {
  const result = checkBuild(made());
  assertEquals(result.errors, []);
  assertEquals(result.secrets, []);
  assertEquals(codes(result.gaps), ["declared", "declared", "no_result_link"]);
  assertEquals([result.counts.written_prompts, result.counts.quoted_prompts, result.counts.by_source.rebuilt], [6, 0, 0]);
});

Deno.test("RE-01: the examples made as it happened are checked as they were", () => {
  // The counts from before the sixth source, on main at e8918dd9.
  const was = { iht: { quoted: 7, errors: 0 }, n8n: { quoted: 2, errors: 0 } };
  for (const name of ["iht", "n8n"] as const) {
    const plain = checkBuild(example(name));
    assertEquals([plain.counts.quoted_prompts, plain.errors.length, plain.counts.written_prompts], [was[name].quoted, was[name].errors, 0], name);
    assertEquals(plain.counts.by_source.written_from_output, 0);
    // Saying so changes nothing, and none of the from_output rules is read.
    assertEquals({ ...checkBuild({ ...example(name), approach: "as_it_happened" }), size: null }, { ...plain, size: null }, name);
  }
});

/** One way to break each rule, on the example. The code is found once, where the path says. */
const BREAKS: [code: string, kind: "errors" | "gaps", path: string, breakIt: (doc: Doc) => void][] = [
  ["no_output", "errors", "", (d) => delete d.result],
  ["no_output", "errors", "/result/summary", (d) => (d.result.summary.value = " ")],
  ["piece_without_step", "errors", "/sessions/0/pieces/0", (d) => (d.sessions[0].pieces = [{ key: "loose", kind: "code", role: "came_back", order: null, producing_step: "not_recorded", fields: { code: { value: "let a = 1;", source: "ai_written" } } }])],
  ["code_without_prompt", "errors", "/sessions/2/steps/1/text", (d) => {
    const s = step(d, "page-2");
    delete s.text;
    s.pieces = [{ key: "alone", kind: "code", role: "came_back", order: 1, fields: { code: { value: "let a = 1;", source: "ai_written" } } }];
  }],
  ["unlabelled_variable", "errors", "/sessions/1/steps/0/text", (d) => delete step(d, "sheet-1").fields.variables],
  ["unlabelled_variable", "errors", "/sessions/1/steps/0/text", (d) => (step(d, "sheet-1").fields.variables = [written("month end:")])],
  ["written_from_output_misplaced", "errors", "/title", (d) => (d.title.source = "written_from_output")],
  ["written_from_output_misplaced", "errors", "/sessions/0/steps/1/pieces/0/fields/model", (d) => (step(d, "reader-2").pieces[0].fields.model = written("A model"))],
  ["written_with_source_ref", "errors", "/sessions/0/steps/2/text", (d) => (step(d, "reader-3").text.source_ref = { source_id: "s", entry: "README.md" })],
  ["prompt_holds_code", "gaps", "/sessions/2/steps/1/text", (d) => {
    const lines = ["let one = 1;", "let two = 2;", "let three = 3;", "let four = 4;", "let five = 5;"];
    const s = step(d, "page-2");
    s.text.value = `Use this:\n\n${lines.join("\n\n")}`;
    s.pieces = [{ key: "again", kind: "code", role: "came_back", order: 1, fields: { code: { value: `// top\n  ${lines.join("\n  ")}`, source: "ai_written" } } }];
  }],
  ["no_response", "gaps", "/sessions/0/steps/2", (d) => delete step(d, "reader-3").fields.response],
  ["agent_incomplete", "gaps", "/sessions/0/steps/1/pieces/0", (d) => delete step(d, "reader-2").pieces[0].fields.tools],
  ["no_check", "gaps", "/parts/2", (d) => d.sessions[2].steps.pop()],
  ["check_without_result", "gaps", "/sessions/0/steps/3", (d) => (step(d, "reader-4").fields = {})],
];

Deno.test("RE-01: each code is found once, in a document that breaks its rule, and in no other example", () => {
  for (const [code, kind, path, breakIt] of BREAKS) {
    const doc = made();
    breakIt(doc);
    const result = checkBuild(doc);
    assertEquals(result[kind].filter((f) => f.code === code).map((f) => f.path), [path], code);
    if (kind === "gaps") assertEquals(result.errors, [], code);
    for (const other of [made(), example("iht"), example("n8n")]) {
      const clean = checkBuild(other);
      assert(![...codes(clean.errors), ...codes(clean.gaps)].includes(code), code);
    }
  }
});

Deno.test("RE-01: a document with no parts needs one Check somewhere", () => {
  const doc = made();
  delete doc.parts;
  assert(!codes(checkBuild(doc).gaps).includes("no_check"));
  for (const session of doc.sessions) session.steps = session.steps.filter((s: Doc) => s.kind !== "check");
  assertEquals(checkBuild(doc).gaps.filter((g) => g.code === "no_check").map((g) => g.path), [""]);
});

Deno.test("RE-01: what an agent, a system prompt or a decision is told may be written; {name} in a code prompt is code", () => {
  const doc = made();
  const [agent, decision] = step(doc, "reader-2").pieces;
  agent.fields.instructions = written("Read one invoice.");
  decision.fields.questions = [written("Which category?")];
  step(doc, "page-2").pieces = [{ key: "rules", kind: "system_prompt", role: "sent", order: 1, fields: { text: written("Be brief.") } }];
  step(doc, "page-2").kind = "code_prompt";
  step(doc, "page-2").text.value = "const f = ({ row }) => row;";
  assertEquals(checkBuild(doc).errors, []);
});

Deno.test("RE-01: a prompt written from the output is refused in a build made as it happened", () => {
  const doc = example("n8n");
  stepsOf(doc)[0].text = written("Pull the fields out.");
  const found = checkBuild(doc).errors;
  assertEquals(codes(found), ["written_from_output_misplaced"]);
  assertEquals(checkBuild({ ...doc, approach: "from_output" }).errors.filter((e) => e.code === "written_from_output_misplaced"), []);
});

Deno.test("RE-01: no message repeats the document's text", () => {
  const doc = made();
  for (const [, , , breakIt] of BREAKS.filter(([code]) => !["no_output", "no_check", "code_without_prompt"].includes(code))) breakIt(doc);
  step(doc, "sheet-1").text.value = `Use {${MARKER}}`;
  doc.approach = "from_output";
  const said = JSON.stringify(checkBuild(doc));
  for (const text of [MARKER, "let one", "README.md", "month end", "d-001"]) assert(!said.includes(text), text);
});
