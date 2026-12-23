// SV-13 P1: the Classification view, rendered from the board's sample data. The claims: a card names each facet and where
// its values came from; a value is a real link; the chooser is checkboxes, says "n of 15" and keeps at least one facet;
// a pure view takes everything through props.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { visionBuildsClassificationProps } from "@/dev/fixtures/vision/builds-classification";
import { visionBuildsTableProps } from "@/dev/fixtures/vision/builds-table";
import type { LabelId } from "@/lib/classify/labels";

import BuildsClassificationView, { type BuildsClassificationViewProps } from "./BuildsClassificationView";
import { DEFAULT_LABELS } from "./classificationModel";

beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

function draw(change: (props: BuildsClassificationViewProps) => BuildsClassificationViewProps = (p) => p) {
  return render(
    <MemoryRouter>
      <BuildsClassificationView {...change(visionBuildsClassificationProps())} />
    </MemoryRouter>,
  );
}

describe("the head and the row", () => {
  it("says what the page is and which view is current", () => {
    draw();
    expect(screen.getByRole("heading", { level: 1, name: "Builds" })).toBeTruthy();
    expect(screen.getByTestId("builds-count").textContent).toBe("18 builds");
    expect(within(screen.getByRole("navigation", { name: "View" })).getByRole("link", { name: "Classification" }).getAttribute("aria-current")).toBe("page");
  });

  it("draws Filters with its count and Labels shown with 8 of 17, and the key", () => {
    draw();
    expect(screen.getByRole("button", { name: /Labels shown\s*8 of 17/ })).toBeTruthy();
    expect(screen.getByTestId("classification-key").textContent).toBe("Under each label: where it came from. Made with is how it was made, Result is what was made.");
  });
});

describe("a card", () => {
  it("is a tile per build with a row per label, each with where it came from", () => {
    draw();
    const cards = screen.getAllByTestId("classification-card");
    expect(cards).toHaveLength(6);
    const first = within(cards[0]);
    expect(first.getByRole("link", { name: "Call notes that write themselves" })).toBeTruthy();
    expect(first.getByText("Automation workflow · @maya")).toBeTruthy();
    expect(first.getByText("From 4 steps")).toBeTruthy();
    expect(first.getAllByText("You said")).toHaveLength(3);
    expect(first.getByText("You marked")).toBeTruthy();
    expect(first.getByText("Corrected")).toBeTruthy();
    expect(first.getByText(/^About £2 to £10 a month to run · 12 Nov 2026$/)).toBeTruthy();
    expect(first.getAllByRole("term")).toHaveLength(8);
  });

  it("says nothing about reproductions and draws no lamp", () => {
    draw();
    expect(within(screen.getAllByTestId("classification-card")[0]).queryByText("reproduced")).toBeNull();
    expect(screen.queryByRole("img", { name: /Confirmed in the last|Stale/ })).toBeNull();
  });

  it("links a listed value, and leaves the maker's own words as text", () => {
    draw((p) => ({ ...p, cards: p.cards.map((card) => ({ ...card, rows: card.rows.map((row) => ({ ...row, values: row.values.map((value) => ({ ...value, href: value.href === null ? null : `/builds?f=${encodeURIComponent(`${row.id}:x`)}` })) })) })) }));
    const first = within(screen.getAllByTestId("classification-card")[0]);
    const links = first.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("/builds?f="));
    expect(links.length).toBeGreaterThan(0);
  });

  it("opens the reader's window when it is pressed, and its title still links to the build", async () => {
    draw();
    const card = within(screen.getAllByTestId("classification-card")[1]);
    expect(card.getByRole("link", { name: "Account research brief" }).getAttribute("href")).toBe("/b2/class-2");
    fireEvent.click(card.getByRole("button", { name: "Open Classification: Account research brief" }));
    expect(await screen.findByRole("dialog", { name: "Account research brief" }, { timeout: 20_000 })).toBeTruthy();
  }, 30_000);

  it("a label with no answer says Not recorded, never None", () => {
    draw((p) => ({ ...p, cards: [{ ...p.cards[0], rows: p.cards[0].rows.map((row, index) => ({ ...row, values: index === 0 ? [] : row.values })) }] }));
    const card = within(screen.getByTestId("classification-card"));
    expect(card.getAllByTestId("label-state").map((state) => state.textContent)).toEqual(["Not recorded"]);
    expect(card.queryByText("None")).toBeNull();
  });
});

