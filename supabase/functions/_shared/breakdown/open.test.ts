import { assertEquals } from "jsr:@std/assert@1";
import example from "../format/examples/from-output.json" with { type: "json" };
import { DOES_NOT_APPLY, subjectsFor } from "./kinds.ts";
import { countOpen, holdsExact, homesOf, openItems } from "./open.ts";
import { type Breakdown, type Detail, OUTPUT_KINDS, type Question, SUBJECTS, type Unit } from "./types.ts";

const unit = (over: Partial<Unit> = {}): Unit => ({ key: "u1", area: "reader", kind: "file", name: "src/read.ts", sha256: "a", state: "read", read_sha256: "a", ...over });
const detail = (over: Partial<Detail> = {}): Detail => ({
  key: "d1", subject: "rules", text: "Allows 2p for rounding", known: "seen", from: ["u1"], home: { how: "said", in: "step-1" }, ...over,
});
const question = (over: Partial<Question> = {}): Question => ({ key: "q1", text: "Is the 2p on purpose?", details: ["d1"], answer: "Yes", ...over });

/** A breakdown with nothing open: one unit, one detail, and every other subject said to have none. */
const whole = (over: Partial<Breakdown> = {}): Breakdown => ({
  kind: "software",
  units: [unit()],
  details: [detail()],
  questions: [],
  none: SUBJECTS.filter((s) => s !== "rules").map((subject) => ({ subject, area: "reader" })),
  ...over,
});
const doc = (text: string, more: Record<string, unknown> = {}) => ({
  sessions: [{ key: "s1", setup: [{ key: "sheets-key", name: "Google Sheets" }], steps: [
    { key: "step-1", role: "prompt", text: { value: text, source: "written_from_output" }, ...more },
    { key: "step-2", role: "prompt", text: { value: "Then send it, with a 5p limit", source: "written_from_output" } },
  ] }],
});
const opened = (breakdown: Breakdown, document?: unknown) => openItems(breakdown, document).map((item) => item.kind);

Deno.test("RE-02: nothing is open when everything is read, found and held", () => {
  assertEquals(openItems(whole()), []);
  assertEquals(openItems(whole(), doc("Allow 2p for rounding")), []);
});

Deno.test("RE-02: each way of being open, alone", () => {
  const cases: [string, Breakdown, unknown?][] = [
    ["unit_unread", whole({ units: [unit(), unit({ key: "u2", state: "unread", read_sha256: null })] })],
    ["unit_changed", whole({ units: [unit({ sha256: "b" })] })],
    ["unit_no_detail", whole({ units: [unit(), unit({ key: "u2" })] })],
    ["subject_no_detail", whole({ none: whole().none.slice(1) })],
    ["detail_against", whole({ details: [detail({ against: ["u2"] })] })],
    ["detail_worked_out", whole({ details: [detail({ known: "worked_out" })] })],
    ["question_unanswered", whole({ questions: [question({ answer: null })] })],
    ["detail_no_home", whole({ details: [detail({ home: null })] })],
    ["home_not_held", whole({ details: [detail({ home: { how: "said", in: "step-9" } })] }), doc("Anything")],
    ["exact_not_in_home", whole({ details: [detail({ exact: ["2p"] })] }), doc("Allow a little for rounding")],
  ];
  for (const [kind, breakdown, document] of cases) assertEquals(opened(breakdown, document), [kind], kind);
});

Deno.test("RE-02: what closes each", () => {
  assertEquals(openItems(whole({ units: [unit(), unit({ key: "u2", state: "set_aside", reason: "generated" })] })), []);
  assertEquals(openItems(whole({ units: [unit(), unit({ key: "u2", nothing_here: true })] })), []);
  assertEquals(openItems(whole({ details: [detail({ against: ["u2"], decided: "The running tool" })] })), []);
  assertEquals(openItems(whole({ details: [detail({ known: "worked_out" })], questions: [question()] })), []);
  assertEquals(openItems(whole({ details: [detail({ exact: ["7"], home: { how: "not_needed", why: "Dead code" } })] }), doc("x")), []);
});

Deno.test("RE-02: an area that was all set aside expects nothing, and a kind skips what doesn't apply", () => {
  assertEquals(openItems(whole({ units: [unit(), unit({ key: "v", area: "vendor", state: "set_aside", reason: "dependency" })] })), []);
  assertEquals(opened(whole({ kind: "automation", none: whole().none.filter((n) => n.subject !== "looks") })), []);
  for (const kind of OUTPUT_KINDS) assertEquals(subjectsFor(kind).length + DOES_NOT_APPLY[kind].length, SUBJECTS.length);
});

