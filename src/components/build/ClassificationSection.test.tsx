import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { emptyClassification } from "@/lib/classify/facets";
import type { Classification } from "@/lib/classify/types";

import { ClassificationSection, pageSections } from "./ClassificationSection";

afterEach(cleanup);

const make = (over: Partial<Classification> = {}, declared: Partial<Classification["declared"]> = {}): Classification => ({ ...emptyClassification(), ...over, declared: { ...emptyClassification().declared, ...declared } });

const FULL = make(
  {
    derived: {
      built: { values: ["web-app"], from: ["n1"] },
      role: { values: ["both"], from: [] },
      technique: { values: ["prompt-chain", "evaluations"], from: [] },
      stack: { values: ["languages.python", "custom:Acme"], from: [] },
      skill: { values: ["some-setup"], from: [] },
      oversight: { values: ["every-output-reviewed"], from: [] },
      cost: { values: ["cost-not-stated"], from: [] },
    },
    disputes: { skill: { values: ["no-coding"], reason: "Wrote none", at: "2026-10-22T00:00:00Z" } },
  },
  { field: [{ id: "ai-ml.retrieval.hybrid-search" }], task: [{ id: "create.writing", primary: true }, { custom: "Sorting socks" }], setting: [{ id: "personal.hobby" }], data: [{ id: "personal-data" }], age: "13-and-over", stack: [{ id: "applications.stata" }] },
);

describe("ClassificationSection", () => {
  it("draws nothing for a build with no classification", () => {
    const { container, rerender } = render(<ClassificationSection classification={null} />);
    expect(container.textContent).toBe("");
    rerender(<ClassificationSection classification={emptyClassification()} />);
    expect(container.textContent).toBe("");
  });

  const rowOf = (section: HTMLElement, facet: string) => section.querySelector(`[data-facet='${facet}']`)?.closest('[data-ui="row"]') as HTMLElement | null;

  it("draws the reader's sections in order as rows, and counts the facts it draws", () => {
    expect(pageSections(FULL, false).map((section) => [section.id, section.rows.map((row) => row.list)])).toEqual([
      ["about", ["field", "task", "built", "use-context"]],
      ["made-with", ["technique", "stack"]],
      ["using", ["review"]],
      ["rebuild", ["code-changes"]],
      ["notices", ["information", "content-notices"]],
    ]);
    render(<ClassificationSection classification={FULL} />);
    const section = screen.getByRole("region", { name: "Classification" });
    const drawn = section.querySelectorAll('[data-ui="row"]').length;
    expect(within(section).getByRole("heading", { level: 2, name: `${drawn} facts` })).toBeTruthy();
    expect(within(section).getAllByRole("heading", { level: 3 }).map((head) => head.textContent)).toEqual(["About it", "Made with", "Using it", "To rebuild", "Notices"]);
    for (const words of ["Hybrid search", "Sorting socks", "Linked prompts", "Python", "Stata", "Acme"]) expect(section.textContent).toContain(words);
  });

  it("says where a worked-out value and a correction came from, and nothing for one the builder gave", () => {
    render(<ClassificationSection classification={make({ derived: FULL.derived, disputes: { technique: { values: ["evaluations"], reason: "Not linked", at: "2026-10-22T00:00:00Z" } } }, FULL.declared)} />);
    const section = screen.getByRole("region", { name: "Classification" });
    const mark = (list: string) => rowOf(section, list)?.querySelector("[data-testid='source-mark']")?.textContent ?? null;
    expect(mark("built")).toBe("From 1 step");
    expect(mark("technique")).toBe("Corrected");
    expect(rowOf(section, "technique")?.textContent).not.toContain("Linked prompts");
    expect(mark("field")).toBeNull();
  });

  it("puts one notice at the top, and says nobody has assessed a sensitive use", () => {
    render(<ClassificationSection classification={make({}, { sensitive_use: [{ id: "health-or-care-decisions" }], payment: [{ id: "usage-charges-apply" }] })} />);
    const notices = screen.getAllByTestId("classification-notice");
    expect(notices).toHaveLength(1);
    expect(notices[0].textContent).toMatch(/^Sensitive use: .+ · OpenBuilds has not assessed it\.$/);
  });

  it("shows a reader no unanswered row; the maker sees the ones only they can answer, and the way to them", () => {
    const sparse = make({ derived: { built: { values: ["dataset"], from: [] } } });
    const { unmount } = render(<ClassificationSection classification={sparse} />);
    expect(screen.queryByText("Not recorded")).toBeNull();
    unmount();
    render(<MemoryRouter><ClassificationSection classification={sparse} maker={{ editHref: "/compose/b1" }} /></MemoryRouter>);
    expect(screen.getByTestId("classification-open").getAttribute("href")).toBe("/compose/b1");
    const section = screen.getByRole("region", { name: "Classification" });
    for (const list of ["field", "task", "code-changes", "setup", "payment", "information", "content-notices"]) expect(rowOf(section, list)?.textContent).toContain("Not recorded");
    expect(section.querySelector("[data-facet='technique']")).toBeNull();
    // The head counts the rows that have values, not the unanswered ones.
    expect(within(section).getByRole("heading", { level: 2, name: "1 fact" })).toBeTruthy();
  });
});
