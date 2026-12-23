import { describe, expect, it } from "vitest";

import { valueOf, type List } from "@/lib/classify/taxonomy";

import { ARCHITECTURE_LISTS, MODEL_FACT_IDS, listedModel, modelFacts, sizeBand, sizeLine, weightsOf } from "./facts";
import { modelById } from "./registry";

describe("CL-10: a model's facts", () => {
  it("are kept for listed models only, each with its source and the day it was read", () => {
    for (const id of MODEL_FACT_IDS) {
      const facts = modelFacts(id)!;
      expect(modelById(id), id).toBeTruthy();
      expect(facts.source, id).toMatch(/^https:\/\//);
      expect(facts.checked, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (facts.active_parameters) expect(facts.active_parameters, id).toBeLessThan(facts.total_parameters ?? 0);
      for (const list of ARCHITECTURE_LISTS) {
        const value = facts.architecture?.[list];
        if (value) expect(valueOf(list as List, value), `${id} ${value}`).toBeTruthy();
      }
    }
  });

  it("gives a band from the total size, and none when the size is unknown", () => {
    const B = 1_000_000_000;
    expect([0.5, 1, 3, 10, 30, 100, 117].map((size) => sizeBand(size * B))).toEqual(["Under 1B", "1B to 3B", "3B to 10B", "10B to 30B", "30B to 100B", "30B to 100B", "Over 100B"]);
    for (const unknown of [null, undefined, 0, Number.NaN]) expect(sizeBand(unknown)).toBeNull();
    expect(sizeLine("gpt-oss-120b")).toMatch(/: over 100B parameters$/);
    expect(sizeLine("opus-5")).toBeNull();
    expect(sizeLine("nobody-knows")).toBeNull();
  });

  it("leaves weights unknown when no documentation was read, never hosted", () => {
    expect(weightsOf(listedModel("opus-5")!)).toBe("hosted");
    expect(weightsOf(listedModel("gpt-oss-120b")!)).toBe("downloadable");
    const unread = modelById("gpt-5-5") ?? modelById("gemini-3-pro");
    if (unread) expect(weightsOf(unread)).toBeNull();
    expect(listedModel("a model nobody lists")).toBeNull();
  });
});
