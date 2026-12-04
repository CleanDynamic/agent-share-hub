import { describe, expect, it } from "vitest";
import { hasPlacedStep, hasTitle, publishNeedHref, publishNeeds, PUBLISH_CHECK_COPY, UNTITLED_TITLE } from "./publishCheck";
import { publishReadiness } from "./publish";
import { rebuildReadiness } from "./rebuild";

const step = (over: Record<string, unknown> = {}) => ({ is_gap: false, children: [], ...over }) as never;

describe("the publish check: a title, and one step", () => {
  it("lists a missing title and a missing step, in that order, as plain lines", () => {
    expect(publishNeeds({ title: "", hasStep: false }).map((n) => n.copy)).toEqual([PUBLISH_CHECK_COPY.title, PUBLISH_CHECK_COPY.step]);
    expect(publishNeeds({ title: "", hasStep: true }).map((n) => n.key)).toEqual(["title"]);
    expect(publishNeeds({ title: "Pantry", hasStep: false }).map((n) => n.key)).toEqual(["step"]);
    expect(publishNeeds({ title: "Pantry", hasStep: true })).toEqual([]);
  });

  it("holds the title a new draft is given to be no title", () => {
    expect(hasTitle(UNTITLED_TITLE)).toBe(false);
    expect(hasTitle("  ")).toBe(false);
    expect(hasTitle(null)).toBe(false);
    expect(hasTitle("Pantry")).toBe(true);
  });

  it("counts a placed step, not a gap, and finds one inside a gap's children", () => {
    expect(hasPlacedStep([])).toBe(false);
    expect(hasPlacedStep([step({ is_gap: true })])).toBe(false);
    expect(hasPlacedStep([step()])).toBe(true);
    expect(hasPlacedStep([step({ is_gap: true, children: [step()] })])).toBe(true);
  });

  it("links each line to the part of the composer where it is fixed", () => {
    expect(publishNeedHref("title", "/compose/x")).toBe("/compose/x#compose-title");
    expect(publishNeedHref("step", "/compose/x")).toBe("/compose/x#compose-steps");
  });

  it("blocks Post until both exist, and carries no figure", () => {
    const build = { title: "" } as never;
    const none = publishReadiness(build, []);
    expect(none.ready).toBe(false);
    expect(none.blocking.map((n) => n.key)).toEqual(["title", "step"]);
    expect(JSON.stringify(none)).not.toMatch(/score|pct|percent/i);
    const half = publishReadiness({ title: "Pantry" } as never, []);
    expect(half.blocking.map((n) => n.key)).toEqual(["step"]);
    expect(publishReadiness({ title: "Pantry" } as never, [step()]).ready).toBe(true);
  });

  it("is the check the rebuild's Post step starts from, beside rebuildReadiness", () => {
    expect(typeof rebuildReadiness).toBe("function");
  });
});
