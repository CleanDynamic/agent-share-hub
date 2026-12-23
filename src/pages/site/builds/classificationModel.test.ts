// SV-13, CL-09: what a Classification card says. The claims: a value from three steps reads "From 3 steps"; one the builder
// gave reads "You said", a result they marked "You marked", a correction "Corrected"; a value links to the page filtered by its facet key, in
// the view the reader is on; blocked storage falls back to the default eight without throwing.

import { afterEach, describe, expect, it, vi } from "vitest";

import type { BuildsTableBuild } from "@/lib/build/gallery";
import { emptyClassification } from "@/lib/classify/facets";
import type { Classification } from "@/lib/classify/types";

import { DEFAULT_LABELS, LABEL_CHOICE_KEY, OLD_CHOICE_KEY, cardOf, readLabelChoice, writeLabelChoice } from "./classificationModel";

const build = (classifiedAs?: Classification): BuildsTableBuild => ({
  id: "b1", slug: "b1", title: "Call notes", shape: "workflow", madeWith: [], 
  publishedAt: "2025-01-01T09:00:00Z", rebuildCount: 0, maker: { handle: "maya", name: null }, open: { count: 0 }, ...(classifiedAs ? { classifiedAs } : null),
});

const href = (key: string) => `/builds?f=${encodeURIComponent(key)}`;
const row = (card: ReturnType<typeof cardOf>, name: string) => card.rows.find((entry) => entry.name === name)!;

function classified(): Classification {
  const c = emptyClassification();
  c.declared.field = [{ id: "marketing-and-sales" }];
  c.declared.task = [{ custom: "Call wrap-up" }];
  c.declared.data = [{ id: "personal-data" }];
  c.declared.stack = [{ custom: "Our CRM" }];
  c.derived.built = { values: ["automation-workflow"], from: ["t1", "t2", "t3"] };
  c.derived.technique = { values: ["single-agent"], from: ["t1"] };
  c.derived.cost = { values: ["extra-usage-under-10-a-month"], from: ["t2"] };
  c.derived.stack = { values: ["ai-applications.claude"], from: [] };
  c.disputes.cost = { values: ["needs-a-paid-plan"], reason: "I pay for it", at: "2026-10-01T00:00:00Z" };
  return c;
}

