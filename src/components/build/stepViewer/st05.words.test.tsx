// ST-05 Part 1: the step viewer's words are in its COPY objects, and none is said twice.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { stepViewerItemsOf } from "@/lib/build/stepViewer";

import { STEP_VIEWER_COPY, itemCounter, itemTitle, placeLine, stepMeta } from "./stepViewerCopy";
import { STEP, numberOf, rows, source, tree } from "./testing";

const files = readdirSync(__dirname).filter((name) => /\.tsx?$/.test(name) && !/\.test\.|^testing|Copy\.ts$/.test(name));
const items = stepViewerItemsOf(tree, { title: source().build.title, making: source().making }, rows);

describe("the step viewer's words", () => {
  it.each(files)("%s holds no words of its own", (name) => {
    const code = readFileSync(resolve(__dirname, name), "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    const inTags = [...code.matchAll(/>\s*([A-Z][a-z]+[a-z ]*)\s*<\//g)].map((match) => match[1]);
    const inProps = [...code.matchAll(/(?:aria-label|label|title|placeholder)=?\s*=\s*"([^"]+)"/g)].map((match) => match[1]);
    expect([...inTags, ...inProps]).toEqual([]);
  });

  it("says a step's place, counter, title and comment box from its item", () => {
    const step = items.find((item) => item.kind === "step" && item.id === STEP)!;
    if (step.kind !== "step") throw new Error("the engine is a step");
    const n = numberOf(STEP);
    const total = items.length - 1;
    expect(placeLine(step.place)).toBe(`Step ${n} of ${total} · Session 3 · Claude Code`);
    expect(stepMeta(step)).toBe(`25 Nov · ${step.entry.step.words} words`);
    expect(itemCounter(step)).toBe(`${n} / ${total}`);
    expect(itemTitle(step)).toBe(`Step ${n}, Write the engine from the rules table`);
    expect(STEP_VIEWER_COPY.commentOn(step.number)).toBe(`Comment on Step ${n}`);
    expect([itemCounter(items[total]), itemTitle(items[total])]).toEqual(["End", "Result"]);
    expect([STEP_VIEWER_COPY.endOfBuild(1), STEP_VIEWER_COPY.endOfBuild(total)]).toEqual(["End of the build · 1 step", `End of the build · ${total} steps`]);
  });
});
