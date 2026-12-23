import { describe, expect, it } from "vitest";

import { parseStepUseId, stepUseId } from "./stepUse";

describe("stepUse (CN-12)", () => {
  const a = "0b8f2f4e-1111-4222-8333-444455556666";
  const b = "1c9f2f4e-1111-4222-8333-444455556666";
  it("reads back what it wrote, and refuses anything else", () => {
    expect(parseStepUseId(stepUseId(a, b))).toEqual(expect.objectContaining({ own: a, other: b }));
    for (const bad of ["", "step:", `step:${a}`, `${a}:${b}`]) expect(parseStepUseId(bad)).toBeNull();
  });
});
