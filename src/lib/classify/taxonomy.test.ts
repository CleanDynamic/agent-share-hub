import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { TOOLS } from "@/lib/tools/registry";

import {
  FACETS,
  FIELD_VALUES,
  TAXONOMY,
  TAXONOMY_VERSION,
  STACK_VALUES,
  ancestorsOf,
  findAcross,
  findValues,
  isKnown,
  isTechnicalField,
  pathOf,
  valueByLabel,
  valueOf,
  type Facet,
} from "./taxonomy";

/** U+2014, written as a code so this file holds none. */
const EM_DASH = String.fromCharCode(0x2014);

describe("taxonomy: shape", () => {
  it("has a version", () => {
    expect(TAXONOMY_VERSION).toBe(2);
  });

  it("gives every id once per facet, in lowercase dotted slugs", () => {
    for (const facet of FACETS) {
      const ids = TAXONOMY[facet].map((value) => value.id);
      expect(new Set(ids).size, `${facet} ids are unique`).toBe(ids.length);
      for (const id of ids) expect(id, `${facet}:${id}`).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/);
    }
  });

  it("keeps a dash out of every label and synonym, and each parent real", () => {
    for (const facet of FACETS) {
      for (const value of TAXONOMY[facet]) {
        expect(value.label.includes(EM_DASH), value.label).toBe(false);
        expect(value.label.includes("!"), value.label).toBe(false);
        for (const synonym of value.synonyms) expect(synonym.includes(EM_DASH)).toBe(false);
        if (value.parent !== null) expect(isKnown(facet, value.parent), `${facet}:${value.id} parent`).toBe(true);
      }
    }
  });

  // CL-03 Part 3: no cap on search terms; none repeats its value's label.
  it("gives no value a search term that repeats its label, and keeps synonyms as the same list", () => {
    for (const facet of FACETS) {
      for (const value of TAXONOMY[facet]) {
        expect(value.searchTerms.map((s) => s.toLowerCase()), value.label).not.toContain(value.label.toLowerCase());
        expect(value.synonyms, value.label).toBe(value.searchTerms);
      }
    }
  });

  it("keeps every word people typed for today's ids, and a renamed value's old label", () => {
    const csv = readFileSync(resolve(__dirname, "data/old-search-terms.csv"), "utf8").trim().split("\n").slice(1);
    for (const line of csv) {
      const [list, id, terms] = line.split(",");
      const value = valueOf(list as Facet, id);
      for (const term of terms.split(";").map((one) => one.trim())) {
        expect([value?.label, ...(value?.searchTerms ?? [])].map((one) => one?.toLowerCase()), `${list}:${id}`).toContain(term.toLowerCase());
      }
    }
    expect(valueOf("task", "create.writing")?.label).toBe("Write text");
    expect(valueOf("task", "create.writing")?.searchTerms).toContain("Writing");
    expect(valueOf("technique", "retrieval-rag")?.searchTerms).toEqual(expect.arrayContaining(["Retrieval (RAG)", "RAG"]));
  });

  it("holds the depth limits: general Area, Field, Specialism; technical Domain to a fourth level", () => {
    for (const value of FIELD_VALUES) {
      if (value.branch === "general") expect(value.depth).toBeLessThanOrEqual(2);
      else expect(value.depth).toBeLessThanOrEqual(3);
    }
    // CL-03: Techniques gains its group headings from the register.
    for (const facet of ["task", "setting", "stack", "technique"] as const) for (const value of TAXONOMY[facet]) expect(value.depth).toBeLessThanOrEqual(1);
    for (const facet of FACETS.filter((f) => !["field", "task", "setting", "stack", "technique"].includes(f))) for (const value of TAXONOMY[facet]) expect(value.depth).toBe(0);
  });
});

