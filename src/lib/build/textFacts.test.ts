import { describe, expect, it } from "vitest";

import { textForStorage } from "../../../supabase/functions/_shared/format/text.ts";
import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { buildSteps } from "./graph";
import { nestNodes, pieceCleaned } from "./nodes";
import { madePieces } from "./placement";
import { approachOf, changeWords, copyAsFresh, copyAsRecorded, planChangeOf, splitPlan, textFactsOf, textFooterOf, textPayloadOf, textWithout, type TextInput } from "./textFacts";
import type { BuildNode } from "./types";

// A fake key, put together here so no key-shaped text is in the file.
const FAKE_KEY = ["sk", "proj", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("-");

const PASTED = ["Read the keys first.", "", "1. Write the schema", "2. Add a migration", "   for v1 files", "- [x] Move the commands", "* Name the file in each error", "", "That is all."].join("\n");
const input = (over: Partial<TextInput> = {}): TextInput => ({ heading: null, text: PASTED, plan: null, part: null, ...over });

describe("a pasted list as a plan (Part 5)", () => {
  it("is one item for each numbered or bulleted line, and the words around them", () => {
    expect(splitPlan(PASTED)).toEqual({ text: "Read the keys first.\n\nThat is all.", items: ["Write the schema", "Add a migration for v1 files", "Move the commands", "Name the file in each error"] });
  });

  it("has no state, whatever the paste ticked", () => {
    const { text, items } = splitPlan(PASTED);
    const facts = textFactsOf(textPayloadOf(input({ text, plan: { items: items.map((item) => ({ text: item, state: null })), revisionOf: null } })));
    expect(facts.plan?.items).toHaveLength(4);
    expect(facts.plan?.items.every((item) => item.state === null)).toBe(true);
    expect(facts.plan).toMatchObject({ kind: "proposed_approach", statesByBuilder: false, revisionOf: null });
  });

  it("keeps a line that is not an item in the words", () => {
    const { items } = splitPlan(PASTED);
    expect(textWithout(PASTED, [items[0], items[1], items[3]])).toBe("Read the keys first.\n\n- [x] Move the commands\n\nThat is all.");
  });

  it("text that is no list has no items", () => {
    expect(splitPlan("Ship it on 4.5 at noon - maybe")).toEqual({ text: "Ship it on 4.5 at noon - maybe", items: [] });
  });
});

describe("a state (Part 4)", () => {
  it("typed by the builder is marked as theirs", () => {
    const payload = textPayloadOf(input({ text: "", plan: { items: [{ text: "Write it", state: "done" }], revisionOf: null } }));
    expect(textFactsOf(payload).plan).toMatchObject({ statesByBuilder: true, items: [{ text: "Write it", state: "done" }] });
  });

  it("a source recorded keeps its source through an edit", () => {
    const was = { made_by: "a", order: 2, text: "Old", variant: "plan", plan: { kind: "task_list", items: [{ text: "One", recorded_state: "completed" }], states_from: "Claude Code's to-do list", states_at: "2026-11-04T10:00:00Z" } };
    const next = textPayloadOf(input({ text: "New", plan: { items: [{ text: "One, reworded", state: "completed" }], revisionOf: "b" } }), was);
    expect(next).toEqual({ made_by: "a", order: 2, text: "New", variant: "plan", plan: { kind: "task_list", items: [{ text: "One, reworded", recorded_state: "completed" }], states_from: "Claude Code's to-do list", states_at: "2026-11-04T10:00:00Z", revision_of: "b" } });
    expect(textFactsOf(next).plan).toMatchObject({ statesByBuilder: false, statesAt: "on 4 Nov" });
  });
});

describe("only part was pasted", () => {
  it("is cut by the source, with no count unless one is given, and comes off again", () => {
    const cut = textPayloadOf(input({ part: { lines: null } }));
    expect(cut.completeness).toEqual({ cut_by_source: {} });
    expect(textFactsOf(cut).missing.cut).toEqual({ lines: null });
    expect(textPayloadOf(input({ part: { lines: 12 } }), cut).completeness).toEqual({ cut_by_source: { lines: 12 } });
    expect(textPayloadOf(input(), cut)).not.toHaveProperty("completeness");
  });

  it("keeps what else was counted as removed", () => {
    const was = { text: "x", completeness: { secrets_removed: [{ kind: "openai_key", count: 1 }], cut_by_source: {} } };
    expect(textPayloadOf(input(), was).completeness).toEqual({ secrets_removed: [{ kind: "openai_key", count: 1 }] });
  });
});

describe("a revision", () => {
  const plan = (...items: string[]) => items.map((text) => ({ text, state: null }));
  it("says which items it changes, adds and leaves out", () => {
    expect(changeWords(planChangeOf(plan("a", "b", "c"), plan("a", "B2", "c")))).toBe("changes item 2");
    expect(changeWords(planChangeOf(plan("a", "b"), plan("a", "b", "c", "d")))).toBe("adds items 3 and 4");
    expect(changeWords(planChangeOf(plan("a", "b", "c"), plan("a", "c")))).toBe("leaves out 1 item");
    expect(changeWords(planChangeOf(plan("a"), plan("A ")))).toBe("changes no item");
  });

  it("links both ways in the CLI build, by number", () => {
    const tree = nestNodes(MAP_VISUALISER_BUILDS["cli-plain"].nodes as unknown as BuildNode[]);
    const pieces = madePieces(tree, buildSteps(tree)).filter(({ step }) => step.written);
    const [first, second] = pieces.map(({ step }) => step);
    expect([first.number, second.number]).toEqual(["4.1", "5.1"]);
    expect(first.planLinks).toMatchObject({ revisedIn: [{ id: second.id, number: "5.1", step: "5" }] });
    expect(second.planLinks).toMatchObject({ revises: { id: first.id, number: "4.1" }, revisedIn: [] });
    expect([first.madeLine, second.madeLine]).toEqual(["Plan · Proposed approach", "Plan · Revision of 4.1"]);
    expect(textFooterOf(first.written!, first.planLinks)).toEqual(["4 items", "revised in 5.1"]);
    expect(textFooterOf(second.written!, second.planLinks)).toEqual(["1 item changed"]);
  });
});

describe("the copies", () => {
  const facts = textFactsOf({ variant: "plan", heading: "The plan", text: "Do it in order.\n- Write it\n- Check it", plan: { items: [{ text: "Write it", recorded_state: "completed" }, { text: "Check it" }] } });
  it("as recorded holds the source's own words, and the list once", () => {
    expect(approachOf(facts)).toBe("Do it in order.");
    expect(copyAsRecorded(facts)).toBe("The plan\n\nDo it in order.\n\n1. Write it (completed)\n2. Check it");
  });
  it("as a fresh checklist has no state and every item open", () => {
    expect(copyAsFresh(facts)).toBe("- [ ] Write it\n- [ ] Check it");
  });
});

describe("secrets", () => {
  const payload = { text: `Use ${FAKE_KEY}\n- set ${FAKE_KEY}`, heading: "Keys", variant: "plan", plan: { kind: "task_list", items: [{ text: `set ${FAKE_KEY}`, recorded_state: "pending" }] } };
  it("are out of the words and the items before a row is stored, counted once", () => {
    const { payload: stored } = pieceCleaned({ type: "text", payload });
    expect(JSON.stringify(stored)).not.toContain(FAKE_KEY);
    expect(textFactsOf(stored).missing.secrets.reduce((sum, one) => sum + one.count, 0)).toBe(2);
    expect(stored.plan.items[0].recorded_state).toBe("pending");
  });
  it("a second pass changes nothing", () => {
    const once = textForStorage(payload);
    expect(textForStorage(once)).toEqual(once);
  });
});