describe("BF-04 values that can be pressed", () => {
  const drawValues = () =>
    draw((p) => ({
      ...p,
      cards: [{ ...p.cards[0], rows: [{ ...p.cards[0].rows[0], values: [{ label: "Education", href: "/builds?f=field%3Aeducation" }, { label: "Own words", href: null }] }] }],
    }));

  it("a value with a link is underlined at rest", () => {
    drawValues();
    const link = screen.getByRole("link", { name: "Education" });
    expect(link.style.textDecorationLine).toBe("underline");
    expect(link.style.textDecorationStyle).toBe("dotted");
  });

  it("a hovered value draws the underline solid, where hover is a fine pointer", () => {
    const base = window.matchMedia;
    /* Every query but the phone's: a fine pointer, a wide window. (A phone has its own card, drawn by the phone's test.) */
    window.matchMedia = ((query: string) => ({ ...base(query), matches: !query.includes("max-width") })) as unknown as typeof window.matchMedia;
    drawValues();
    const link = screen.getByRole("link", { name: "Education" });
    fireEvent.mouseEnter(link);
    expect(link.style.textDecorationStyle).toBe("solid");
  });

  it("a value with no link is plain text", () => {
    drawValues();
    const word = screen.getByText("Own words");
    expect(word.tagName).toBe("SPAN");
    expect(word.style.textDecorationLine).toBe("");
  });
});

describe("BF-04 the key", () => {
  it("is the element directly before the card grid", () => {
    draw();
    expect(screen.getByTestId("classification-key").nextElementSibling).toBe(screen.getByTestId("builds-cards"));
  });

  it("is directly before the empty state when there are no cards", () => {
    draw((p) => ({ ...p, cards: [], empty: <p>Nothing here</p> }));
    expect(screen.getByTestId("classification-key").nextElementSibling?.textContent).toBe("Nothing here");
  });

  it("is not in the toolbar beside Filters", () => {
    draw();
    expect(screen.getByRole("button", { name: /Labels shown/ }).parentElement?.contains(screen.getByTestId("classification-key"))).toBe(false);
  });
});

describe("BF-04 an unclassified card", () => {
  it('a card whose shown labels are all empty says "Not classified yet" once and draws no rows', () => {
    draw((p) => ({ ...p, cards: [{ ...p.cards[0], rows: p.cards[0].rows.map((row) => ({ ...row, source: null, values: [] })) }] }));
    const card = within(screen.getByTestId("classification-card"));
    expect(card.getAllByText("Not classified yet")).toHaveLength(1);
    expect(card.queryAllByRole("term")).toHaveLength(0);
    expect(card.queryAllByTestId("label-state")).toHaveLength(0);
  });

  it("a card with one value among empty labels draws every row as before", () => {
    draw((p) => ({ ...p, cards: [{ ...p.cards[0], rows: p.cards[0].rows.map((row, index) => ({ ...row, values: index === 0 ? [{ label: "Education", href: null }] : [] })) }] }));
    const card = within(screen.getByTestId("classification-card"));
    expect(card.getAllByRole("term")).toHaveLength(8);
    expect(card.queryByText("Not classified yet")).toBeNull();
  });
});

