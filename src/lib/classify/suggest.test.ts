import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";

import { build as ihtPost, nodes as ihtNodes } from "../../../e2e/build-page/build";

import { deriveClassification } from "./derive";
import { classificationLines } from "./lines";
import { emptyClassification } from "./facets";
import { suggestFor } from "./suggest";
import type { Classification } from "./types";

const ids = (facet: Parameters<typeof suggestFor>[0], texts: string[], chosen: Parameters<typeof suggestFor>[1]["chosen"] = [], derived?: Parameters<typeof suggestFor>[1]["derived"]) =>
  suggestFor(facet, { texts, chosen, derived }).map((value) => value.id);

describe("suggestFor", () => {
  it("matches the title, summary and prompts against labels and synonyms", () => {
    expect(ids("field", ["Hybrid search over our policy documents"])).toContain("ai-ml.retrieval.hybrid-search");
    expect(ids("field", ["An NLP pipeline"])).toContain("ai-ml.nlp");
    expect(ids("setting", ["Marking help for my dissertation"])).toEqual(expect.arrayContaining(["education.undergraduate-student", "education.postgraduate-student"]));
    expect(ids("stack", ["Built in Python with Stata exports"])).toEqual(expect.arrayContaining(["languages.python", "applications.stata"]));
  });

  it("suggests at most three, best first, and never what is chosen", () => {
    const text = ["Dentistry, nutrition, pharmacy, nursing and veterinary care"];
    expect(suggestFor("field", { texts: text, chosen: [] })).toHaveLength(3);
    const first = suggestFor("field", { texts: text, chosen: [] })[0];
    expect(ids("field", text, [{ id: first.id }])).not.toContain(first.id);
  });

  it("suggests from the derivation: an image result suggests the Task Images", () => {
    expect(ids("task", [], [], { built: { values: ["image-set"], from: [] } })).toContain("create.images");
    expect(ids("task", [], [{ id: "create.images", primary: true }], { built: { values: ["image-set"], from: [] } })).not.toContain("create.images");
  });

  it("suggests Data handled from the words people use, and nothing from empty text", () => {
    expect(ids("data", ["Summarises patient letters"])).toContain("health-data");
    expect(ids("data", ["A poem"])).toEqual([]);
    expect(ids("field", [""])).toEqual([]);
  });

  it("ignores words too common to mean anything alone", () => {
    expect(ids("field", ["data code app tool"])).toEqual([]);
  });
});

