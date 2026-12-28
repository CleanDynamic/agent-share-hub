// RE-06: a draft written part by part. Run with:
//   deno test --allow-read supabase/functions/_shared/format/
// The database's half is supabase/tests/re06-drafts-in-stages.sql and supabase/tests/local/re06-stages.ts.
import { assert, assertEquals } from "jsr:@std/assert@^1.0.0";

import { changeDraft, type DraftChange, type DraftChangeIn } from "./change.ts";
import { checkBuild } from "./check.ts";
import { documentOf, type DraftState, pagesOf, type StateNode } from "./document.ts";
import { draftOf } from "./draft.ts";
import { FORMAT_FILES } from "./files.ts";

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the examples as JSON, reached into by path
type Any = any;
const example = (name: "iht" | "n8n" | "from-output"): Any => JSON.parse(FORMAT_FILES[`examples/${name}.json`]);

/** What the database would hold of a document: the key stands in for the uuid. */
function stateOf(doc: Any): DraftState {
  const rows = draftOf(doc);
  const check = checkBuild(doc);
  const id = (key: string) => `id-${key}`;
  const session = (key: string) => `typed-${key}`;
  return {
    build: {
      title: rows.title, outcome: rows.outcome, made_for: rows.made_for, live_url: rows.live_url,
      making: {
        workstreams: rows.workstreams as unknown as Any,
        session_order: rows.sessions.map((s) => session(s.key)),
        sessions_meta: Object.fromEntries(rows.sessions.map((s) => [session(s.key), s.meta])) as Any,
      },
    },
    record: {
      revision: 1, composed_by: "Claude", counts: check.counts as Any, values: rows.values, classification: check.classification as Any, skipped: [], writing: true, taken_over: false,
      gaps: rows.gaps.map((gap) => ({ text: gap.text, node_id: gap.where && id(gap.where) })),
    },
    breakdown_id: null,
    nodes: rows.nodes.map((n): StateNode => ({
      id: id(n.key), parent_id: n.parent && id(n.parent), position: n.position, type: n.type, title: n.title, key: n.key, values: n.values, changed: false,
      payload: {
        ...n.payload,
        ...(n.session && { session: session(n.session) }),
        ...(n.made_by && { made_by: id(n.made_by) }),
        ...(n.setup && { setup: { session: session(n.session as string), kind: n.setup } }),
        ...(n.uses.length > 0 && { uses: n.uses.map((use) => ({ kind: use.kind, node_id: id(use.key) })) }),
        ...(n.tried_with.length > 0 && { tried_with: n.tried_with.map(id) }),
      } as Any,
    })),
    events: rows.events.map((event) => ({ kind: event.kind, text: event.text, node_id: id(event.step) })),
  };
}

const step = (key: string, more: Any = {}): Any => ({
  key, kind: "prompt", text: { value: `Do ${key}`, source: "written_from_output" },
  pieces: [{ key: `${key}.1`, kind: "code", role: "came_back", order: 1, name: { value: "a.ts", source: "ai_written" }, fields: { code: { value: "const a = 1;", source: "ai_written" } } }],
  ...more,
});
const stepsOf = (doc: Any, session: string): string[] => doc.sessions.find((s: Any) => s.key === session).steps.map((s: Any) => s.key);
const op = <K extends DraftChange["op"]>(rows: DraftChange[], name: K) => rows.filter((row) => row.op === name) as Extract<DraftChange, { op: K }>[];

Deno.test("RE-06: a stored draft reads back as the document it was, with no errors", () => {
  for (const name of ["from-output", "iht", "n8n"] as const) {
    const doc = example(name);
    const { document, changed_by_builder } = documentOf(stateOf(doc));
    assertEquals(checkBuild(document).errors, [], name);
    assertEquals(changed_by_builder, []);
    assertEquals((document as Any).sessions.map((s: Any) => s.key), doc.sessions.map((s: Any) => s.key));
    for (const s of doc.sessions) {
      const back = (document as Any).sessions.find((one: Any) => one.key === s.key);
      assertEquals(back.steps.map((t: Any) => [t.key, t.kind, t.text]), s.steps.map((t: Any) => [t.key, t.kind, t.text]), s.key);
    }
  }
});

