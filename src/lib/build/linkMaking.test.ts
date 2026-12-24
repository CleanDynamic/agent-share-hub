// LP-06: answers into links and back. Each flow's whole path, with the drawing it makes, is in LinkMaking.test.tsx.
import { describe, expect, it } from "vitest";

import type { BuildLink } from "./buildLinks";
import type { Step } from "./graph";
import { besideLink, definersKept, definitionChoices, hasQuestions, linkFlowOf, repeatsBy, repeatsLink, startedAnswers, startedLink, tasksIn, type RepeatsAnswers } from "./linkMaking";
import type { LinkPiece } from "./linkPieces";

/** A build with nothing in it but one file, in this many versions; every one made before the turns. */
const filed = (versions = 1) => {
  const ids = Array.from({ length: versions }, (_, at) => (at === 0 ? "f1" : `f${at + 1}`));
  const piece = (id: string, kind: string, chain?: string[]): LinkPiece => {
    const step = { id, number: id, kind, filename: "notes.md", text: "", title: null, defaultTitle: id, uses: [], children: [], ...(chain ? { codeView: { chain } } : null) } as unknown as Step;
    return { id, number: id, step, home: step };
  };
  const all = [...ids.map((id, at) => piece(id, "code", ids.slice(0, at + 1))), piece("p1", "prompt"), piece("p2", "prompt")];
  return { all, piece: (id: string) => all.find((one) => one.id === id) ?? null, session: () => null };
};
const none = filed();
const beside: BuildLink = { id: "b", kind: "parallel", parts: [{ type: "session", key: "s4" }, { type: "session", key: "s5" }], source: "session", intent: "recorded", joinedIn: { node: "merge" } };
const loop: BuildLink = { id: "l", kind: "repeats", parts: [{ type: "step", node: "p1" }, { type: "step", node: "p2" }], source: "file", intent: "set_up", rule: { stop: "after 3 reviews" }, limit: { n: 3, of: "cycles" }, definition: { node: "f1", version: "1" }, counts: { reported: 9, included: 2 } };
const agents: BuildLink = { id: "a", kind: "each", parts: [{ type: "step", node: "p3" }, { type: "agent", node: "reader", version: "1", count: 14 }], source: "session", intent: "recorded", counts: { reported: 20, included: 6, atOnce: "not_recorded" }, tasks: "chosen_during" };
const repeats = (more: Partial<RepeatsAnswers>): RepeatsAnswers => ({ by: "words", rule: {}, what: "", file: null, defines: [], ...more });

describe("LP-06: which questions open", () => {
  it("what is already said about the same pieces opens as it is, never a second time", () => {
    const links = [beside, loop, agents];
    expect(linkFlowOf({ kind: "beside", session: "s5" }, links)).toEqual({ kind: "beside", self: "s5", link: beside });
    expect(linkFlowOf({ kind: "beside", session: "s6" }, links)).toEqual({ kind: "beside", self: "s6", link: null });
    // The same steps in another order are the same loop; two of three are not.
    expect(linkFlowOf({ kind: "repeats", steps: ["p2", "p1"] }, links)).toMatchObject({ link: loop });
    expect(linkFlowOf({ kind: "repeats", steps: ["p1"] }, links)).toMatchObject({ link: null });
    expect(linkFlowOf({ kind: "repeats", steps: [] }, links)).toBeNull();
    expect(linkFlowOf({ kind: "started", step: "p3" }, links)).toMatchObject({ link: agents });
    expect(linkFlowOf({ kind: "edit", id: "gone" }, links)).toBeNull();
  });

  it("only the three kinds made by hand have questions to go back into", () => {
    expect([beside, loop, agents].map(hasQuestions)).toEqual([true, true, true]);
    expect(hasQuestions({ id: "d", kind: "combines", parts: [{ type: "step", node: "p1" }] })).toBe(false);
  });
});

