// MC-14: the "posts to review" group on Drafts: headed by its count, one row per prepared post, each opening its review.

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { PreparedGroup } from "./PreparedGroup";

const draw = (items: Parameters<typeof PreparedGroup>[0]["items"]) =>
  render(
    <MemoryRouter>
      <PreparedGroup items={items} />
    </MemoryRouter>,
  );

describe("PreparedGroup", () => {
  it("is headed by its count, and each row names where the post is for, when it expires, and opens the review", () => {
    draw([
      { id: "p1", where: "A post asking for help, in Tax tools", expiresAt: "2026-12-24T10:00:00Z" },
      { id: "p2", where: 'A reply in "Taper is off by a pound"', expiresAt: "2026-12-26T10:00:00Z" },
    ]);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("2 posts to review");
    const rows = screen.getAllByTestId("prepared-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute("href", "/drafts/prepared/p1");
    expect(within(rows[0]).getByText("A post asking for help, in Tax tools")).toBeInTheDocument();
    expect(within(rows[0]).getByText(/^Expires 24 Dec/)).toBeInTheDocument();
    expect(rows[1]).toHaveAttribute("href", "/drafts/prepared/p2");
  });

  it("draws nothing with none, or before the migration", () => {
    const { container } = draw([]);
    expect(container).toBeEmptyDOMElement();
    const again = draw(undefined);
    expect(again.container).toBeEmptyDOMElement();
  });
});
