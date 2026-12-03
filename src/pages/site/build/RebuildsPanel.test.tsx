// CS-09 P5: "3 rebuilds" under the comments: title, builder, note and the first Δ line on each card; Lineage and Compare stay.

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { RebuildsPanel, REBUILDS_COPY, type RebuildCardView } from "./RebuildsPanel";

const card = (over: Partial<RebuildCardView> = {}): RebuildCardView => ({
  id: "r1", slug: "invoice-eu", title: "Invoice triage for the EU", handle: "sam", note: "Swapped the model to run locally.", delta: "Δ swapped model: Sonnet → Llama", ...over,
});

const renderPanel = (rebuilds: RebuildCardView[]) =>
  render(
    <MemoryRouter>
      <RebuildsPanel rebuilds={rebuilds} sourceSlug="invoice-triage" />
    </MemoryRouter>,
  );

describe("RebuildsPanel (CS-09)", () => {
  it("states the fact as its heading, with the singular for one", () => {
    expect(REBUILDS_COPY.heading(1)).toBe("1 rebuild");
    expect(REBUILDS_COPY.heading(3)).toBe("3 rebuilds");
    renderPanel([card(), card({ id: "r2", slug: "b" }), card({ id: "r3", slug: "c" })]);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("3 rebuilds");
  });

  it("draws nothing when nobody has rebuilt it", () => {
    renderPanel([]);
    expect(screen.queryByTestId("build-rebuilds-list")).toBeNull();
  });

  it("keeps the order it is given, and shows title, builder, note and first Δ line on each card", () => {
    renderPanel([card(), card({ id: "r2", slug: "second", title: "Second", handle: null, note: null, delta: null })]);
    const cards = screen.getAllByTestId("build-rebuilds-item");
    expect(cards.map((c) => within(c).getByTestId("build-rebuild-title").textContent)).toEqual(["Invoice triage for the EU", "Second"]);
    expect(within(cards[0]).getByTestId("build-rebuild-title").getAttribute("href")).toBe("/b2/invoice-eu");
    expect(within(cards[0]).getByText("by @sam")).toBeTruthy();
    expect(within(cards[0]).getByTestId("build-rebuild-note").textContent).toBe("Swapped the model to run locally.");
    expect(within(cards[0]).getByTestId("build-rebuild-delta").textContent).toBe("Δ swapped model: Sonnet → Llama");
    // A card with no note, builder or Δ line yet draws only what it has.
    expect(within(cards[1]).queryByTestId("build-rebuild-note")).toBeNull();
    expect(within(cards[1]).queryByTestId("build-rebuild-delta")).toBeNull();
    expect(within(cards[1]).queryByText(/^by @/)).toBeNull();
  });

  it("keeps Lineage and Compare, and shows no count, score or rank", () => {
    renderPanel([card()]);
    expect(screen.getByTestId("build-rebuilds-lineage").getAttribute("href")).toBe("/b2/invoice-triage/lineage");
    expect(screen.getByTestId("build-rebuild-compare").getAttribute("href")).toBe("/b2/invoice-triage/compare/invoice-eu");
    expect(screen.queryByText(/reproduc|score|best|top/i)).toBeNull();
  });
});
