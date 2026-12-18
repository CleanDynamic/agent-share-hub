import { describe, expect, it } from "vitest";

import { DATASET_STATE_LABEL } from "@/lib/build/sourceTiles";

import { ANSWER_STATES, STATES_COPY, stateOf } from "./states";

describe("the answer states (CL-00 Part 2)", () => {
  it("are the step windows' four, with the step windows' words", () => {
    expect([...ANSWER_STATES]).toEqual(["not_recorded", "unknown", "not_applicable", "not_shared"]);
    expect(STATES_COPY).toEqual({ not_recorded: "Not recorded", unknown: "Unknown", not_applicable: "Not applicable", not_shared: "Not shared" });
    expect(STATES_COPY).toBe(DATASET_STATE_LABEL);
  });

  it("reads the audits' not_stated as Not recorded", () => {
    expect(stateOf("not_stated")).toBe("not_recorded");
    expect(stateOf("Not stated")).toBe("not_recorded");
    expect(stateOf("not-stated")).toBe("not_recorded");
  });

  it("reads today's cost-not-stated as Not recorded", () => {
    expect(stateOf("cost-not-stated")).toBe("not_recorded");
  });

  it("reads the four states in any of the audits' spellings", () => {
    for (const state of ANSWER_STATES) expect(stateOf(state)).toBe(state);
    expect(stateOf("Not applicable")).toBe("not_applicable");
    expect(stateOf("not shared")).toBe("not_shared");
  });

  it("gives no state for an answer or a value", () => {
    expect(stateOf("stated")).toBeNull();
    expect(stateOf("no-review")).toBeNull();
    expect(stateOf("free-plans-are-enough")).toBeNull();
    expect(stateOf("")).toBeNull();
    expect(stateOf(null)).toBeNull();
    expect(stateOf(3)).toBeNull();
  });
});
