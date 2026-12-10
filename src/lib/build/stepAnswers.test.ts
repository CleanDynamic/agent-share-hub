import { describe, expect, it } from "vitest";

import { testedByCheck } from "./graph";
import { onFinishLabel, onFinishOf, outcomeLabel, outcomeOf, testsLabel, testsOf, testsValue, whoLabel, whoOf } from "./stepAnswers";
import { cleanExtras } from "./tileExtras";

describe("SW-08: the new keys, read defensively", () => {
  it("reads on_finish, who and outcome, and nothing from a payload without them", () => {
    expect(onFinishOf({ on_finish: { how: "lead_merges", detail: " after review " } })).toEqual({ how: "lead_merges", detail: "after review" });
    expect(onFinishOf({ on_finish: { how: "nope" } })).toBeNull();
    expect(onFinishOf({})).toBeNull();
    expect(whoOf({ who: { by: "other", name: "Sam, the designer" } })).toEqual({ by: "other", name: "Sam, the designer" });
    expect(whoOf({ who: { by: "builder", name: "ignored" } })).toEqual({ by: "builder" });
    expect(outcomeOf({ outcome: { how: "as_planned", detail: "ignored" } })).toEqual({ how: "as_planned" });
    expect(outcomeOf(null)).toBeNull();
  });

  it("says each answer as one line", () => {
    expect(onFinishLabel({ how: "builder" })).toBe("The builder chooses");
    expect(whoLabel({ by: "other", name: "Sam" })).toBe("Sam");
    expect(whoLabel({ by: "other" })).toBe("Someone else");
    expect(outcomeLabel({ how: "changed", detail: "the logo was too small" })).toBe("Needed changes · the logo was too small");
  });

  it("reads tests as a piece or a session, and an older check's output use", () => {
    expect(testsOf({ tests: "n1" })).toEqual({ node: "n1" });
    expect(testsOf({ tests: "session:s2" })).toEqual({ session: "s2" });
    expect(testsOf({ tests: "session:" })).toBeNull();
    expect(testsValue({ session: "s2" })).toBe("session:s2");
    expect(testedByCheck({ uses: [{ kind: "output", node_id: "p2" }] })).toEqual({ node: "p2" });
    expect(testedByCheck({ tests: "n9", uses: [{ kind: "output", node_id: "p2" }] })).toEqual({ node: "n9" });
  });

  it("names what a check tested through the piece's label or the session's number", () => {
    const piece = (id: string) => (id === "p2" ? "Step 2" : id === "b1" ? "Ticket router · Built in Session 2" : null);
    const session = (key: string) => (key === "s2" ? 2 : null);
    expect(testsLabel({ node: "p2" }, piece, session)).toBe("Step 2");
    expect(testsLabel({ node: "b1" }, piece, session)).toBe("Ticket router · Built in Session 2");
    expect(testsLabel({ session: "s2" }, piece, session)).toBe("Session 2");
    expect(testsLabel({ node: "gone" }, piece, session)).toBeNull();
  });

  it("the extras writer takes each key on its own type and refuses what it is not", () => {
    expect(cleanExtras("team", { on_finish: { how: "kept" } })).toEqual({ on_finish: { how: "kept" } });
    expect(() => cleanExtras("team", { on_finish: { how: "kept", detail: "x".repeat(141) } })).toThrow(/140 characters/);
    expect(cleanExtras("manual_step", { who: { by: "other", name: "Sam" }, outcome: null })).toEqual({ who: { by: "other", name: "Sam" }, outcome: null });
    expect(() => cleanExtras("manual_step", { outcome: { how: "maybe" } })).toThrow();
    expect(cleanExtras("eval_run", { tests: "session:s1" })).toEqual({ tests: "session:s1" });
    expect(cleanExtras("eval_run", { tests: "" })).toEqual({ tests: null });
  });
});