Deno.test("RE-02: the exact check says which value is missing, and never what it is", () => {
  const breakdown = whole({ details: [detail({ exact: ["2p", "#1F2A44", "DD/MM/YYYY"] })] });
  const [item] = openItems(breakdown, doc("Allow 2p. Headings are #1f2a44."));
  assertEquals(item, { kind: "exact_not_in_home", key: "d1", missing: [2] });
});

Deno.test("RE-02: a value in another step isn't in its home, and one in a piece of its step is", () => {
  assertEquals(opened(whole({ details: [detail({ exact: ["5p"] })] }), doc("Allow a little")), ["exact_not_in_home"]);
  const held = doc("Use these settings", { pieces: [{ key: "agent-1", kind: "agent", settings: { value: { temperature: 0.2 }, source: "read_from_file" } }] });
  assertEquals(openItems(whole({ details: [detail({ exact: ["0.2"], home: { how: "carried", in: "agent-1" } })] }), held), []);
  assertEquals(openItems(whole({ details: [detail({ exact: ["0.2"] })] }), held), []);
  // Set up is held by the session, and a key alone isn't content.
  assertEquals(openItems(whole({ details: [detail({ exact: ["Google Sheets"], home: { how: "set_up", in: "sheets-key" } })] }), held), []);
  assertEquals(opened(whole({ details: [detail({ exact: ["agent-1"] })] }), held), ["exact_not_in_home"]);
  // A stored draft doesn't keep a session's key, so it is no home in the document either.
  assertEquals(opened(whole({ details: [detail({ home: { how: "set_up", in: "s1" } })] }), held), ["home_not_held"]);
});

Deno.test("RE-02: a value kept back is never looked for, but its step has to be there", () => {
  const kept = (at: string) => whole({ details: [detail({ exact: ["2p"], home: { how: "kept_back", in: at, why: "Ours" } })] });
  assertEquals(openItems(kept("step-1"), doc("Nothing")), []);
  assertEquals(opened(kept("step-9"), doc("Nothing")), ["home_not_held"]);
});

Deno.test("RE-02: an exact value on its own, never inside another", () => {
  const yes: [string, string][] = [
    ["Use #1f2a44 here", "#1F2A44"], ["temperature 0.2.", "0.2"], ["say “Check total”", '"Check total"'], ["two   spaces", "two spaces"],
    ["on the 25th", "25"], ["wait 5s", "5"], ["£10, then", "£10"], ["it's 25% off", "25%"], ["sizes 1,3,5", "3"], ["up to 400,000 lines", "400,000"],
  ];
  const no: [string, string][] = [
    ["temperature 0.25", "0.2"], ["temperature 10.2", "0.2"], ["it's 25% off", "5%"], ["10,000 lines", "10"], ["v1.2.3", "1.2"], ["1250 rows", "25"],
    ["check total", "Check total"], ["#1f2a445", "#1F2A44"], ["400,000 lines", "000"], ["12th of 125", "25"],
  ];
  for (const [text, value] of yes) assertEquals(holdsExact(text, value), true, `${value} in ${text}`);
  for (const [text, value] of no) assertEquals(holdsExact(text, value), false, `${value} not in ${text}`);
});

Deno.test("RE-02: nothing is found across two values", () => {
  const split = doc("x", { pieces: [{ key: "c", kind: "text", a: "gpt", b: "4o" }] });
  assertEquals(opened(whole({ details: [detail({ exact: ["gpt 4o"] })] }), split), ["exact_not_in_home"]);
});

Deno.test("RE-02: the format's own example answers for every step and piece it holds", () => {
  const homes = homesOf(example);
  for (const session of example.sessions) for (const step of session.steps) assertEquals((homes.get(step.key) ?? "").length > 0, true, step.key);
});

Deno.test("RE-02: open items come in the order they are worked on, and are counted", () => {
  const items = openItems(whole({
    units: [unit(), unit({ key: "u2", state: "unread" })],
    details: [detail({ home: null }), detail({ key: "d2", home: null })],
    questions: [question({ answer: null })],
  }));
  assertEquals(items.map((i) => i.kind), ["unit_unread", "question_unanswered", "detail_no_home", "detail_no_home"]);
  assertEquals(countOpen(items), { unit_unread: 1, question_unanswered: 1, detail_no_home: 2 });
});