describe("taxonomy: the lists", () => {
  it("has the seeded specialisms", () => {
    expect(pathOf("medicine.medical-research.clinical-text-mining")).toBe("Medicine and health › Medical research › Clinical text analysis");
    for (const id of ["finance.trading-and-investing.algorithmic-trading", "social.sociology.quantitative-methods", "education.secondary-teaching.assessment", "education.primary-teaching.lesson-planning"]) {
      expect(isKnown("field", id), id).toBe(true);
    }
  });

  it("names the technical branch as the prompt does", () => {
    expect(pathOf("ai-ml.retrieval.hybrid-search")).toBe("AI and machine learning › Retrieval systems › Hybrid search");
    expect(valueOf("field", "ai-ml")?.branch).toBe("technical");
    expect(isTechnicalField("ai-ml.retrieval")).toBe(true);
    expect(isTechnicalField("medicine.dentistry")).toBe(false);
    const subdomains = FIELD_VALUES.filter((value) => value.parent === "ai-ml");
    expect(subdomains).toHaveLength(17);
  });

  it("lets a subdomain with no niches be chosen as it is", () => {
    expect(valueOf("field", "security.identity-and-access")?.selectable).toBe(true);
    expect(FIELD_VALUES.some((value) => value.parent === "security.identity-and-access")).toBe(false);
  });

  it("keeps product names out of Field", () => {
    const names = ["chatgpt", "claude", "pytorch", "react", "stata"];
    for (const value of FIELD_VALUES) expect(names.includes(value.label.toLowerCase()), value.label).toBe(false);
  });

  it("makes Mathematics and data an entry point to the three technical domains", () => {
    const hits = findValues("field", "maths").map((value) => value.id);
    expect(hits[0]).toBe("maths-data");
    expect(hits).toEqual(expect.arrayContaining(["data", "sci-computing", "formal"]));
  });

  it("makes Engineering and technology an entry point to the whole technical branch", () => {
    const hits = findValues("field", "engineering and technology").map((value) => value.id);
    expect(hits[0]).toBe("engineering");
    expect(hits).toEqual(expect.arrayContaining(["ai-ml", "software", "security", "networking", "web-publishing"]));
    const technicalRoots = FIELD_VALUES.filter((value) => value.branch === "technical" && value.parent === null);
    expect(valueOf("field", "engineering")?.pointsTo).toHaveLength(technicalRoots.length);
  });

  it("lists the register's lists, with today's old values kept readable", () => {
    const groups = TAXONOMY.task.filter((value) => value.parent === null && !value.selectable).map((value) => value.label);
    expect(groups).toEqual(["Create", "Analyse", "Assess", "Find", "Organise", "Communicate", "Act"]);
    expect(TAXONOMY.setting.filter((value) => value.parent === null).map((value) => value.label)).toEqual(["Personal", "Education", "Research", "Work", "Public and community"]);
    // The register's rows, plus the old ids it no longer holds (kept to label old builds), plus implied technique headings.
    expect(TAXONOMY.built).toHaveLength(40 + 1);
    expect(TAXONOMY.technique).toHaveLength(97 + 3 + 7);
    expect(TAXONOMY.modality).toHaveLength(10);
    expect(TAXONOMY.method).toHaveLength(11 + 1);
    expect(TAXONOMY.autonomy.map((value) => value.label)).toEqual(["You direct each step", "Approval before each action", "Approval for selected actions", "No routine approval required", "Mixed controls"]);
    expect(TAXONOMY.cost).toHaveLength(6);
  });

  it("has Task and Technique groups that cannot be chosen themselves, and top-level tasks with nothing under them that can", () => {
    expect(valueOf("task", "create")?.selectable).toBe(false);
    expect(valueOf("task", "create.writing")?.selectable).toBe(true);
    // The register's note says "A heading" on every top-level task; one with nothing under it is a task to choose.
    expect(valueOf("task", "brainstorm-ideas")?.selectable).toBe(true);
    expect(valueOf("technique", "retrieval")).toMatchObject({ label: "Retrieval", selectable: false, parent: null });
    expect(valueOf("technique", "chunking")?.parent).toBe("retrieval");
  });

  it("keeps the old ids the register no longer holds readable, and never offers them", () => {
    for (const [facet, id, label] of [
      ["built", "spreadsheet-or-data-model", "Spreadsheet or data model"],
      ["technique", "classification", "Classification"],
      ["technique", "single-agent", "Single agent"],
      ["method", "local-models", "Local models"],
      ["stack", "models", "Models"],
      ["field", "software.backend-and-apis.rest-and-graphql-apis", "REST and GraphQL APIs"],
      ["field", "education.primary-teaching.lesson-planning", "Lesson planning"],
    ] as const) {
      expect(valueOf(facet, id), `${facet}:${id}`).toMatchObject({ label, legacy: true, selectable: false });
    }
    // A split keeps its place beside its successors.
    expect(valueOf("field", "software.backend-and-apis.rest-and-graphql-apis")?.parent).toBe("software.backend-and-apis");
    expect(findValues("field", "REST and GraphQL").map((value) => value.id)).not.toContain("software.backend-and-apis.rest-and-graphql-apis");
    expect(findAcross("Lesson planning").map((hit) => `${hit.facet}:${hit.value.id}`)).not.toContain("field:education.primary-teaching.lesson-planning");
  });

  it("never loads a left out row", () => {
    expect(TAXONOMY.built.some((value) => value.label === "Reproduction package")).toBe(false);
  });

  it("covers every tool already in the registry, once", () => {
    const labels = (name: string) => STACK_VALUES.filter((value) => value.label.toLowerCase() === name.toLowerCase());
    for (const tool of TOOLS) {
      const spellings = [tool.name, ...tool.aliases].map((s) => s.toLowerCase().replace(/[\s._-]+/g, ""));
      const present = STACK_VALUES.some((value) => [value.label, ...value.synonyms].some((s) => spellings.includes(s.toLowerCase().replace(/[\s._-]+/g, ""))));
      expect(present, tool.name).toBe(true);
    }
    // One entry per real product inside one group.
    const keys = STACK_VALUES.filter((value) => value.parent).map((value) => `${value.parent}|${value.label.toLowerCase()}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(labels("Claude").map((value) => value.parent).sort()).toEqual(["ai-applications-and-harnesses", "model-families"]);
    expect(labels("n8n")).toHaveLength(1);
    expect(labels("Ollama")).toHaveLength(1);
  });
});

describe("taxonomy: helpers", () => {
  it("finds by label prefix, then synonym prefix, then contains", () => {
    const hits = findValues("field", "retr").map((value) => value.label);
    expect(hits[0]).toBe("Retrieval systems");
    expect(findValues("task", "text an")[0].label).toBe("Analyse text");
  });

  it("is case-insensitive and reads synonyms", () => {
    expect(findValues("task", "NLP")[0].id).toBe("analyse.text-analysis-nlp");
    expect(findValues("technique", "rag")[0].label).toBe("Search-backed answers (RAG)");
    expect(findValues("field", "K8S")[0].label).toBe("Containers and orchestration");
    const dissertation = findValues("setting", "dissertation").map((value) => value.label);
    expect(dissertation).toEqual(expect.arrayContaining(["Undergraduate student", "Postgraduate student"]));
  });

  it("puts a prefix match above a contains match", () => {
    const hits = findValues("field", "search").map((value) => value.label);
    expect(hits.indexOf("Search optimisation")).toBeLessThan(hits.indexOf("Retrieval systems"));
  });

  it("returns nothing for empty text, and respects a limit", () => {
    expect(findValues("field", "  ")).toEqual([]);
    expect(findValues("field", "a", 8)).toHaveLength(8);
  });

  it("walks ancestors and paths", () => {
    expect(ancestorsOf("ai-ml.retrieval.hybrid-search")).toEqual(["ai-ml.retrieval", "ai-ml"]);
    expect(ancestorsOf("medicine")).toEqual([]);
    expect(pathOf("education.higher-education")).toBe("Education › Higher education");
  });

  it("knows what is known, and finds a label exactly", () => {
    expect(isKnown("field", "ai-ml")).toBe(true);
    expect(isKnown("field", "nope")).toBe(false);
    expect(isKnown("task", "ai-ml")).toBe(false);
    expect(valueByLabel("data", "health data")?.id).toBe("health-data");
  });

  it("maps a whole term across facets", () => {
    const stata = findAcross("Stata").map((hit) => `${hit.facet}:${hit.value.id}`);
    expect(stata).toContain("stack:applications.stata");
    const rag = findAcross("RAG").map((hit) => hit.facet);
    expect(rag).toEqual(expect.arrayContaining(["technique"]));
    expect(findAcross("x")).toEqual([]);
  });
});
