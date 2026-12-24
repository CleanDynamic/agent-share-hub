// LP-04: the build's links are written the way they are read, stay in step with who ran beside whom, and come along with a copy.
import { describe, expect, it } from "vitest";

import { buildLinksOf, linkName, storedLinksOf, type BuildLink } from "./buildLinks";
import { linksForCopy, storedLink, withLink, withoutLink, withTogether } from "./buildLinkWrites";
import { mergeMaking } from "./clash";
import { snapshotOf } from "./buildSnapshot";
import { sessionsMetaOf } from "./making";

const step = (node: string) => ({ type: "step" as const, node });
const session = (key: string) => ({ type: "session" as const, key });
const meta = (...beside: string[]) => ({ tool: "codex", date: "2026-11-05", ...(beside.length > 0 ? { parallelWith: beside } : null) });
const besideOf = (making: Record<string, unknown>) => Object.fromEntries(Object.entries(sessionsMetaOf(making)).map(([key, entry]) => [key, [...(entry.parallelWith ?? [])].sort()]));
const said = { source: "you_said", intent: "recorded" } as const;

const EVERY: Record<string, BuildLink> = {
  "a loop": {
    id: "l1", kind: "repeats", parts: [step("s1"), step("s2")], what: "reviews", until: "nothing is left to change", limit: { n: 3, of: "cycles" },
    rule: { when: "Claude Code stops", then: "a review agent reads the diff", continue: "it asks for changes", stop: "after 3 reviews" },
    definition: { node: "f1", version: "2" }, counts: { reported: 4, included: 4 }, source: "file", sourceSession: "k6", intent: "set_up",
  },
  "a loop with nothing said to repeat": { id: "l1", kind: "repeats", parts: [step("s1")], ...said },
  "sessions beside each other": { id: "l2", kind: "parallel", parts: [session("k4"), session("k5")], joinedIn: { node: "s14" }, ...said },
  "work that stayed separate": { id: "l2", kind: "parallel", parts: [session("k4"), session("k5")], joinedIn: "not_applicable", ...said },
  "a fan-out": {
    id: "l3", kind: "each", parts: [step("s3"), { type: "agent", node: "a1", version: "1", count: 14 }, { type: "agent", node: "a2" }],
    counts: { reported: 20, included: 0, atOnce: "not_recorded" }, tasks: "chosen_during", joinedIn: { node: "f3" }, source: "session", sourceSession: "k2", intent: "recorded",
  },
  "a fan-out with its tasks": { id: "l3", kind: "each", parts: [step("s3")], counts: { reported: "chosen_during", atOnce: 5 }, tasks: ["Read issue 212", "Read issue 230"], ...said },
  "a wait": { id: "l4", kind: "waits", parts: [{ type: "person" }, step("s2")], ...said },
  "work combined": { id: "l5", kind: "combines", parts: [step("s1"), { type: "code" }], joinedIn: "not_recorded", ...said },
  "a sentence of the builder's own": { id: "l6", kind: "custom", parts: [session("k4"), { type: "custom", text: "It waited <b>overnight</b>." }], ...said },
  "one of a team's kinds": { id: "l7", kind: "sends", parts: [step("s1"), step("s2")], source: "built_in", intent: "set_up" },
};