describe("LP-06: an edit keeps what it did not ask", () => {
  it("a session's own word stays the session's", () => {
    const next = besideLink("b", "s5", { others: ["s4", "s6"], where: "separate", step: null }, ["s4", "s5", "s6"], { ...beside, fromFacts: true } as BuildLink);
    expect(next).toEqual({ ...beside, parts: ["s4", "s5", "s6"].map((key) => ({ type: "session", key })), joinedIn: "not_applicable" });
  });

  it("a fan-out keeps its included count and the version each setup ran in", () => {
    const answers = startedAnswers(agents, []);
    expect(startedLink("a", "p3", answers, () => "2", agents)).toEqual(agents);
    expect(startedLink("a", "p3", { ...answers, setups: [...answers.setups, { node: "writer", count: null }] }, () => "2", agents).parts).toEqual([...agents.parts, { type: "agent", node: "writer", version: "2" }]);
  });

  it("a loop keeps its counts; its limit follows the Stop line and nothing else", () => {
    const same = repeats({ by: "file", rule: { stop: "after 3 reviews" }, file: "f1", defines: ["f1"] });
    expect(repeatsLink("l", ["p1", "p2"], same, none, loop)).toEqual(loop);
    expect(repeatsLink("l", ["p1", "p2"], { ...same, rule: { stop: "After 5 reviews" } }, none, loop)?.limit).toEqual({ n: 5, of: "cycles" });
    expect(repeatsLink("l", ["p1", "p2"], { ...same, rule: { stop: "When I stop it" } }, none, loop)).not.toHaveProperty("limit");
  });

  it("a loop described in words stays the builder's word, with a file ticked and after an edit", () => {
    const said = repeatsLink("x", ["p1"], repeats({ rule: { then: "I fixed it" }, defines: ["f2"] }), filed(2))!;
    expect(said).toMatchObject({ source: "you_said", intent: "recorded", definition: { node: "f2", version: "2" } });
    expect(repeatsBy(said)).toBe("words");
    expect(repeatsLink("x", ["p1"], repeats({ rule: { then: "I fixed it" }, defines: ["f3"] }), filed(3), said)).toEqual(said);
    // Another answer to "What made it repeat?" is another source.
    expect(repeatsLink("x", ["p1"], repeats({ by: "harness", rule: { then: "I fixed it" } }), none, said)).toMatchObject({ source: "built_in", intent: "set_up" });
    expect(repeatsLink("x", ["p1"], repeats({ by: "asked" }), none)).toBeNull();
  });
});

describe("LP-06: what a flow reads and offers", () => {
  it("a pasted list is one task a line, without its bullets and numbers, and nothing else is changed", () => {
    expect(tasksIn("- Read issue 212\n2) Read issue 230\r\n\n  <b>3.5</b> is a version\n* ")).toEqual(["Read issue 212", "Read issue 230", "<b>3.5</b> is a version"]);
  });

  it("offers each file once, at its newest version, the ones a loop is usually written in first, and no picture", () => {
    const code = (id: string, filename: string, more: Partial<Step> = {}): LinkPiece => {
      const step = { id, number: id, kind: "code", filename, text: "", title: null, defaultTitle: filename, uses: [], ...more } as unknown as Step;
      return { id, number: id, step, home: step } as unknown as LinkPiece;
    };
    const chain = ["v1", "v2"];
    const pieces = [code("a", "src/index.ts"), code("v1", ".claude/settings.json", { codeView: { chain } as never }), code("v2", ".claude/settings.json", { codeView: { chain } as never }), code("p", "shot.png"), code("w", ".github/workflows/fix.yml"), code("q", "Fix it", { kind: "prompt", filename: undefined })];
    expect(definitionChoices(pieces).map(({ id, version, likely }) => [id, version, likely])).toEqual([["v2", "2", true], ["w", null, true], ["a", null, false], ["q", null, false]]);
    // Ticked at its newest version, a file's first one keeps what it said of the link; unticked, both lose it.
    const saying = pieces.map((piece) => (piece.id === "v1" || piece.id === "a" ? { ...piece, step: { ...piece.step, defines: ["l"] } as Step } : piece));
    expect(definersKept("l", ["v2"], saying)).toEqual(["v2", "v1"]);
    expect(definersKept("l", ["w"], saying)).toEqual(["w"]);
  });
});
