/* RE-12: the step rule is written twice, here (`numberedSteps`) and in SQL (`build_step_ids`), because the database copies the steps
   of a build being made. Both are held to supabase/tests/re12-steps.json; supabase/tests/re12-makings.sql runs the other side. */
import { describe, expect, it } from "vitest";

import rule from "../../../supabase/tests/re12-steps.json";
import { numberedSteps } from "./graph";

describe("the step rule, as the database is held to it", () => {
  it.each(rule.cases.map((one) => [one.name, one] as const))("%s", (_name, one) => {
    expect(numberedSteps(one.nodes).map((node) => node.id)).toEqual(one.steps);
  });
});
