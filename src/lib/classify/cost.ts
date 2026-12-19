/* CL-04 Part 3 (Decision 16): the GBP bands, for display only. PURE.

   A band is worked out from a monthly estimate in GBP, every time it is shown. It is never stored, never offered as a
   value and never multiplied out of a day, run or token rate (CL-02). Any other currency or unit has no band. A range
   whose two ends fall in different bands has none either: the band would claim more than the builder said. */

import type { CostEstimate } from "./types";

export type GbpBand = "under_10" | "10_to_50" | "over_50";

export const GBP_BAND_COPY: Readonly<Record<GbpBand, string>> = {
  under_10: "Under £10 a month",
  "10_to_50": "£10 to £50 a month",
  over_50: "Over £50 a month",
};

/** The edges of today's derived bands (`derive.ts`): under 10, 10 to 50, over 50. */
const bandOfAmount = (pounds: number): GbpBand => (pounds < 10 ? "under_10" : pounds <= 50 ? "10_to_50" : "over_50");

/** The band of a monthly estimate in GBP, or null for anything else. */
export function gbpBandOf(estimate: CostEstimate): GbpBand | null {
  if (estimate.currency !== "GBP" || estimate.unit !== "per_month") return null;
  const times = estimate.quantity ?? 1;
  const { amount } = estimate;
  if (typeof amount === "number") return bandOfAmount(amount * times);
  const low = bandOfAmount(amount.min * times);
  return low === bandOfAmount(amount.max * times) ? low : null;
}