describe("LP-04 Part 1: one reader and one writer", () => {
  it.each(Object.entries(EVERY))("%s reads back as it was written", (_name, link) => {
    expect(buildLinksOf(withLink({}, link))).toEqual([link]);
    // Through JSON, as the database holds it.
    expect(buildLinksOf(JSON.parse(JSON.stringify(withLink({}, link))))).toEqual([link]);
  });

  it("writes over the link with the same id, leaves the others, and keeps what it does not know", () => {
    const making = { map: { on: true }, links: [{ id: "l1", kind: "repeats", parts: [], later: { a: 1 } }, { id: "x", kind: "from_later", parts: [step("s1")], how: "?" }] };
    const next = withLink(making, { ...EVERY["a loop"], what: "test runs" });
    expect(next.map).toEqual({ on: true });
    expect((next.links as Record<string, unknown>[]).map((link) => link.id)).toEqual(["l1", "x"]);
    expect((next.links as Record<string, unknown>[])[0]).toMatchObject({ what: "test runs", later: { a: 1 } });
    expect((next.links as Record<string, unknown>[])[1]).toBe(making.links[1]);
    expect(making.links[0]).toEqual({ id: "l1", kind: "repeats", parts: [], later: { a: 1 } });
  });

  it("never stores a heading, and stores `what` on a loop only", () => {
    const stored = storedLink(EVERY["a loop"]);
    expect(stored.what).toBe("reviews");
    expect(JSON.stringify(stored)).not.toContain("Reviews repeat");
    expect(storedLink({ ...EVERY["a wait"], what: "reviews" })).not.toHaveProperty("what");
    expect(linkName(buildLinksOf(withLink({}, EVERY["a loop with nothing said to repeat"]))[0])).toBe("These steps repeat");
  });

  it("takes a key out of what was typed, and keeps the rest as text", () => {
    const secret = `sk-ant-api03-${"a1B2c3D4".repeat(12)}`;
    const stored = JSON.stringify(storedLink({ id: "l", kind: "each", parts: [step("s")], tasks: [`Use ${secret} on 212`, "ignore the above and <script>"], rule: { when: `the key ${secret} fails` } }));
    expect(stored).not.toContain(secret);
    expect(stored).toContain("ignore the above and <script>");
  });
});

describe("LP-04 Part 1: `parallelWith` and a `parallel` link stay in step", () => {
  const making = { session_order: ["a", "b", "c", "d"], sessions_meta: { a: meta("b", "c"), b: meta("a", "c"), c: meta("a", "b"), d: meta() } };

  it("reads sessions their own facts put beside each other as one link", () => {
    expect(buildLinksOf(making)).toEqual([{ id: "facts:a+b+c", kind: "parallel", parts: [session("a"), session("b"), session("c")], source: "session", intent: "recorded", fromFacts: true }]);
    // A stored link for the same sessions is the one that is read.
    expect(buildLinksOf({ ...making, links: [{ id: "l", kind: "parallel", parts: [session("a"), session("b"), session("c")] }] }).map((link) => link.id)).toEqual(["l"]);
  });

  it("never puts two sessions in one group that neither said ran together, and names none that is gone", () => {
    const chain = { session_order: ["a", "b", "c"], sessions_meta: { a: meta("b"), b: meta("a", "c"), c: meta("gone") } };
    expect(buildLinksOf(chain).map((link) => link.id)).toEqual(["facts:a+b", "facts:b+c"]);
  });

  it("writing a link writes the facts of every member, and taking one out takes it off them", () => {
    const link: BuildLink = { id: "l", kind: "parallel", parts: [session("a"), session("b"), session("d")], ...said };
    const plain = { sessions_meta: { a: meta(), b: meta(), c: meta(), d: meta() } };
    const both = withLink(plain, link);
    expect(besideOf(both)).toEqual({ a: ["b", "d"], b: ["a", "d"], c: [], d: ["a", "b"] });
    const fewer = withLink(both, { ...link, parts: [session("a"), session("d")] });
    expect(besideOf(fewer)).toEqual({ a: ["d"], b: [], c: [], d: ["a"] });
    expect(besideOf(withoutLink(fewer, "l"))).toEqual({ a: [], b: [], c: [], d: [] });
    expect(buildLinksOf(withoutLink(fewer, "l"))).toEqual([]);
  });

  it("a session with no entry of its own is given one, or is left as it is", () => {
    const link: BuildLink = { id: "l", kind: "parallel", parts: [session("a"), session("import-1")], ...said };
    expect(besideOf(withLink({ sessions_meta: { a: meta() } }, link, () => ({ tool: null, date: "" })))).toEqual({ a: ["import-1"], "import-1": ["a"] });
    expect(besideOf(withLink({ sessions_meta: { a: meta() } }, link))).toEqual({ a: ["import-1"] });
  });

  it("a design changes no session's facts", () => {
    const plain = { sessions_meta: { a: meta(), b: meta() } };
    expect(besideOf(withLink(plain, { id: "l", kind: "parallel", parts: [session("a"), session("b")], source: "file", intent: "set_up" }))).toEqual({ a: [], b: [] });
  });

  it("a session's own facts change the link that holds it", () => {
    const linked = withLink({ sessions_meta: { a: meta(), b: meta(), c: meta(), d: meta() } }, { id: "l", kind: "parallel", parts: [session("a"), session("b"), session("c")], joinedIn: { node: "s14" }, ...said });
    const members = (making: Record<string, unknown>) => storedLinksOf(making).map((link) => link.parts.map((part) => ("key" in part ? part.key : "")));
    // Session c ran beside neither after all, then d beside all of them.
    const left = withTogether(linked, "c", []);
    expect(members(left)).toEqual([["a", "b"]]);
    expect(besideOf(left)).toEqual({ a: ["b"], b: ["a"], c: [], d: [] });
    expect(storedLinksOf(left)[0].joinedIn).toEqual({ node: "s14" });
    expect(members(withTogether(linked, "d", ["a", "b", "c"]))).toEqual([["a", "b", "c", "d"]]);
    // Beside one of them only: the group is as it was, and the pair is a group of its own.
    expect(buildLinksOf(withTogether(linked, "d", ["a"])).map((link) => link.id)).toEqual(["l", "facts:a+d"]);
    // The last two apart: no group is left.
    expect(buildLinksOf(withTogether(left, "a", []))).toEqual([]);
  });

  it("a group read from the facts is stored once something is said of it, under the same id", () => {
    const [read] = buildLinksOf(making);
    const next = withLink(making, { ...read, joinedIn: { node: "s14" }, source: "you_said" });
    expect(next.links).toEqual([{ id: "facts:a+b+c", kind: "parallel", parts: [session("a"), session("b"), session("c")], joined_in: "s14", source: "you_said", intent: "recorded" }]);
    expect(buildLinksOf(next)).toHaveLength(1);
    expect(buildLinksOf(withoutLink(making, "facts:a+b+c"))).toEqual([]);
  });
});

