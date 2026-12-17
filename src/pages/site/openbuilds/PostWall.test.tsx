// UX-06 Part 5, Synth 11: the Wall. Its columns (three, two below 1101, one below 761, 8 apart), a published card and an in-progress one, and
// the way in: the line and the view's one primary, which the box replaces while it is open.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { PostWall } from "./PostWall";
import type { WallCard } from "./postModel";

const author = { id: "kit", name: "Kit Ward", handle: "kit", avatarUrl: null };
const cards: WallCard[] = [
  { kind: "published", replyId: "r1", title: "Kit's screener", author, line: "Rebuilt from @maya", pinned: true, to: "/b2/kits", rebuildTo: "/rebuild/kits" },
  { kind: "in-progress", replyId: "r2", title: "Ana's screener", author: { ...author, id: "ana", handle: "ana" }, line: "In progress · 2 sessions", updated: "updated 20m ago", pinned: false },
];

function at(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = Number(/min-width:\s*(\d+)/.exec(query)?.[1] ?? 0);
    return { matches: width >= min, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  });
}

const draw = (extra: Partial<Parameters<typeof PostWall>[0]> = {}) =>
  render(
    <MemoryRouter>
      <PostWall cards={cards} onReply={vi.fn()} buildReplyTo="/compose/new?reply=p1" {...extra} />
    </MemoryRouter>,
  );

describe("the Wall", () => {
  it.each([
    [1440, 3],
    [1100, 2],
    [761, 2],
    [760, 1],
    [390, 1],
  ])("at %i wide draws %i columns, 8 apart", (width, columns) => {
    at(width);
    draw();
    const list = screen.getByRole("list", { name: "Builds in replies" });
    expect(list).toHaveStyle({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: "8px" });
  });

  it("draws a published build as a Card with its credit, Pinned and three controls, and no reproduction wording", () => {
    at(1440);
    draw();
    const [kit] = screen.getAllByTestId("wall-card");
    expect(kit).toHaveAttribute("data-kind", "published");
    expect(within(kit).getByRole("heading", { name: "Kit's screener" })).toBeInTheDocument();
    expect(within(kit).getByText("@kit")).toBeInTheDocument();
    expect(within(kit).getByText("Rebuilt from @maya")).toBeInTheDocument();
    expect(within(kit).getByRole("heading", { name: "Kit's screener" }).style.fontSize).toBe("15px");
    expect(kit.textContent).not.toMatch(/reproduc|confirmed|ran your build/i);
    expect(within(kit).getByText("Pinned")).toBeInTheDocument();
    expect(within(kit).getByRole("link", { name: "Open build" })).toHaveAttribute("href", "/b2/kits");
    expect(within(kit).getByRole("link", { name: "Rebuild" })).toHaveAttribute("href", "/rebuild/kits");
    expect(within(kit).getByRole("button", { name: "Reply" })).toBeInTheDocument();
    // No picture area.
    expect(kit.querySelector("img")).toBeNull();
  });

  it("draws a build attached from a draft as a dashed box, in progress", () => {
    at(1440);
    draw();
    const ana = screen.getAllByTestId("wall-card")[1];
    expect(ana).toHaveAttribute("data-kind", "in-progress");
    expect(ana).toHaveAttribute("data-ui", "dashed-slot");
    expect(within(ana).getByText("In progress · 2 sessions")).toBeInTheDocument();
    expect(within(ana).getByText("updated 20m ago")).toBeInTheDocument();
    expect(within(ana).queryByRole("link", { name: "Open build" })).toBeNull();
  });

  it("CM-06: offers Build a reply as the view's one primary, which opens the composer replying to the post", () => {
    at(1440);
    draw();
    expect(screen.getByText("Built something for this? Build a reply.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Build a reply" })).toHaveAttribute("href", "/compose/new?reply=p1");
    expect(screen.queryByRole("button", { name: "Reply with a build" })).toBeNull();
    expect(document.querySelectorAll('[data-visual-slot="btn-primary"]')).toHaveLength(1);
});
});