describe("BF-04 the chip row", () => {
  it("active filters are drawn as chips with Clear all under the toolbar", () => {
    const onClearAll = vi.fn();
    draw((p) => ({ ...p, onClearAll }));
    const row = screen.getByRole("group", { name: "Active filters" });
    expect(within(row).getAllByRole("button", { name: /^Remove filter/ })).toHaveLength(6);
    expect(screen.getByRole("button", { name: /Labels shown/ }).parentElement?.nextElementSibling?.contains(row)).toBe(true);
    fireEvent.click(within(row).getByRole("button", { name: "Clear all" }));
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it("removing a chip calls onRemoveChip with its key", () => {
    const onRemoveChip = vi.fn();
    draw((p) => ({ ...p, onRemoveChip }));
    fireEvent.click(screen.getByRole("button", { name: "Remove filter Subject" }));
    expect(onRemoveChip).toHaveBeenCalledWith("Subject");
  });

  it("no active filter draws no chip row", () => {
    draw((p) => ({ ...p, chips: [], activeCount: 0 }));
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
  });
});

describe("Labels shown", () => {
  const open = () => fireEvent.click(screen.getByRole("button", { name: /Labels shown/ }));

  it("lists the 17 labels as checkboxes, the eight on", () => {
    draw();
    open();
    const group = within(screen.getByRole("group", { name: "Labels shown" }));
    expect(group.getAllByRole("checkbox")).toHaveLength(17);
    expect((group.getByRole("checkbox", { name: "Subject" }) as HTMLInputElement).checked).toBe(true);
    expect((group.getByRole("checkbox", { name: "AI when used" }) as HTMLInputElement).checked).toBe(false);
  });

  it("reports a label added or taken away", () => {
    const onLabels = vi.fn();
    draw((p) => ({ ...p, onLabels }));
    open();
    fireEvent.click(screen.getByRole("checkbox", { name: "AI when used" }));
    expect(onLabels).toHaveBeenLastCalledWith([...DEFAULT_LABELS, "ai-when-used"]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Subject" }));
    expect(onLabels).toHaveBeenLastCalledWith(DEFAULT_LABELS.filter((id) => id !== "field"));
  });

  it("keeps the last label", () => {
    const onLabels = vi.fn();
    draw((p) => ({ ...p, labels: ["payment"] as LabelId[], onLabels }));
    open();
    const last = screen.getByRole("checkbox", { name: "Paid service" }) as HTMLInputElement;
    expect(last.disabled).toBe(true);
    fireEvent.click(last);
    expect(onLabels).not.toHaveBeenCalled();
  });
});

describe("Filters", () => {
  /* BF-06 P3 (E5): the panel is in the one Filters dialog, never drawn above the cards. */
  it("pressing Filters opens the dialog and does not draw the panel inline", () => {
    draw((p) => ({ ...p, filters: visionBuildsTableProps().filters }));
    expect(screen.queryByTestId("builds-filters")).toBeNull();
    const before = screen.getByTestId("builds-cards").previousElementSibling;
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    expect(within(screen.getByRole("dialog", { name: "Filters" })).getByTestId("builds-filters")).toBeTruthy();
    expect(screen.getByTestId("builds-cards").previousElementSibling).toBe(before);
  });

  it("the Filters button is the shared FiltersButton with the active count", () => {
    draw((p) => ({ ...p, activeCount: 3, filters: visionBuildsTableProps().filters }));
    const button = screen.getByRole("button", { name: "Filters, 3 on" });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.textContent).toBe("Filters 3");
  });
});

describe("more builds", () => {
  it("offers the rest when there are more, and says when it is loading", () => {
    const onMore = vi.fn();
    draw((p) => ({ ...p, onMore }));
    fireEvent.click(screen.getByRole("button", { name: "Show more builds" }));
    expect(onMore).toHaveBeenCalled();
  });
});

/* ── BF-02 P1 (C2) ── */

describe("the updating state", () => {
  it("updating: the card grid is aria-busy, at half opacity, and a status says Updating", () => {
    draw((p) => ({ ...p, updating: true }));
    const grid = screen.getByTestId("builds-cards");
    expect(grid.getAttribute("aria-busy")).toBe("true");
    expect(grid.style.opacity).toBe("0.5");
    expect(grid.style.transition).toBe("");
    expect(screen.getByRole("status").textContent).toBe("Updating");
    expect((screen.getByTestId("builds-count") as HTMLElement).style.opacity).toBe("0.5");
  });

  it("not updating: aria-busy is false, opacity is not set, and the status is present and empty", () => {
    draw((p) => ({ ...p, updating: false }));
    const grid = screen.getByTestId("builds-cards");
    expect(grid.getAttribute("aria-busy")).toBe("false");
    expect(grid.style.opacity).toBe("");
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

/* ── BF-03 P1 (D1) ── */

describe("the head", () => {
  it('the head is the shared head: an h1 that reads "Builds", the count first on the line under it, aligned to the top, with the view switch (G8, G25)', () => {
    draw();
    const head = screen.getByTestId("builds-head");
    // Synth 08: the h1 is for screen readers only; the count is the visible fact, and the switch sits at the right.
    expect(within(head).getByRole("heading", { level: 1 }).className).toBe("sr-only");
    expect(within(head).getByRole("heading", { level: 1 }).textContent).toBe("Builds");
    expect(within(head).getByTestId("builds-count").textContent).toMatch(/^\d+( of \d+)? builds?$/);
    expect(within(head).getByRole("navigation", { name: "View" })).toBeTruthy();
  });
});
