import { assert, assertEquals } from "jsr:@std/assert@1";
import { DOES_NOT_APPLY } from "./kinds.ts";
import { FORMAT_FILES } from "../format/files.ts";
import { MAX_PASS_UNITS, METHOD, nextPasses, openIn, type StoredBreakdown, type StoredPass } from "./passes.ts";
import { type Detail, OUTPUT_KINDS, SUBJECTS, type Subject, type Unit } from "./types.ts";

const unit = (key: string, over: Partial<Unit> = {}): Unit => ({ key, area: "reader", kind: "file", name: `src/${key}.ts`, sha256: "a", state: "unread", ...over });
const read = (key: string, over: Partial<Unit> = {}) => unit(key, { state: "read", read_sha256: "a", ...over });
const detail = (key: string, over: Partial<Detail> = {}): Detail => ({ key, subject: "does", text: "t", known: "seen", from: ["u1"], ...over });
let n = 0;
const pass = (stage: StoredPass["stage"], over: Partial<StoredPass> = {}): StoredPass => ({ id: `p${n++}`, stage, units: [], read_units: {}, done: true, ...over });
const reads = (area: string, units: Record<string, string>, subjects: readonly Subject[] = SUBJECTS) =>
  subjects.map((subject) => pass("read", { subject, area, units: Object.keys(units), read_units: units }));
const breakdown = (over: Partial<StoredBreakdown> = {}): StoredBreakdown => ({ kind: "software", units: [], details: [], questions: [], passes: [], ...over });
const stage = (b: StoredBreakdown, doc?: unknown) => nextPasses(b, doc).passes[0]?.stage;

Deno.test("RE-03: the order, from an empty breakdown to nothing open", () => {
  const b = breakdown();
  assertEquals(stage(b), "list");
  b.units = [unit("u1")];
  assertEquals(stage(b), "list", "the list isn't done because something was listed");
  b.passes.push(pass("list"));
  assertEquals([stage(b), nextPasses(b).passes.length, nextPasses(b).left], ["read", 9, 13]);
  b.units = [read("u1")];
  b.passes.push(...reads("reader", { u1: "a" }));
  assertEquals(stage(b), "again", "a unit that led to nothing is asked about once every subject has been read");
  b.details = [detail("d1", { known: "worked_out", against: ["u1"] })];
  assertEquals(stage(b), "differences");
  b.details[0].decided = "The code";
  b.passes.push(pass("differences"));
  assertEquals(nextPasses(b).passes[0], { stage: "questions", units: [], about: ["d1"] });
  b.questions = [{ key: "q1", text: "?", details: ["d1"], answer: null }];
  b.passes.push(pass("questions"));
  assertEquals(nextPasses(b).passes[0], { stage: "plan", units: [], about: ["d1"] });
  b.details[0].home = { how: "said", in: "s1" };
  b.passes.push(pass("plan"));
  assertEquals(nextPasses(b).passes[0], { stage: "questions", units: [], about: ["q1"] }, "asked once more before the writing");
  b.passes.push(pass("questions"));
  assertEquals(stage(b), "write", "and then it doesn't hold the writing up");
  b.questions[0].answer = "Yes";
  b.build_id = "x";
  assertEquals(nextPasses(b, { sessions: [{ steps: [{ key: "s2" }] }] }).passes[0], { stage: "write", units: [], about: ["d1"] }, "a step that isn't there");
  assertEquals(nextPasses(b, { sessions: [{ steps: [{ key: "s1" }] }] }), { passes: [], left: 0, beside: false });
});

Deno.test("RE-03: an area is read for each subject that applies, the ones that matter most first", () => {
  const b = breakdown({ kind: "automation", units: [unit("u1"), unit("u2", { area: "notes" }), unit("u3", { area: "vendor", state: "set_aside", reason: "dependency" })], passes: [pass("list")] });
  const { passes, beside } = nextPasses(b);
  assertEquals(passes.map((p) => `${p.area} ${p.subject}`).slice(0, 9), ["does", "rules", "connects", "ai", "data", "runs", "content", "went_wrong"].map((s) => `reader ${s}`).concat("notes does"));
  assertEquals([passes.length, beside], [16, true]);
});

Deno.test("RE-03: a big area is cut into passes that can be read, and only what changed is read again", () => {
  const many = Array.from({ length: 65 }, (_, i) => unit(`u${i}`));
  const b = breakdown({ units: many, passes: [pass("list")] });
  assertEquals(nextPasses(b).passes.filter((p) => p.subject === "does").map((p) => p.units.length), [MAX_PASS_UNITS, MAX_PASS_UNITS, 5]);
  const long = breakdown({ units: many.map((u) => ({ ...u, name: "x".repeat(300), key: u.key.padEnd(80, "k") })), passes: [pass("list")] });
  for (const p of nextPasses(long).passes) assert(p.units.length * 388 <= 12_400, String(p.units.length));
  const changed = breakdown({ units: [read("u1", { sha256: "b" }), read("u2")], details: [detail("d", { from: ["u1", "u2"], home: { how: "said", in: "s" } })], passes: [pass("list"), ...reads("reader", { u1: "a", u2: "a" })] });
  assertEquals(nextPasses(changed).passes.map((p) => p.units), SUBJECTS.map(() => ["u1"]));
});

Deno.test("RE-03: a file read for one subject is still open for the rest", () => {
  const b = breakdown({ units: [read("u1")], details: [detail("d1", { home: { how: "said", in: "s" } })], passes: [pass("list"), ...reads("reader", { u1: "a" }, ["does"])] });
  assertEquals(openIn(b).map((i) => `${i.kind} ${i.key}`), SUBJECTS.filter((s) => s !== "does").map((s) => `subject_no_detail ${s}`));
  // Read for a subject by some of its files: the file that wasn't leaves it open, though another led to a detail.
  const part = breakdown({ units: [read("u1"), read("u2")], details: [detail("d1", { from: ["u1", "u2"], home: { how: "said", in: "s" } })],
    passes: [pass("list"), ...reads("reader", { u1: "a" }), ...reads("reader", { u2: "a" }, SUBJECTS.filter((s) => s !== "does"))] });
  assertEquals(openIn(part), [{ kind: "subject_no_detail", key: "does", area: "reader" }]);
});

Deno.test("RE-03: passes.json names every kind and subject, and skips what the rules skip", () => {
  assertEquals(Object.keys(METHOD.subjects), [...SUBJECTS]);
  assertEquals(Object.keys(METHOD.kinds), [...OUTPUT_KINDS]);
  for (const kind of OUTPUT_KINDS) {
    assertEquals(METHOD.kinds[kind].skip, [...DOES_NOT_APPLY[kind]], kind);
    for (const first of METHOD.kinds[kind].first) assert(!DOES_NOT_APPLY[kind].includes(first), `${kind} ${first}`);
  }
});

Deno.test("RE-07: the read-through, the copy and the last look are in the file for after the writing", () => {
  assertEquals(Object.keys(METHOD.passes).slice(-3), ["read_through", "copy", "last"]);
  for (const name of ["read_through", "copy", "last"] as const) {
    assertEquals(METHOD.passes[name].file, "after-writing.md");
    assert(FORMAT_FILES["after-writing.md"].includes(`\n## ${METHOD.passes[name].section}\n`), name);
  }
});