describe("the card", () => {
  it("says how many steps a worked-out value came from, and Worked out when the steps were not kept", () => {
    const card = cardOf(build(classified()), DEFAULT_LABELS, href);
    expect(row(card, "Result").source).toBe("From 3 steps");
    expect(row(card, "Made with").source).toBe("From 1 step");
    expect(row(card, "Tools").source).toBe("Worked out");
  });

  it("says You marked for a result the builder marked", () => {
    const c = classified();
    c.derived.built!.marked = true;
    expect(row(cardOf(build(c), DEFAULT_LABELS, href), "Result").source).toBe("You marked");
  });

  it("says You said for an answer and Corrected for a correction, and reads an old answer in its new list", () => {
    const card = cardOf(build(classified()), DEFAULT_LABELS, href);
    expect(row(card, "Subject").source).toBe("You said");
    expect(row(card, "Information").source).toBe("You said");
    expect(row(card, "Information").values.map((value) => value.label)).toEqual(["Personal data"]);
    expect(row(card, "Paid service").source).toBe("Corrected");
    expect(row(card, "Paid service").values.map((value) => value.label)).toEqual(["Paid subscription required"]);
  });

  it("never reads an old guess that a build is free, or that no cost was stated, as an answer", () => {
    for (const old of ["free-plans-are-enough", "needs-a-paid-plan", "cost-not-stated"]) {
      const c = emptyClassification();
      c.derived.cost = { values: [old], from: ["t1"] };
      expect(row(cardOf(build(c), DEFAULT_LABELS, href), "Paid service")).toMatchObject({ values: [], source: null, state: "Not recorded" });
    }
  });

  it("shows a state in place of an answer, and never a tool that is only mentioned", () => {
    const c = classified();
    c.declared.states.information = "not_shared";
    c.declared.data = [];
    c.declared.stack = [{ id: "languages.python", relation: "mentioned" }, { custom: "Our CRM" }];
    c.derived.stack = { values: ["ai-applications.claude", "languages.rust"], from: ["t1"], relations: { "ai-applications.claude": "used", "languages.rust": "mentioned" } };
    const card = cardOf(build(c), DEFAULT_LABELS, href);
    expect(row(card, "Information")).toMatchObject({ values: [], state: "Not shared", source: "You said" });
    expect(row(card, "Tools").values.map((value) => value.label)).toEqual(["Claude", "Our CRM"]);
  });

  it("links a listed value to the Table with its facet key, and leaves the maker's own words as text", () => {
    const card = cardOf(build(classified()), DEFAULT_LABELS, href);
    expect(row(card, "Subject").values[0].href).toBe(href("field:marketing-and-sales"));
    expect(row(card, "Task").values).toEqual([{ label: "Call wrap-up", href: null }]);
  });

  it("puts the maker's own tools after the derived ones", () => {
    const card = cardOf(build(classified()), DEFAULT_LABELS, href);
    expect(row(card, "Tools").values.map((value) => value.label)).toEqual(["Claude", "Our CRM"]);
    expect(row(card, "Tools").source).toBe("Worked out");
  });

  it("names the main result's kind and the builder, and shows only the labels chosen, in the card's order", () => {
    const card = cardOf(build(classified()), ["payment", "field"], href);
    expect(card.eyebrow).toBe("Automation workflow · @maya");
    expect(card.rows.map((entry) => entry.name)).toEqual(["Subject", "Paid service"]);
  });

  it("gives an unclassified build empty rows with no source and says nothing is faked", () => {
    const card = cardOf(build(), DEFAULT_LABELS, href);
    expect(card.rows).toHaveLength(8);
    expect(card.rows.every((entry) => entry.values.length === 0 && entry.source === null)).toBe(true);
    expect(card.eyebrow).toBe("Workflow · @maya");
  });
});

describe("the label choice", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("defaults to the picture's eight", () => {
    expect(readLabelChoice()).toEqual(["field", "task", "built", "technique", "autonomy", "stack", "information", "payment"]);
  });

  it("keeps the choice under a new versioned key, holding only label ids, and drops ids it does not know", () => {
    writeLabelChoice(["review", "payment"]);
    expect(LABEL_CHOICE_KEY).toBe("builds:labels:v1");
    expect(JSON.parse(localStorage.getItem(LABEL_CHOICE_KEY)!)).toEqual(["review", "payment"]);
    expect(readLabelChoice()).toEqual(["review", "payment"]);
    localStorage.setItem(LABEL_CHOICE_KEY, JSON.stringify(["review", "nonsense", 4]));
    expect(readLabelChoice()).toEqual(["review"]);
    localStorage.setItem(LABEL_CHOICE_KEY, "{not json");
    expect(readLabelChoice()).toEqual(DEFAULT_LABELS);
  });

  it("reads an old Facets shown choice as the labels that replaced it, until a new one is kept", () => {
    localStorage.setItem(OLD_CHOICE_KEY, JSON.stringify(["setting", "role", "modality", "data", "oversight", "age", "skill", "cost", "toString"]));
    expect(readLabelChoice()).toEqual(["use-context", "ai-making", "ai-when-used", "inputs-outputs", "information", "review", "content-notices", "code-changes", "setup", "payment"]);
    writeLabelChoice(["field"]);
    expect(readLabelChoice()).toEqual(["field"]);
    expect(JSON.parse(localStorage.getItem(OLD_CHOICE_KEY)!)).toContain("setting");
  });

  it("falls back to the default eight when storage is blocked, without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readLabelChoice()).toEqual(DEFAULT_LABELS);
    expect(() => writeLabelChoice(["review"])).not.toThrow();
  });
});
