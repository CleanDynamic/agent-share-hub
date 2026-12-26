// RP-07: which sessions a build has to read, and which step is being read at a place in the scroll.
import { describe, expect, it } from "vitest";

import { view } from "@/components/build/stepViewer/testing";
import { LONG_SESSION, longBuild, longStep } from "../../../e2e/reposts/longBuild";
import { readerViewOf } from "@/pages/site/build/readerView";

import { nestNodes } from "./nodes";
import { drawOrder, findSteps, readSessionsOf, readingAt } from "./readSession";
import type { NodeTree } from "./types";

const long = () => {
  const { build, nodes } = longBuild("someone");
  return readerViewOf({ making: build.making as never }, nestNodes(nodes as never) as NodeTree[], new Map())!;
};

describe("the sessions", () => {
  it("have the build page's numbers, their harness and model, and their steps in order", () => {
    const sessions = readSessionsOf(view);
    expect(sessions).toHaveLength(8);
    const engine = sessions[2];
    expect([engine.number, engine.of, engine.title, engine.harness, engine.model]).toEqual([3, 8, "The engine", "Claude Code", "Opus 5.5"]);
    expect(engine.steps.map((entry) => entry.step.number)).toEqual(["4", "5", "6"]);
    expect(sessions.flatMap((session) => session.steps)).toHaveLength(view.steps.length);
  });

  it("leave out one with nothing to read, and keep the others' numbers", () => {
    const groups = (view.map.groups ?? []).map((group) => (group.number === 2 ? { ...group, stepNumbers: [] } : group));
    const sessions = readSessionsOf({ steps: view.steps, map: { groups } });
    expect(sessions.map((session) => session.number)).toEqual([1, 3, 4, 5, 6, 7, 8]);
    expect(sessions[0].of).toBe(8);
  });

  it("hold one step, three and eighty", () => {
    const sessions = readSessionsOf(long());
    expect(sessions.map((session) => [session.key, session.steps.length])).toEqual([[LONG_SESSION.pictures, 1], [LONG_SESSION.output, 3], [LONG_SESSION.eighty, 80]]);
    expect(sessions[2].steps[79].step.id).toBe(longStep(84));
    expect(sessions[0].steps[0].step.attachments).toHaveLength(6);
  });
});

describe("the step being read", () => {
  const place = { line: 80, height: 600, total: 3000 };
  it("is the last that starts above the line", () => {
    expect(readingAt({ ...place, tops: [20, 700, 1400], scrollTop: 0 })).toBe(0);
    expect(readingAt({ ...place, tops: [-600, 79, 780], scrollTop: 620 })).toBe(1);
    expect(readingAt({ ...place, tops: [-600, 81, 780], scrollTop: 618 })).toBe(0);
  });
  it("is the last at the very end, however short that step is", () => {
    expect(readingAt({ ...place, tops: [-2300, -900, 400], scrollTop: 2400 })).toBe(2);
    expect(readingAt({ ...place, tops: [-2300, -900, 400], scrollTop: 2397 })).toBe(2);
    expect(readingAt({ ...place, tops: [-2300, -900, 400], scrollTop: 2300 })).toBe(1);
  });
  it("is the first where nothing scrolls", () => {
    expect(readingAt({ line: 80, height: 900, total: 900, scrollTop: 0, tops: [20, 300, 500] })).toBe(0);
  });
});

describe("the order they are drawn in", () => {
  it("is the one asked for, then the ones either side, then the rest", () => {
    expect(drawOrder(6, 2)).toEqual([2, 3, 1, 4, 0, 5]);
    expect(drawOrder(3, 0)).toEqual([0, 1, 2]);
    expect(drawOrder(1, 0)).toEqual([0]);
    expect(drawOrder(80, 79)).toHaveLength(80);
  });
});

describe("a search", () => {
  const steps = [{ number: "4", title: "Write the engine" }, { number: "5", title: "Engine matches 40 cases" }, { number: "14", title: "Lay out the page" }];
  it("finds by number and by words of the title", () => {
    expect(findSteps(steps, "engine").map((step) => step.number)).toEqual(["4", "5"]);
    expect(findSteps(steps, "4").map((step) => step.number)).toEqual(["4", "5"]);
    expect(findSteps(steps, "step 14").map((step) => step.number)).toEqual(["14"]);
    expect(findSteps(steps, " ")).toHaveLength(3);
    expect(findSteps(steps, "nothing")).toEqual([]);
  });
});