Deno.test("RE-06: what the builder changed or made is named, and is theirs to have said", () => {
  const state = stateOf(example("from-output"));
  const one = state.nodes.find((n) => n.key === "reader-1") as StateNode;
  one.changed = true;
  one.payload = { ...one.payload, text: "My own words" };
  state.nodes.push({ id: "0000", parent_id: null, position: 900, type: "prompt", title: null, key: null, values: {}, changed: false, payload: { text: "Mine", session: one.payload.session } });
  state.nodes.push({ id: "0001", parent_id: null, position: null, type: "document", title: "Spare", key: null, values: {}, changed: false, payload: {} });
  state.nodes.push({ id: "0002", parent_id: one.id, position: 9, type: "decision", title: "Why", key: null, values: {}, changed: false, payload: { choice: "A" } });
  const { document, changed_by_builder, unsaid } = documentOf(state);
  assertEquals(changed_by_builder, ["reader-1", "n-0000", ...(changed_by_builder.includes("n-0002") ? ["n-0002"] : [])]);
  const read = (document as Any).sessions.flatMap((s: Any) => s.steps).find((s: Any) => s.key === "reader-1");
  assertEquals(read.text, { value: "My own words", source: "from_conversation" });
  assert(unsaid.some((u) => /set aside/.test(u.what)));
});

Deno.test("RE-06: a draft made by hand reads back too, and says it has no record", () => {
  const state = stateOf(example("n8n"));
  state.record = null;
  state.nodes.forEach((n) => (n.key = null));
  const { document, changed_by_builder } = documentOf(state);
  assertEquals((document as Any).sessions.length, example("n8n").sessions.length);
  assertEquals(changed_by_builder.length, state.nodes.length);
});

Deno.test("RE-06: the pages put together by key are the document, and only a long step makes a long page", () => {
  const { document } = documentOf(stateOf(example("iht")));
  const pages = pagesOf(document, 6_000) as Any[];
  assert(pages.length > 2, String(pages.length));
  const whole: Any = { ...pages[0], sessions: [] };
  for (const page of pages) for (const part of page.sessions) {
    let session = whole.sessions.find((s: Any) => s.key === part.key);
    if (!session) whole.sessions.push(session = { ...part, steps: [], ...(part.pieces && { pieces: [] }) });
    for (const one of part.steps) {
      const at = session.steps.find((s: Any) => s.key === one.key);
      if (at) at.pieces.push(...one.pieces);
      else session.steps.push(structuredClone(one));
    }
    if (part.pieces) session.pieces = [...(session.pieces ?? []), ...part.pieces];
  }
  const sorted = (value: Any): Any => Array.isArray(value) ? value.map(sorted) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : value;
  assertEquals(sorted(whole), sorted(document));
});

Deno.test("RE-06: a step added first, in the middle and last goes where it says", () => {
  const doc = example("from-output");
  const [session] = doc.sessions;
  const keys = session.steps.map((s: Any) => s.key);
  const { after, rows, errors, refused } = changeDraft(stateOf(doc), [
    { op: "add_step", into: session.key, after: null, step: step("n-first") },
    { op: "add_step", into: session.key, after: keys[0], step: step("n-middle") },
    { op: "add_step", into: session.key, step: step("n-last") },
  ]);
  assertEquals([errors, refused], [[], []]);
  assertEquals(stepsOf(after, session.key), ["n-first", keys[0], "n-middle", ...keys.slice(1), "n-last"]);
  const added = op(rows, "add_nodes") as Any[];
  assertEquals(added.map((row) => ["after" in row, row.after ?? null]), [[true, null], [true, keys[0]], [false, null]]);
  assertEquals(added[0].session, `typed-${session.key}`);
  assertEquals(added[0].nodes.map((n: Any) => [n.key, n.type, n.made_by]), [["n-first", "prompt", null], ["n-first.1", "code", "n-first"]]);
  assertEquals(op(rows, "record").length, 1);
});

Deno.test("RE-06: each change alone reads as the draft it makes", () => {
  const doc = example("from-output");
  const [a, b] = doc.sessions;
  const one: Record<string, [DraftChangeIn, string, (after: Any) => boolean]> = {
    add_part: [{ op: "add_part", part: { key: "extra", name: { value: "Extra", source: "ai_written" } } }, "add_part", (d) => d.parts.some((p: Any) => p.key === "extra")],
    add_session: [{ op: "add_session", after: a.key, session: { ...b, key: "again", setup: [], pieces: [], steps: [step("again-1")] } }, "add_session", (d) => d.sessions[1].key === "again"],
    add_piece: [{ op: "add_piece", into: a.steps[0].key, piece: step("x").pieces[0] }, "add_nodes", (d) => d.sessions[0].steps[0].pieces.some((p: Any) => p.key === "x.1")],
    move_step: [{ op: "move_step", key: a.steps[1].key, after: null }, "move_step", (d) => d.sessions[0].steps[0].key === a.steps[1].key],
    set_result: [{ op: "set_result", result: { summary: { value: "It works", source: "ai_written" } } }, "set_result", (d) => d.result.summary.value === "It works"],
    set_gaps: [{ op: "set_gaps", gaps: [{ text: { value: "One gap", source: "ai_written" } }] }, "set_gaps", (d) => d.gaps.length === 1],
    set_classification: [{ op: "set_classification", classification: { stack: [{ value: "applications.n8n", source: "ai_written" }] } }, "set_classification", (d) => Object.keys(d.classification).length === 1],
    remove: [{ op: "remove", key: a.steps[0].pieces[0].key }, "remove", (d) => d.sessions[0].steps[0].pieces.every((p: Any) => p.key !== a.steps[0].pieces[0].key)],
    set_title: [{ op: "set_title", value: { value: "New", source: "ai_written" } }, "set_title", (d) => d.title.value === "New"],
  };
  for (const [name, [change, as, made]] of Object.entries(one)) {
    const r = changeDraft(stateOf(doc), [change]);
    assertEquals([name, r.refused, r.errors.filter((e) => name !== "remove" || e.code !== "schema")], [name, [], []]);
    assert(made(r.after), name);
    if (r.errors.length === 0) assertEquals(r.rows.map((row) => row.op), [as, "record"], name);
  }
});

