/* CL-04 Part 3: cost estimates and the GBP bands. */

import { describe, expect, it } from "vitest";

import { gbpBandOf } from "./cost";
import { readClassification } from "./record";
import type { CostEstimate } from "./types";

const estimate = (over: Partial<CostEstimate> = {}): CostEstimate => ({
  stage: "run",
  amount: 20,
  currency: "GBP",
  unit: "per_month",
  quantity: null,
  workload: "One team, 200 runs a month",
  required: true,
  checked: "2026-12-19",
  source: "builder",
  excludes: "",
  ...over,
});

describe("gbpBandOf", () => {
  it("bands a monthly estimate in GBP", () => {
    expect(gbpBandOf(estimate({ amount: 4 }))).toBe("under_10");
    expect(gbpBandOf(estimate({ amount: 20 }))).toBe("10_to_50");
    expect(gbpBandOf(estimate({ amount: 80 }))).toBe("over_50");
    expect(gbpBandOf(estimate({ amount: 6, quantity: 3 }))).toBe("10_to_50");
  });

  it("shows no GBP band for an estimate in USD", () => {
    expect(gbpBandOf(estimate({ currency: "USD", amount: 20 }))).toBeNull();
  });

  it("never bands a run, token or one-off rate", () => {
    for (const unit of ["per_run", "per_1m_tokens", "one_off"] as const) expect(gbpBandOf(estimate({ unit }))).toBeNull();
  });

  it("bands a range only when both ends fall in one band", () => {
    expect(gbpBandOf(estimate({ amount: { min: 12, max: 40 } }))).toBe("10_to_50");
    expect(gbpBandOf(estimate({ amount: { min: 5, max: 40 } }))).toBeNull();
  });
});

describe("reading cost estimates", () => {
  it("keeps a complete estimate and never stores a band", () => {
    const read = readClassification({ version: 2, declared: { cost_estimates: [{ stage: "rebuild", amount: { min: 1, max: 3 }, currency: "usd", unit: "per_1m_tokens", quantity: 2, workload: "Ten prompts", required: false, checked: "2026-12-01", source: "https://example.com/pricing", excludes: "Hosting", band: "under_10" }] } });
    expect(read.declared.cost_estimates).toEqual([{ stage: "rebuild", amount: { min: 1, max: 3 }, currency: "USD", unit: "per_1m_tokens", quantity: 2, workload: "Ten prompts", required: false, checked: "2026-12-01", source: "https://example.com/pricing", excludes: "Hosting" }]);
  });

  it("drops an estimate with no stage, amount, currency or unit", () => {
    const read = readClassification({ version: 2, declared: { cost_estimates: [{ amount: 3, currency: "GBP", unit: "per_month" }, { stage: "use", amount: -1, currency: "GBP", unit: "per_month" }, { stage: "use", amount: 3, currency: "pounds", unit: "per_month" }, { stage: "use", amount: 3, currency: "GBP", unit: "weekly" }] } });
    expect(read.declared.cost_estimates).toEqual([]);
  });
});
