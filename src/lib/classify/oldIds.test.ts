import { describe, expect, it } from "vitest";

import { FROZEN_IDS } from "./frozenIds";
import { isLegacy, successorsOf } from "./oldIds";
import { FACETS, isKnown } from "./taxonomy";

describe("oldIds", () => {
  it("gives a split its successors in the same list, for the builder to choose from", () => {
    expect(successorsOf("built", "spreadsheet-or-data-model")).toEqual([
      { list: "built", id: "spreadsheet" },
      { list: "built", id: "data-schema-or-analytical-model" },
    ]);
    expect(successorsOf("field", "software.backend-and-apis.rest-and-graphql-apis").map((one) => one.id)).toEqual([
      "software.backend-and-apis.rest-apis",
      "software.backend-and-apis.graphql-apis",
    ]);
  });

  it("reads a successor in another list from its prefix", () => {
    expect(successorsOf("technique", "classification")).toEqual([{ list: "ai-function", id: "classification" }]);
    expect(successorsOf("method", "local-models")).toEqual([{ list: "execution", id: "on-your-device" }]);
    expect(successorsOf("cost", "free-plans-are-enough")).toEqual([{ list: "payment", id: "no-paid-service-required" }]);
  });

  it("marks the old age and cost bands, splits and old headings as legacy (Decision 7)", () => {
    for (const id of ["all-ages", "13-and-over", "18-and-over"]) expect(isLegacy("age", id)).toBe(true);
    for (const id of ["extra-usage-under-10-a-month", "extra-usage-10-to-50-a-month", "extra-usage-over-50-a-month"]) expect(isLegacy("cost", id)).toBe(true);
    expect(isLegacy("setting", "education.lecturer")).toBe(true);
    expect(isLegacy("stack", "models")).toBe(true);
    expect(successorsOf("age", "all-ages")).toEqual([]);
  });

  it("leaves a value whose id carries on alone", () => {
    expect(isLegacy("field", "ai-ml.retrieval.hybrid-search")).toBe(false);
    expect(isLegacy("stack", "models.claude")).toBe(false);
    expect(isLegacy("autonomy", "fully-autonomous")).toBe(false);
    expect(successorsOf("field", "education.primary-teaching.lesson-planning")).toEqual([]);
  });

  // CL-03: 77 migration rows are readable only. In the register's lists the register decides: the Languages heading carries
  // on there under the same id (one fewer), and its three moved Field rows are `legacy` (three more).
  it("names only ids that are frozen today, 79 in all", () => {
    let legacy = 0;
    for (const facet of FACETS) {
      for (const id of FROZEN_IDS[facet]) if (isLegacy(facet, id)) legacy += 1;
    }
    expect(legacy).toBe(79);
    expect(isLegacy("stack", "languages")).toBe(false);
    expect(isLegacy("field", "education.primary-teaching.lesson-planning")).toBe(true);
    for (const facet of FACETS) {
      for (const id of FROZEN_IDS[facet]) {
        for (const next of successorsOf(facet, id)) expect(next.id, `${facet}:${id}`).toMatch(/^[a-z0-9.-]+$/);
      }
    }
    expect(isKnown("age", "all-ages")).toBe(true);
  });
});
