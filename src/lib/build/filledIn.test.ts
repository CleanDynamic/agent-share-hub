import { describe, expect, it } from "vitest";

import { filledIn } from "./filledIn";
import type { StepRebuild } from "./stepRebuilds";

const rebuilt = (text: string) => ({ snapshot: { payload: { text } } }) as unknown as StepRebuild;

describe("filledIn (CN-12)", () => {
  const text = "Write a page for {bakery name}.\nKeep it short.";
  it("reads what rebuilds put in the variable, each once", () => {
    expect(filledIn(text, [rebuilt("Write a page for Crumb.\nKeep it short."), rebuilt("Write a page for Loaf.\nMake it long."), rebuilt("Write a page for Crumb.")])).toEqual(["Crumb", "Loaf"]);
  });
  it("says nothing when the line was rewritten, the variable kept, or the value is long", () => {
    expect(filledIn(text, [rebuilt("Design a site for Crumb."), rebuilt(text), rebuilt(`Write a page for ${"a".repeat(40)}.`)])).toEqual([]);
  });
  it("needs words round the variable, and a variable at all", () => {
    expect(filledIn("{all}", [rebuilt("anything")])).toEqual([]);
    expect(filledIn("no gaps", [rebuilt("no gaps")])).toEqual([]);
  });
  it("says three at most, and takes signs in a line as they are", () => {
    const line = "Cost (a+b)* for {who}?";
    expect(filledIn(line, ["A", "B", "C", "D"].map((who) => rebuilt(`Cost (a+b)* for ${who}?`)))).toEqual(["A", "B", "C"]);
  });
});
