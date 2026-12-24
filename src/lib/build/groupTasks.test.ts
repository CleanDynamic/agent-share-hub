import { describe, expect, it } from "vitest";

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { withTasks } from "../../../e2e/fixtures/map-visualiser/loops";
import { buildLinksOf } from "./buildLinks";
import { linesInView, manyTasks, taskCount, taskLines } from "./groupTasks";
import { linkGroupsOf, type StartedGroup } from "./linkGroups";
import { nestNodes } from "./nodes";
import { builtBySession } from "./placement";
import { readerViewOf } from "@/pages/site/build/readerView";

const groupOf = (n: number, missing = 0) => {
  const { cli } = MAP_VISUALISER_BUILDS;
  const build = withTasks({ making: cli.build.making as unknown, nodes: cli.nodes as never }, n, missing);
  const tree = nestNodes(build.nodes as never);
  const view = readerViewOf({ making: build.making as never }, tree, new Map())!;
  const steps = view.steps.map((entry) => entry.step);
  return linkGroupsOf(buildLinksOf(build.making as never), { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat() }).all.find((group) => group.kind === "started") as StartedGroup;
};
const names = (lines: ReturnType<typeof taskLines>) => lines.flatMap((line) => (line.kind === "task" ? [line.name] : []));

describe("a group's tasks as a list", () => {
  it("is a list of its own past ten", () => {
    expect([manyTasks(groupOf(6)), manyTasks(groupOf(10)), manyTasks(groupOf(11)), manyTasks(groupOf(120, 115))]).toEqual([false, false, true, false]);
  });

  it("stands under the setup each started from, every one once", () => {
    const group = groupOf(120);
    const lines = taskLines(group);
    expect(lines.filter((line) => line.kind === "setup").map((line) => [line.name, line.kind === "setup" && line.count])).toEqual([["Issue reader · v1", 80], ["Repro writer · v1", 40]]);
    expect(names(lines)).toHaveLength(taskCount(group));
    expect(new Set(lines.map((line) => line.key)).size).toBe(lines.length);
  });

  it("finds by words in any order, by what came back, and by setup; a setup with none is left out", () => {
    const group = groupOf(120);
    expect(names(taskLines(group, "TYPO key"))).toEqual(["Issue 230: a typo in a key is silent"]);
    expect(names(taskLines(group, "repro writer")).length).toBe(40);
    expect(taskLines(group, "issue 341").filter((line) => line.kind === "setup")).toHaveLength(1);
    expect(taskLines(group, "nothing like it")).toEqual([]);
  });

  it("draws the lines in view and a few either side", () => {
    const heights = Array.from({ length: 120 }, () => 60);
    expect(linesInView(heights, 0, 600)).toEqual({ from: 0, to: 16, before: 0, total: 7200 });
    expect(linesInView(heights, 3000, 600)).toEqual({ from: 44, to: 66, before: 2640, total: 7200 });
    // Scrolled past the end of a list a search has just made short.
    expect(linesInView([60, 60], 5000, 600)).toMatchObject({ from: 0, to: 2, before: 0 });
    expect(linesInView([], 0, 600)).toEqual({ from: 0, to: 0, before: 0, total: 0 });
  });
});
