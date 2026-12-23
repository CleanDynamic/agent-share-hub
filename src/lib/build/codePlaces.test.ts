import { describe, expect, it } from "vitest";

import { codeChoices, insideChoices, promptAbove, type PlaceStep } from "./codePlaces";

const steps: PlaceStep[] = [
  { id: "a", number: "1", kind: "prompt" },
  { id: "b", number: "2", kind: "manual" },
  { id: "c", number: "3", kind: "dataset" },
];
const next = (step: PlaceStep) => ({ sent: `${step.number}.2`, made: `${step.number}.4` });

describe("WD-12 Add code offers", () => {
  it("always offers a code prompt and written by hand, in that order", () => {
    const roles = codeChoices([], null, null, next).map((choice) => choice.role);
    expect(roles).toEqual(["prompt", "manual"]);
  });
  it("offers Send with and Made by only with a prompt at or above the insertion point", () => {
    expect(codeChoices(steps, "c", null, next).map((choice) => choice.role)).toEqual(["prompt", "sent", "made", "manual"]);
    expect(codeChoices([steps[1]], "b", null, next).map((choice) => choice.role)).toEqual(["prompt", "manual"]);
    expect(promptAbove([steps[1], steps[0]], "b")).toBeNull();
  });
  it("names the prompt's number and what the code becomes", () => {
    const sent = codeChoices(steps, "a", null, next).find((choice) => choice.role === "sent");
    expect(sent?.name).toBe("Send with Step 1");
    expect(sent?.line).toContain("1.2");
    expect(sent?.place).toEqual({ role: "sent", stepId: "a", stepNumber: "1" });
  });
  it("attaches by hand to the selected manual step, else asks for a new one", () => {
    expect(codeChoices(steps, "b", "b", next).at(-1)?.place.stepId).toBe("b");
    expect(codeChoices(steps, "b", "a", next).at(-1)?.place.stepId).toBeNull();
  });
});

import { codeWriteFor } from "./codePlaces";
import { codeRoleOf } from "./codeRole";
import type { NodeTree } from "./types";

const node = (id: string, type: string, payload: Record<string, unknown>, parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position: 1, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

describe("WD-12 each choice makes the node codeRoleOf says", () => {
  const base = [node("p", "prompt", { text: "go" }), node("m", "manual_step", {})];
  for (const place of [
    { role: "prompt", stepId: null, stepNumber: null },
    { role: "sent", stepId: "p", stepNumber: "1" },
    { role: "made", stepId: "p", stepNumber: "1" },
    { role: "manual", stepId: "m", stepNumber: "2" },
  ] as const) {
    it(place.role, () => {
      const { parentId, madeBy } = codeWriteFor(place, false, null);
      const made = node("c", "code", { source: "x", ...(madeBy ? { made_by: madeBy } : null) }, parentId);
      expect(codeRoleOf([...base, made], "c")).toBe(place.role);
    });
  }
  it("keeps several files of a code prompt together as the first's tiles, or apart", () => {
    const place = { role: "prompt", stepId: null, stepNumber: null } as const;
    expect(codeWriteFor(place, true, "first").parentId).toBe("first");
    expect(codeWriteFor(place, false, "first").parentId).toBeNull();
    expect(codeWriteFor(place, true, null).parentId).toBeNull();
  });
});

describe("TR-10 where a piece goes inside a step", () => {
  it("asks sent or made, with the number each takes, and by hand for code only", () => {
    expect(insideChoices("file", steps[0], true, next(steps[0])).map((choice) => [choice.role, choice.name, choice.line])).toEqual([
      ["sent", "Send with Step 1", "A file the model was given. It becomes 1.2."],
      ["made", "Came back from Step 1", "A file the harness wrote. It becomes 1.4."],
    ]);
    expect(insideChoices("code", steps[0], true, next(steps[0])).map((choice) => choice.role)).toEqual(["sent", "made", "manual"]);
  });
  it("offers no sending where the step takes none, and a manual step's own code once", () => {
    expect(insideChoices("file", steps[0], false, next(steps[0])).map((choice) => choice.role)).toEqual(["made"]);
    const own = insideChoices("code", steps[1], true, next(steps[1]));
    expect(own.map((choice) => choice.role)).toEqual(["made", "manual"]);
    expect(own[1].place.stepId).toBe("b");
  });
});
