// UX-03 P4: the build page's Classification: provenance named on each value, and nothing empty for a reader.

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { emptyClassification } from "@/lib/classify/facets";
import type { Classification } from "@/lib/classify/types";

import { ClassificationSection } from "./ClassificationSection";

afterEach(cleanup);

const make = (over: Partial<Classification> = {}, declared: Partial<Classification["declared"]> = {}): Classification => ({ ...emptyClassification(), ...over, declared: { ...emptyClassification().declared, ...declared } });

const DERIVED_ONLY = make({ derived: { built: { values: ["web-app"], from: ["n1"] }, technique: { values: ["prompt-chain"], from: [] } } });
const BOTH = make({ derived: { built: { values: ["web-app"], from: ["n1"] } } }, { field: [{ id: "ai-ml.retrieval.hybrid-search" }] });

const draw = (classification: Classification, maker?: { editHref: string }) =>
  render(
    <MemoryRouter>
      <ClassificationSection classification={classification} maker={maker} />
    </MemoryRouter>,
  );

/* CL-09: a value names where it came from in a mark under it ("From 1 step"), a value the builder gave carries nothing, and
   an empty row says Not recorded, to the maker only. The three claims stay. */
const row = (facet: string) => screen.getByRole("region", { name: "Classification" }).querySelector(`[data-facet='${facet}']`)?.closest('[data-ui="row"]') as HTMLElement | null;

describe("UX-03 P4: provenance, on each value", () => {
  it("shows a reader with only derived values those values with their steps, and nothing not recorded", () => {
    draw(DERIVED_ONLY);
    expect(within(row("built") as HTMLElement).getByText("From 1 step")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Classification" }).textContent).not.toContain("Not recorded");
  });

  it("names a derived value's provenance and leaves a stated one plain", () => {
    draw(BOTH);
    expect(within(row("field") as HTMLElement).getByText("Hybrid search")).toBeTruthy();
    expect((row("field") as HTMLElement).textContent).not.toMatch(/From \d|Corrected/);
    expect(within(row("built") as HTMLElement).getByText("From 1 step")).toBeTruthy();
  });

  it("shows the maker, on their own build, Not recorded for each empty row only they can answer, and where to fill it", () => {
    draw(DERIVED_ONLY, { editHref: "/compose/b1" });
    for (const facet of ["field", "task", "code-changes", "information"]) {
      expect((row(facet) as HTMLElement).textContent).toContain("Not recorded");
    }
    expect(screen.getByTestId("classification-open").getAttribute("href")).toBe("/compose/b1");
  });
});
