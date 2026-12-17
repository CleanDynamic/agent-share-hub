// CS-10 Part 3, CM-04: "Discussions about this build" under a build's rebuilds, each a link to the post; nothing at zero.

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { DISCUSSED_POSTS_COPY, DiscussedPosts } from "./DiscussedPosts";

const rows = [
  { id: "p1", heading: "Can the hero prompt be shorter?", to: "/openbuilds/topics/p1", handle: "kit" },
  { id: "p2", heading: "", to: "/openbuilds/topics/p2", handle: null },
];

describe("DiscussedPosts", () => {
  it("is headed Discussions about this build and links every post", () => {
    render(<MemoryRouter><DiscussedPosts posts={rows} /></MemoryRouter>);
    const section = screen.getByRole("region", { name: "Discussions about this build" });
    const links = within(section).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/openbuilds/topics/p1", "/openbuilds/topics/p2"]);
    expect(links[1]).toHaveTextContent(DISCUSSED_POSTS_COPY.untitled);
    expect(within(section).getByText("@kit")).toBeInTheDocument();
  });

  it("keeps the same heading for one, and draws nothing for none", () => {
    const { container, rerender } = render(<MemoryRouter><DiscussedPosts posts={rows.slice(0, 1)} /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Discussions about this build" })).toBeInTheDocument();
    rerender(<MemoryRouter><DiscussedPosts posts={[]} /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});