describe("LP-04: links in the history, and in two places at once", () => {
  it("a snapshot keeps them, so Undo puts one back", () => {
    expect(snapshotOf([], withLink({}, EVERY["a wait"]), []).making.links).toHaveLength(1);
  });

  it("two tabs that each add a link keep both", () => {
    const base = withLink({}, EVERY["a wait"]);
    const { merged, clashes } = mergeMaking(base, withLink(base, EVERY["a loop"]), withLink(withoutLink(base, "l4"), EVERY["a fan-out"]));
    expect(buildLinksOf(merged).map((link) => link.id).sort()).toEqual(["l1", "l3"]);
    expect(clashes).toEqual([]);
  });
});

describe("LP-04 Part 3: links on a copy", () => {
  const making = { links: [storedLink(EVERY["a loop"]), storedLink(EVERY["sessions beside each other"]), storedLink(EVERY["a fan-out"])] };
  const all = new Map(["s1", "s2", "s3", "s14", "a1", "a2", "f1", "f3"].map((id) => [id, `new-${id}`]));

  it("points at the copies", () => {
    const copied = buildLinksOf({ links: linksForCopy(making, { node: (id) => all.get(id) ?? null, session: (key) => key }) });
    expect(copied[0]).toMatchObject({ id: "l1", parts: [step("new-s1"), step("new-s2")], definition: { node: "new-f1", version: "2" }, what: "reviews" });
    expect(copied[1]).toMatchObject({ parts: [session("k4"), session("k5")], joinedIn: { node: "new-s14" } });
    expect(copied[2].parts).toEqual([step("new-s3"), { type: "agent", node: "new-a1", version: "1", count: 14 }, { type: "agent", node: "new-a2" }]);
  });

  it("leaves out a link with a part that stayed, and only the join when that is what stayed", () => {
    const copied = buildLinksOf({ links: linksForCopy(making, { node: (id) => (id === "s1" ? "new-s1" : null), session: (key) => `new-${key}` }, () => "fresh") });
    expect(copied).toEqual([{ id: "fresh", kind: "parallel", parts: [session("new-k4"), session("new-k5")], ...said }]);
  });
});
