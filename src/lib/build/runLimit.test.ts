// AG-09 Part 2: a limit is a kind and a number, in the kind's own words; review cycles only where a reviewer sends work back.
import { describe, expect, it } from "vitest";

import { LIMIT_UNITS, limitLabel, limitUnitsFor, runLimitOf, runLimitsOf } from "./runLimit";
import { layoutLinks, sendsWorkBack } from "./teamLinks";

describe("a typed limit (AG-09)", () => {
  it("says each kind in its own words, one and many", () => {
    expect(LIMIT_UNITS.map((of) => limitLabel({ n: 1, of }))).toEqual(["At most 1 time", "At most 1 review cycle", "At most 1 model turn", "At most 1 tool call", "At most 1 minute", "At most $1", "At most 1 retry", "At most 1 level of nesting", "At most 1 agent at once"]);
    expect(LIMIT_UNITS.map((of) => limitLabel({ n: 3, of }))).toEqual(["At most 3 times", "At most 3 review cycles", "At most 3 model turns", "At most 3 tool calls", "At most 3 minutes", "At most $3", "At most 3 retries", "At most 3 levels of nesting", "At most 3 agents at once"]);
  });

  it("offers review cycles only where work is sent back, and keeps one already held", () => {
    expect(limitUnitsFor(false)).not.toContain("cycles");
    expect(limitUnitsFor(true)).toContain("cycles");
    expect(limitUnitsFor(false, "cycles")).toContain("cycles");
    expect(limitUnitsFor(false)).toHaveLength(LIMIT_UNITS.length - 1);
  });

  it("takes any whole number from 1, one of each kind", () => {
    expect(runLimitOf({ n: 200, of: "times" })).toEqual({ n: 200, of: "times" });
    for (const bad of [{ n: 0, of: "times" }, { n: 1.5, of: "times" }, { n: "3", of: "times" }, { n: 3, of: "laps" }, null, []]) expect(runLimitOf(bad)).toBeNull();
    expect(runLimitsOf([{ n: 3, of: "times" }, { n: 4, of: "times" }, { n: 2, of: "usd" }])).toEqual([{ n: 3, of: "times" }, { n: 2, of: "usd" }]);
  });

  it("a team that reviews sends work back; one after another does not", () => {
    expect(sendsWorkBack(layoutLinks("review", ["a", "b"]))).toBe(true);
    expect(sendsWorkBack(layoutLinks("sequential", ["a", "b"]))).toBe(false);
    expect(sendsWorkBack([])).toBe(false);
  });
});