Deno.test("RE-06: a link names the piece on the one that uses it, and one bad change refuses them all", () => {
  const doc = example("from-output");
  const [a] = doc.sessions;
  const good: DraftChangeIn = { op: "add_link", link: { from: "new-1.1", to: a.steps[a.steps.length - 1].key } };
  const ok = changeDraft(stateOf(doc), [{ op: "add_step", into: a.key, after: null, step: step("new-1") }, good]);
  assertEquals([ok.refused, ok.errors], [[], []]);
  assertEquals(op(ok.rows, "add_use")[0].use.key, "new-1.1");

  const cases: [DraftChangeIn, "key" | "taken" | "unread"][] = [
    [{ op: "add_step", into: "nowhere", step: step("z") }, "key"],
    [{ op: "add_step", into: a.key, after: "nothing", step: step("z") }, "key"],
    [{ op: "add_step", into: a.key, step: step(a.steps[0].key) }, "taken"],
    [{ op: "add_step", into: a.key }, "unread"],
    [{ op: "add_piece", into: "nothing", piece: step("z").pieces[0] }, "key"],
    [{ op: "move_step", key: a.steps[0].pieces[0].key }, "key"],
    [{ op: "move_step", key: a.steps[0].key, after: a.steps[0].key }, "key"],
    [{ op: "replace", key: "nothing", step: step("z") }, "key"],
  ];
  for (const [bad, why] of cases) {
    const r = changeDraft(stateOf(doc), [{ op: "set_title", value: { value: "New", source: "ai_written" } }, bad]);
    assertEquals(r.refused, [{ index: 1, why }], JSON.stringify(bad).slice(0, 80));
    assertEquals(r.rows, []);
  }
});

Deno.test("RE-06: the draft is checked as it would be, by the rules for its approach, and only for what is new", () => {
  const doc = example("from-output");
  const code = { key: "loose-1", kind: "prompt", text: { value: "Make it {colour}", source: "written_from_output" }, pieces: [] };
  const bad = changeDraft(stateOf(doc), [{ op: "add_step", into: doc.sessions[0].key, step: code }]);
  assert(bad.errors.length > 0);
  assert(bad.errors.every((e) => e.path.includes("loose-1")), JSON.stringify(bad.errors));
  assertEquals(bad.rows, []);
  // Something wrong already doesn't stop a change that has nothing to do with it.
  const state = stateOf(doc);
  const first = state.nodes.find((n) => n.type === "prompt" && n.key !== null && documentOf(state).changed_by_builder.length === 0 && doc.sessions[0].steps.some((s: Any) => s.key === n.key && s.kind === "prompt")) as StateNode;
  first.payload = { ...first.payload, text: "Make it {size}" };
  first.changed = true;
  assert(checkBuild(documentOf(state).document).errors.length > 0);
  const r = changeDraft(state, [{ op: "add_step", into: doc.sessions[0].key, after: null, step: step("n-1") }]);
  assertEquals([r.refused, r.errors], [[], []]);
});

Deno.test("RE-06: details and worked_from go on the draft's record, and never in a node", () => {
  const doc = example("from-output");
  const { rows } = changeDraft(stateOf(doc), [{ op: "add_step", into: doc.sessions[0].key, step: step("n-1", { details: ["d-0900"], worked_from: [{ source_id: "u-src", entry: "a.txt" }] }) }]);
  assert(rows.length > 0);
  const [record] = op(rows, "record") as Any[];
  assertEquals(record.by_key["n-1"], { details: ["d-0900"], worked_from: [{ source_id: "u-src", entry: "a.txt" }] });
  const nodes = JSON.stringify(op(rows, "add_nodes"));
  for (const never of ["d-0900", "u-src"]) assert(!nodes.includes(never), never);
  assertEquals(record.counts.steps, checkBuild(doc).counts.steps + 1);
  assertEquals(record.counts.by_source.read_from_file, checkBuild(doc).counts.by_source.read_from_file, "how the rest was known is not lost");
});
