/* CL-01: ids that never change (Decision 6). This file stays for good: every later prompt keeps it green. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import { ca21Build } from "@/dev/fixtures/ca21";
import { ca22Build } from "@/dev/fixtures/ca22";
import { connectedTree } from "@/dev/fixtures/connected";
import { ihtBuild } from "@/dev/fixtures/iht";
import { visionClassificationBuilds } from "@/dev/fixtures/vision/builds-classification";
import { visionHomeItems } from "@/dev/fixtures/vision/home";

import { deriveClassification } from "./derive";
import { computeFacets, emptyClassification } from "./facets";
import { FROZEN_IDS } from "./frozenIds";
import { FACETS, TAXONOMY, ancestorsWithin, isTechnicalField, parse, pathOf, rootOf, valueOf, type TaxonomyValue } from "./taxonomy";
import type { Classification } from "./types";

describe("frozen ids", () => {
  it("lists every one of today's 703 ids, in every list", () => {
    expect(Object.keys(FROZEN_IDS).sort()).toEqual([...FACETS].sort());
    expect(FACETS.reduce((sum, facet) => sum + FROZEN_IDS[facet].length, 0)).toBe(703);
  });

  it("finds every frozen id in TAXONOMY, under its own list", () => {
    const missing: string[] = [];
    for (const facet of FACETS) {
      for (const id of FROZEN_IDS[facet]) {
        const value = valueOf(facet, id);
        if (!value || value.id !== id || value.facet !== facet) missing.push(`${facet}:${id}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("is the same list as the register's migration.csv", () => {
    const csv = readFileSync(resolve(__dirname, "../../../design/reference/classification/register/migration.csv"), "utf8");
    const rows = csv.trim().split("\n").slice(1).map((line) => line.split(",").slice(0, 2).join(":"));
    const frozen = FACETS.flatMap((facet) => FROZEN_IDS[facet].map((id) => `${facet}:${id}`));
    expect(new Set(rows).size).toBe(rows.length);
    expect([...rows].sort()).toEqual([...frozen].sort());
  });

  it("keeps the TAXONOMY ids unique within each list", () => {
    for (const facet of FACETS) {
      const ids = TAXONOMY[facet].map((value) => value.id);
      expect(new Set(ids).size, facet).toBe(ids.length);
    }
  });
});

/** Every fixture build's classification: those stored on fixture builds, and those worked out from fixture graphs. */
function fixtureClassifications(): [string, Classification][] {
  const fromTree = (tree: NodeTree[]): Classification => ({ ...emptyClassification(), derived: deriveClassification(buildSteps(tree), { tree }).derived });
  const out: [string, Classification][] = [
    ["iht", fromTree(ihtBuild.read.tree)],
    ["ca21", fromTree(ca21Build().tree)],
    ["ca22", fromTree(ca22Build().tree)],
    ["connected", fromTree(connectedTree)],
    // No fixture build declares a Field, Task or Setting, the lists whose ancestors matter most; this one does.
    [
      "declared",
      {
        ...emptyClassification(),
        declared: {
          ...emptyClassification().declared,
          field: [{ id: "ai-ml.retrieval.hybrid-search" }, { id: "medicine.medical-research.clinical-text-mining" }, { id: "education.primary-teaching.lesson-planning" }],
          task: [{ id: "create.code", primary: true }],
          setting: [{ id: "education.lecturer" }],
          data: [{ id: "health-data" }],
          age: "18-and-over",
          stack: [{ id: "languages.python" }, { id: "ai-applications.claude-code" }],
        },
      },
    ],
  ];
  visionClassificationBuilds().forEach((build) => {
    if (build.classifiedAs) out.push([`vision-classification:${build.id}`, build.classifiedAs]);
  });
  visionHomeItems.forEach((item, index) => {
    const c = (item as { classification?: Classification | null }).classification;
    if (c) out.push([`vision-home:${index}`, c]);
  });
  return out;
}

describe("explicit ids and parents", () => {
  const before = `
Education #education
  Primary teaching
    Lesson planning
Teaching tools #teaching-tools
`;
  // The same list after a move: Lesson planning now sits under Teaching tools, and keeps its id.
  const after = `
Education #education
  Primary teaching
Teaching tools #teaching-tools
  Lesson planning {education.primary-teaching.lesson-planning}
    Termly plans
`;
  const lookupOf = (values: TaxonomyValue[]) => (id: string) => values.find((value) => value.id === id) ?? null;

  it("keeps an id given a new parent, and its ancestors are the new parent's", () => {
    const old = parse("field", before, { headings: false });
    const moved = parse("field", after, { headings: false });
    const id = "education.primary-teaching.lesson-planning";
    expect(old.map((value) => value.id)).toContain(id);
    const value = moved.find((one) => one.label === "Lesson planning");
    expect(value?.id).toBe(id);
    expect(value?.parent).toBe("teaching-tools");
    expect(ancestorsWithin(id, lookupOf(old))).toEqual(["education.primary-teaching", "education"]);
    expect(ancestorsWithin(id, lookupOf(moved))).toEqual(["teaching-tools"]);
    // A value written under the moved one takes its id as its parent.
    const child = moved.find((one) => one.label === "Termly plans");
    expect(child?.parent).toBe(id);
    expect(ancestorsWithin(child?.id ?? "", lookupOf(moved))).toEqual([id, "teaching-tools"]);
  });

  it("walks extra browse parents after the main line, each once", () => {
    const values = parse("field", after, { headings: false }).map((value) => (value.label === "Lesson planning" ? { ...value, parents: ["education.primary-teaching", "teaching-tools"] } : value));
    expect(ancestorsWithin("education.primary-teaching.lesson-planning", lookupOf(values))).toEqual(["teaching-tools", "education.primary-teaching", "education"]);
  });

  it("finds roots and branches by walking parents, not by reading ids", () => {
    expect(rootOf("medicine.medical-research.clinical-text-mining")).toBe("medicine");
    expect(rootOf("medicine")).toBe("medicine");
    expect(rootOf("medicine.not-a-value")).toBeNull();
    expect(isTechnicalField("ai-ml.retrieval.hybrid-search")).toBe(true);
    expect(isTechnicalField("medicine.medical-research")).toBe(false);
    expect(pathOf("ai-ml.retrieval.hybrid-search")).toBe(FROZEN_PATH);
  });
});

/** The path this value showed before CL-01. */
const FROZEN_PATH = ["ai-ml", "ai-ml.retrieval", "ai-ml.retrieval.hybrid-search"].map((id) => valueOf("field", id)?.label).join(" \u203A ");

describe("computeFacets on the fixture builds", () => {
  it("is unchanged", () => {
    const facets = Object.fromEntries(fixtureClassifications().map(([name, c]) => [name, computeFacets(c)]));
    expect(Object.keys(facets).length).toBeGreaterThan(5);
    expect(facets).toMatchSnapshot();
  });
});
