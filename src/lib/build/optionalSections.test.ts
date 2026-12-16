import { beforeEach, describe, expect, it } from "vitest";

import { arrange, forgetHidden, hiddenFor, keepHidden, type OptionalSectionSpec } from "./optionalSections";

const SECTIONS: OptionalSectionSpec[] = [
  { id: "inputs", name: "Inputs" },
  { id: "prompt", name: "Prompt", needed: true },
  { id: "response", name: "Response" },
  { id: "outputs", name: "Outputs" },
  { id: "facts", name: "Facts" },
  { id: "more", name: "More details" },
];
const ids = (list: { id: string }[]) => list.map((section) => section.id);
const none = new Set<string>();

describe("optional sections: the count", () => {
  it("counts the optional sections that are empty and showing", () => {
    expect(arrange(SECTIONS, none, none, none).count).toBe(5);
  });
  it("leaves out the needed one, the filled ones and the hidden ones", () => {
    const filled = new Set(["inputs"]);
    expect(arrange(SECTIONS, filled, new Set(["facts"]), filled).count).toBe(3);
  });
  it("is 0 when everything is filled or hidden", () => {
    const all = new Set(["inputs", "response", "outputs", "facts", "more"]);
    expect(arrange(SECTIONS, all, none, all).count).toBe(0);
    expect(arrange(SECTIONS, none, all, none).count).toBe(0);
  });
});

describe("optional sections: what can be hidden", () => {
  it("never hides a needed section", () => {
    const state = arrange(SECTIONS, none, new Set(["prompt"]), none);
    expect(state.all.find((section) => section.id === "prompt")).toMatchObject({ hidden: false, hideable: false });
  });
  it("never hides a filled section, even one that was asked to hide", () => {
    const state = arrange(SECTIONS, new Set(["response"]), new Set(["response"]), none);
    expect(state.all.find((section) => section.id === "response")).toMatchObject({ hidden: false, hideable: false, filled: true });
  });
  it("lists hidden sections in the window's order", () => {
    expect(ids(arrange(SECTIONS, none, new Set(["facts", "inputs"]), none).hidden)).toEqual(["inputs", "facts"]);
  });
});

describe("optional sections: the order", () => {
  it("puts needed sections above the button and empty optional ones below, each in the window's order", () => {
    const state = arrange(SECTIONS, none, none, none);
    expect(ids(state.above)).toEqual(["prompt"]);
    expect(ids(state.below)).toEqual(["inputs", "response", "outputs", "facts", "more"]);
  });
  it("moves a filled section above the button once it is settled", () => {
    const filled = new Set(["response"]);
    expect(ids(arrange(SECTIONS, filled, none, filled).above)).toEqual(["prompt", "response"]);
  });
  it("leaves a filled section where it is until it is settled: not while the builder types", () => {
    const state = arrange(SECTIONS, new Set(["response"]), none, none);
    expect(ids(state.above)).toEqual(["prompt"]);
    expect(ids(state.below)).toContain("response");
  });
  it("moves an emptied section back below the same way", () => {
    expect(ids(arrange(SECTIONS, none, none, new Set(["response"])).above)).toEqual(["prompt"]);
  });
  it("keeps the window's order among the sections above", () => {
    const filled = new Set(["facts", "inputs"]);
    expect(ids(arrange(SECTIONS, filled, none, filled).above)).toEqual(["inputs", "prompt", "facts"]);
  });
});

describe("optional sections: what lasts for the visit", () => {
  beforeEach(() => forgetHidden());
  it("keeps hidden sections per tile", () => {
    keepHidden("tile-1", new Set(["facts"]));
    expect([...hiddenFor("tile-1")]).toEqual(["facts"]);
    expect([...hiddenFor("tile-2")]).toEqual([]);
  });
  it("forgets a tile once nothing is hidden", () => {
    keepHidden("tile-1", new Set(["facts"]));
    keepHidden("tile-1", new Set());
    expect(hiddenFor("tile-1").size).toBe(0);
  });
  it("keeps nothing without a key", () => {
    keepHidden(null, new Set(["facts"]));
    expect(hiddenFor(null).size).toBe(0);
  });
});
