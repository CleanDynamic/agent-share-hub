// SW-03b P2: a rebuild draft drawn by the composer's own List, with the rebuild's marks on its tiles.
//
// The claims: each step is the composer's step tile and each tile sent with it the composer's inner tile; a tile moved between
// steps reads "Moved · From Step 2.2" on its inner tile; a pair made by place alone reads as not sure; a step whose own words changed
// carries Changed in its header; and without marks the List draws none.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { groupedBuild } from "@/dev/fixtures/grouped";
import { ComposerList } from "@/pages/dev/ConnectedGrouped";
import { rebuildDraft } from "@/pages/dev/ConnectedGroupedFollowUp";

function show(withMarks: boolean) {
  const draft = rebuildDraft();
  const { steps, groups, making } = groupedBuild(draft.tree);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ComposerList steps={steps} groups={groups} making={making} phone={false} selectedId={null} tree={draft.tree} rebuildMarks={withMarks ? draft.marks : undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const tileNamed = (container: HTMLElement, label: string) => [...container.querySelectorAll<HTMLElement>('[role="group"]')].find((el) => el.getAttribute("aria-label")?.startsWith(label)) as HTMLElement;
const markOf = (tile: HTMLElement) => within(tile).queryAllByTestId("rebuild-mark").filter((mark) => mark.closest('[role="group"]') === tile);

describe("SW-03b P2: the rebuild draft in the composer's List", () => {
  it("draws each step as the composer's step tile and each tile sent with it as its inner tile", () => {
    const { container } = show(true);
    const steps = [...container.querySelectorAll('[data-testid="step-card"]')].map((el) => el.getAttribute("aria-label"));
    expect(steps.slice(0, 2)).toEqual(["Step 1: Plan the ticket router", "Step 2: Fix the router, then test it"]);
    const stepOne = tileNamed(container, "Step 1:");
    expect(within(stepOne).getAllByTestId("sent-with-tile").map((el) => el.getAttribute("aria-label")?.split(":")[0])).toEqual([
      "Step 1.2 · Dataset · Part of Step 1",
      "Step 1.3 · GitHub repository · Part of Step 1",
      "Step 1.4 · Code · Part of Step 1",
    ]);
    expect(within(stepOne).getAllByTestId("attachment-tile")).toHaveLength(1);
    expect(within(stepOne).getAllByTestId("output-tile")).toHaveLength(1);
  });

  it("a tile moved from Step 2 reads Moved, From Step 2.2, on its inner tile", () => {
    const { container } = show(true);
    const [mark] = markOf(tileNamed(container, "Step 1.4"));
    expect(mark.getAttribute("data-mark")).toBe("moved");
    expect(mark.textContent).toBe("Moved · From Step 2.2");
  });

  it("a pair made by place alone reads as not sure, and a tile edited where it stands as Changed", () => {
    const { container } = show(true);
    const [unsure] = markOf(tileNamed(container, "Step 1.3"));
    expect(unsure.getAttribute("data-mark")).toBe("unsure");
    expect(unsure.textContent).toBe("Not sure it is the same step");
    expect(markOf(tileNamed(container, "Step 1.2")).map((mark) => mark.getAttribute("data-mark"))).toEqual(["changed"]);
  });

  it("a step whose own words changed carries Changed in its header; an unchanged one carries nothing", () => {
    const { container } = show(true);
    expect(markOf(tileNamed(container, "Step 2:")).map((mark) => mark.textContent)).toEqual(["changed"]);
    expect(markOf(tileNamed(container, "Step 1:"))).toEqual([]);
  });

  it("without marks the List draws none", () => {
    const { container } = show(false);
    expect(container.querySelectorAll('[data-testid="rebuild-mark"]')).toHaveLength(0);
  });
});
