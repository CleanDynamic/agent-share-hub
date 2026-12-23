import { describe, expect, it } from "vitest";

import { readReviews } from "./review";

const tile = (id: string, payload: Record<string, unknown>) => ({ id, payload, node: null });
const out = (id: string) => ({ kind: "output", node_id: id });
const values = (manual: ReturnType<typeof tile>[], results = [tile("r1", { uses: [out("p1")] })], isStatic = true) => readReviews({ manual, results, isStatic }).map((said) => said.value);

describe("readReviews", () => {
  it("every final output, once a step reviews each result of a static build", () => {
    const one = tile("m1", { text: "Checked the figures", uses: [out("p1")] });
    expect(values([one])).toEqual(["every-final-output-reviewed"]);
    const two = [tile("r1", { uses: [out("p1")] }), tile("r2", { uses: [out("p2")] })];
    expect(values([one], two)).toEqual([]);
    expect(values([one, tile("m2", { text: "Approved it", uses: [out("p2")] })], two)).toEqual(["every-final-output-reviewed"]);
  });

  it("a result that keeps running needs the step to say every", () => {
    expect(values([tile("m1", { text: "Checked it", uses: [out("p1")] })], undefined, false)).toEqual([]);
    expect(values([tile("m1", { text: "Read every reply before it goes", uses: [out("p1")] })], undefined, false)).toEqual(["every-final-output-reviewed"]);
  });

  it("after the result, a sample, an exception, and stopping a run", () => {
    expect(values([tile("m1", { text: "Reviewed it with the client", uses: [out("r1")] })], undefined, false)).toEqual(["review-after-completion"]);
    expect(values([tile("m1", { text: "Spot-check a few replies" })])).toEqual(["sampled-output-review"]);
    expect(values([tile("m1", { text: "Review anything flagged" })])).toEqual(["exceptions-reviewed"]);
    expect(values([tile("m1", { text: "Watch it live. I can stop the run." })])).toEqual(["human-monitoring-with-intervention"]);
  });

  it("nothing for a step that reviews nothing, and never No human review reported", () => {
    expect(values([tile("m1", { text: "Printed it", uses: [out("p1")] })])).toEqual([]);
    expect(values([])).toEqual([]);
  });
});
