import { describe, expect, it } from "vitest";

import { stepsNote } from "./stepsNote";

describe("stepsNote", () => {
  it("names one step", () => expect(stepsNote([4])).toBe("Step 4"));
  it("joins two with and", () => expect(stepsNote([7, 4])).toBe("Steps 4 and 7"));
  it("joins two in a row with and, not a range", () => expect(stepsNote([4, 5])).toBe("Steps 4 and 5"));
  it("folds three or more in a row into a range", () => expect(stepsNote([5, 6, 7, 9])).toBe("Steps 5–7 and 9"));
  it("drops repeats", () => expect(stepsNote([4, 6, 5, 4, 9])).toBe("Steps 4–6 and 9"));
  it("lists three apart with commas", () => expect(stepsNote([1, 3, 5])).toBe("Steps 1, 3 and 5"));
});
