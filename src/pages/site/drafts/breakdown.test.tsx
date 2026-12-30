// RE-08: a breakdown once its build is written: where each detail is said to be, what is the builder's own, and what Keep back does.
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { OpenedBreakdown } from "@/lib/breakdown/breakdowns";
import type { Detail } from "../../../../supabase/functions/_shared/breakdown/types.ts";
import { keptHereWhy } from "../../../../supabase/functions/_shared/breakdown/kept.ts";

const calls: unknown[][] = [];
let stored: OpenedBreakdown;
vi.mock("@/lib/breakdown/breakdowns", () => ({
  readBreakdown: async () => stored,
  placeDetails: async (...args: unknown[]) => void calls.push(["place", ...args]),
  joinDraft: async (...args: unknown[]) => void calls.push(["join", ...args]),
}));
vi.mock("@/lib/build/nodes", async (real) => ({ ...(await real<object>()), deleteNode: async (id: string) => void calls.push(["delete", id]) }));

import { BREAKDOWN_COPY, heldLine, humanKey, openGroups, placesOf, yourPieces } from "./breakdownModel";
import { keepPiece } from "./BreakdownPage";

const node = (id: string, key: string, type: string, position: number, over: object = {}) =>
  ({ id, build_id: "b", parent_id: null, type, title: null, note: null, payload: { text: "Say £2,000,000", tool: "claude", session: "s" }, source_ref: { composed: { key } }, position, is_gap: false, ...over });
const detail = (key: string, home: Detail["home"], over: Partial<Detail> = {}): Detail => ({ key, subject: "rules", text: `Detail ${key}`, known: "seen", from: ["u"], home, ...over });

const opened = (details: Detail[], over: Partial<OpenedBreakdown> = {}): OpenedBreakdown => ({
  id: "x", title: "T", tool: "Claude", createdAt: "", workedAt: "", posted: false,
  data: { kind: "other", build_id: "b", units: [], details, questions: [{ key: "q", text: "?", details: [], answer: null }], passes: [] },
  draft: { title: "T", outcome: null, making: null, nodes: [
    node("n1", "ask-one", "prompt", 0), node("n2", "ask-two", "prompt", 1),
    node("n3", "band-table", "code", 2, { title: "Band rules table", payload: { made_by: "n2", code: "1,2", filename: "bands.csv" } }),
  ] as never },
  ...over,
});

beforeEach(() => (calls.length = 0));

describe("a breakdown whose draft is written", () => {
  const details = [
    detail("a", { how: "said", in: "ask-one" }),
    detail("b", { how: "carried", in: "band-table" }),
    detail("c", { how: "carried", in: "ask-two" }),
    detail("d", { how: "kept_back", in: "ask-two", why: keptHereWhy("letter-agent") }),
    detail("e", { how: "not_needed", why: "x" }),
    detail("f", null),
  ];
  it("names each detail's step, and the piece it is in", () => {
    const places = placesOf(opened(details).draft);
    expect(details.map((one) => heldLine(one, places))).toEqual(["Step 1 · in the prompt", "Step 2 · in Band rules table", "Step 2 · given with it", "Step 2 · kept back", "Not needed", null]);
  });
  it("lists the builder's own pieces, and never a step", () => {
    expect(yourPieces(details, placesOf(opened(details).draft)).map((p) => [p.name, p.kept, p.nodeId, p.stepKey])).toEqual([["Band rules table", false, "n3", "ask-two"], ["Letter agent", true, null, null]]);
  });
  it("says what is open without the questions, which are first on the page", () => {
    const { count, groups } = openGroups(opened(details));
    expect([count, groups.map((g) => g.title)]).toEqual([1, ["1 detail not in any step yet"]]);
  });
  it("keeps a piece back: out of the draft first, then off the record, then a gap that doesn't say what it was", async () => {
    const before = opened(details);
    const piece = yourPieces(details, placesOf(before.draft))[0];
    const why = keptHereWhy("band-table");
    stored = opened([detail("b", { how: "kept_back", in: "ask-two", why })], { draft: { ...before.draft!, nodes: before.draft!.nodes.filter((n) => n.id !== "n3") } });
    await keepPiece(before, piece, true);
    expect(calls.slice(0, 2)).toEqual([["delete", "n3"], ["place", "x", [{ detail: "b", how: "kept_back", why, in: "ask-two" }]]]);
    expect(calls[2][0]).toBe("join");
    expect(JSON.stringify(calls[2])).not.toMatch(/band/i);
    expect(calls[2][3]).toContainEqual({ text: "The builder kept part of this step private", where: "ask-two" });
  });
});

it("a guess that already says yes isn't said twice", () => {
  expect([BREAKDOWN_COPY.yesIs("The date of death"), BREAKDOWN_COPY.yesIs("Yes, by hand")]).toEqual(["Yes. The date of death", "Yes, by hand"]);
  expect(humanKey("letter-agent")).toBe("Letter agent");
});