describe("suggestFor: suggestions that need context (CL-03 Part 5)", () => {
  it("skips a match straight after a number or a percentage: \"36% charity rate\" suggests nothing", () => {
    for (const facet of ["field", "task", "setting"] as const) {
      expect(ids(facet, ["36% charity rate"]), facet).toEqual([]);
      expect(suggestFor(facet, { texts: [], prompts: ["the 36% charity rate", "rateFor with the 36% charity rate"], chosen: [] }).map((value) => value.id), facet).toEqual([]);
    }
    expect(ids("field", ["A charity rate"])).toContain("community.charities");
  });

  it("counts a single word from one prompt only when the title or summary, or a second prompt, agrees", () => {
    const once = { texts: ["A planning sheet"], prompts: ["Draw it in navy for the dentistry team"], chosen: [] };
    expect(suggestFor("field", once).map((value) => value.id)).not.toContain("medicine.dentistry");
    const twice = { ...once, prompts: [...once.prompts, "Add a dentistry glossary"] };
    expect(suggestFor("field", twice).map((value) => value.id)).toContain("medicine.dentistry");
    const titled = { ...once, texts: ["A dentistry planning sheet"] };
    expect(suggestFor("field", titled).map((value) => value.id)).toContain("medicine.dentistry");
    // Two or more words together are context of their own.
    expect(suggestFor("field", { texts: [], prompts: ["Use hybrid search over the files"], chosen: [] }).map((value) => value.id)).toContain("ai-ml.retrieval.hybrid-search");
  });

  it("never suggests Write code from a web app or a script: that is how the build was made", () => {
    for (const built of ["web-app", "script-or-tool"]) expect(ids("task", [], [], { built: { values: [built], from: [] } })).not.toContain("create.code");
    expect(ids("task", [], [], { built: { values: ["video"], from: [] } })).toContain("create.video");
    // Classification and Extraction are AI functions now: a technique alone suggests nothing.
    expect(ids("task", [], [], { technique: { values: ["classification", "extraction"], from: [] } })).toEqual([]);
    expect(ids("task", [], [], { ["ai-function" as "built"]: { values: ["classification", "information-extraction"], from: [] } })).toEqual(["organise.classifying-and-routing", "organise.extracting-data"]);
  });

  it("gives the inheritance tax build Tax first, and nothing from \"36% charity rate\", Write code or Classify and route", () => {
    const tree = nestNodes(ihtNodes as never) as NodeTree[];
    const steps = buildSteps(tree);
    const prompts = steps.flatMap((step) => (step.kind === "prompt" ? [(step as { text: string }).text] : []));
    const input = { texts: [ihtPost.title, ihtPost.outcome], prompts, derived: deriveClassification(steps, { tree }).derived, chosen: [] };
    const field = suggestFor("field", input).map((value) => value.id);
    const task = suggestFor("task", input).map((value) => value.id);
    expect(field[0]).toBe("finance.tax");
    expect(task).not.toContain("create.code");
    expect(task).not.toContain("organise.classifying-and-routing");
    // The two prompts that say "36% charity rate" alone suggest no Charities; "charity share" (Step 17) and the chart's
    // "charity" label (Step 20) are two more prompts, so the rule as written still offers it second.
    const rated = prompts.filter((text) => text.includes("36% charity rate"));
    expect(rated).toHaveLength(2);
    expect(suggestFor("field", { ...input, prompts: rated }).map((value) => value.id)).not.toContain("community.charities");
    expect(field).toEqual(["finance.tax", "community.charities"]);
  });

  // CL-03 Part 5 asks for Tax and Personal finance, and Analyse numbers and statistics with Write text. No word in the
  // build or the register's search terms reaches Personal finance or Analyse numbers and statistics, and none is invented.
  it.todo("gives the inheritance tax build Personal finance, and Analyse numbers and statistics with Write text");
});

describe("classificationLines", () => {
  const make = (over: Partial<Classification> = {}, declared: Partial<Classification["declared"]> = {}): Classification => ({ ...emptyClassification(), ...over, declared: { ...emptyClassification().declared, ...declared } });

  it("gives nothing for a build with no classification", () => {
    expect(classificationLines(null)).toEqual({ line1: [], line2: [] });
    expect(classificationLines(emptyClassification())).toEqual({ line1: [], line2: [] });
  });

  it("builds line one from two tools, What was built, Role of AI and Skill needed", () => {
    const c = make({
      derived: {
        stack: { values: ["ai-applications.claude-code", "data-storage.supabase", "languages.python"], from: [] },
        built: { values: ["web-app", "dataset"], from: [] },
        role: { values: ["both"], from: [] },
        skill: { values: ["some-setup"], from: [] },
      },
    });
    expect(classificationLines(c).line1).toEqual(["Claude Code + Supabase", "Web app", "Both", "Some setup"]);
  });

  it("leaves out any value that is not set, and counts the maker's own stack entry", () => {
    const c = make({ derived: { skill: { values: ["no-coding"], from: [] } } }, { stack: [{ custom: "Acme" }] });
    expect(classificationLines(c).line1).toEqual(["Acme", "No coding"]);
  });

  it("shows a disputed value in place of the derived one", () => {
    const c = make({ derived: { skill: { values: ["some-setup"], from: [] } }, disputes: { skill: { values: ["no-coding"], reason: "x", at: "" } } });
    expect(classificationLines(c).line1).toEqual(["No coding"]);
  });

  it("builds line two from the Field, the primary Task and the first Setting", () => {
    const c = make({}, {
      field: [{ id: "ai-ml.retrieval.hybrid-search" }, { id: "law" }],
      task: [{ id: "find.literature-review" }, { id: "create.writing", primary: true }],
      setting: [{ custom: "A choir" }, { id: "personal.hobby" }],
    });
    expect(classificationLines(c).line2).toEqual(["Hybrid search", "Write text", "A choir"]);
  });

});
