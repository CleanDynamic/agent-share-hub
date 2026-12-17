// UX-05 Part 2: the feed's view. Every state, both layouts, and the lists it draws.

import { readOf } from "@/components/pagestate/pageStateModel";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PostCardData } from "@/components/post/postCardModel";

import { OpenBuildsFeedView, type OpenBuildsFeedViewProps } from "./OpenBuildsFeedView";

/** matchMedia for a window this wide. */
export function atWidth(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false;
    return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  });
}

const card = (id: string, extra: Partial<PostCardData> = {}): PostCardData => ({
  id,
  to: `/openbuilds/topics/${id}`,
  author: { id: "u1", name: "Sam Ellis", handle: "sam", avatarUrl: null },
  age: "2h",
  spaces: [{ slug: "claude-code", name: "Claude Code" }],
  heading: `Heading ${id}`,
  text: "",
  attachments: [],
  stillOpen: false,
  tags: [],
    replies: null,
  pinned: false,
  hidden: null,
  engagementBuild: null,
  ...extra,
});

const props = (extra: Partial<OpenBuildsFeedViewProps> = {}): OpenBuildsFeedViewProps => ({
  signedIn: true,
  scope: "mine",
  onScope: vi.fn(),
  open: false,
  notAnswered: false,
  onNotAnswered: vi.fn(),
  onOpen: vi.fn(),
  onPost: vi.fn(),
  onFindSpaces: vi.fn(),
  signInTo: "/login?redirect=%2Fopenbuilds",
  spaces: {
    read: readOf("ready"),
    rows: [
      { id: "s1", slug: "claude-code", name: "Claude Code", fresh: 3 },
      { id: "s2", slug: "hiring-tools", name: "Hiring tools", fresh: 0 },
    ],
  },
  posts: { read: readOf("ready"), items: [{ card: card("p1") }, { card: card("p2") }] },
  ...extra,
});

const draw = (extra: Partial<OpenBuildsFeedViewProps> = {}) =>
  render(
    <MemoryRouter>
      <OpenBuildsFeedView {...props(extra)} />
    </MemoryRouter>,
  );

afterEach(() => vi.unstubAllGlobals());

describe("OpenBuildsFeedView", () => {
  it("names the page with an h1 for screen readers only: the header's current item already names it", () => {
    const { container } = draw();
    const h1 = screen.getByRole("heading", { level: 1, name: "OpenBuilds" });
    expect(h1).toHaveClass("sr-only");
    expect(container.querySelector('[data-slot="page-breadcrumb"]')).toBeNull();
  });

  it("opens the centre panel with its one line at 15 in Text 2 and the one primary, Start a post", () => {
    atWidth(1440);
    const view = props();
    render(
      <MemoryRouter>
        <OpenBuildsFeedView {...view} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "OpenBuilds" })).toBeInTheDocument();
    const line = screen.getByText("Ask for help, compare approaches and share work with other builders.");
    expect(line.style.fontSize).toBe("15px");
    expect(line.closest("section")).toHaveAttribute("aria-label", "Feed");
    expect(within(screen.getByRole("region", { name: "Feed" })).getByText("Start a post")).toBeInTheDocument();
    const primary = document.querySelectorAll('[data-visual-slot="btn-primary"]');
    expect(primary).toHaveLength(1);
    fireEvent.click(primary[0] as HTMLElement);
    expect(view.onPost).toHaveBeenCalled();
  });

  it("heads the reader's spaces by their count, each space with n new at the right, hidden at zero", () => {
    atWidth(1440);
    draw();
    const column = screen.getByRole("region", { name: "My spaces" });
    expect(within(column).getByRole("heading", { level: 2, name: "My spaces" })).toBeInTheDocument();
    const links = within(column).getAllByRole("link");
    // Synth 11: the "All your spaces" row is gone; the Your spaces tab does that job.
    expect(links.map((link) => link.textContent)).toEqual(["Claude Code3 new", "Hiring tools"]);
    expect(within(column).getByText("Claude Code").style.fontSize).toBe("15px");
    expect(within(column).getByText("Claude Code").style.fontWeight).toBe("600");
    expect(within(column).getByText("3 new").style.fontSize).toBe("13px");
    expect(within(column).getByRole("button", { name: "Find spaces" })).toBeInTheDocument();
    expect(within(column).getByRole("link", { name: "Hiring tools" })).toHaveAttribute("href", "/openbuilds/spaces/hiring-tools");
  });

  it("signed out: Sign in to join spaces, a Sign in control, no tabs", () => {
    atWidth(1440);
    draw({ signedIn: false, scope: "everyone" });
    expect(screen.getByText("Sign in to join spaces.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?redirect=%2Fopenbuilds");
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("has two tabs and the chips All posts, Requests for help and Not answered, and moves them through the callbacks (CM-04)", () => {
    atWidth(1440);
    const view = props();
    render(
      <MemoryRouter>
        <OpenBuildsFeedView {...view} />
      </MemoryRouter>,
    );
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["My spaces", "All posts"]);
    fireEvent.click(tabs[1]);
    expect(view.onScope).toHaveBeenCalledWith("everyone");
    const group = screen.getByRole("group", { name: "Show" });
    expect(within(group).getAllByRole("button").map((chip) => chip.textContent)).toEqual(["All posts", "Requests for help", "Not answered"]);
    expect(within(group).getByRole("button", { name: "All posts" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(group).getByRole("button", { name: "Requests for help" }));
    expect(view.onOpen).toHaveBeenCalledWith(true);
    fireEvent.click(within(group).getByRole("button", { name: "Not answered" }));
    expect(view.onNotAnswered).toHaveBeenCalledWith(true);
    expect(screen.getByText("Newest first, by when posted")).toBeInTheDocument();
  });

  it("draws one card per post, 8 apart, and Show more when there is another page", () => {
    atWidth(1440);
    const onMore = vi.fn();
    draw({ posts: { read: readOf("ready"), items: [{ card: card("p1") }, { card: card("p2") }], more: { loading: false, onMore } } });
    const articles = screen.getAllByRole("article");
    expect(articles).toHaveLength(2);
    const list = articles[0].parentElement?.parentElement as HTMLElement;
    expect(list.style.gap).toBe("8px");
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(onMore).toHaveBeenCalled();
  });

  it("empty My spaces: Nothing new in My spaces, and See all posts", () => {
    atWidth(1440);
    const view = props({ posts: { read: readOf("ready"), items: [] } });
    render(
      <MemoryRouter>
        <OpenBuildsFeedView {...view} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Nothing new in My spaces.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See all posts" }));
    expect(view.onScope).toHaveBeenCalledWith("everyone");
  });

  it("empty All posts: No posts yet, and Start a post", () => {
    atWidth(1440);
    const view = props({ scope: "everyone", posts: { read: readOf("ready"), items: [] } });
    render(
      <MemoryRouter>
        <OpenBuildsFeedView {...view} />
      </MemoryRouter>,
    );
    expect(screen.getByText("No posts yet.")).toBeInTheDocument();
    fireEvent.click(within(screen.getByText("No posts yet.").parentElement as HTMLElement).getByRole("button", { name: "Start a post" }));
    expect(view.onPost).toHaveBeenCalled();
  });

  it("error: the sentence and Try again", () => {
    atWidth(1440);
    const onRetry = vi.fn();
    draw({ posts: { read: readOf("error", undefined, onRetry), items: [] } });
    const alert = screen.getByRole("alert", { name: "Posts" });
    expect(alert).toHaveTextContent("Couldn't load posts. Try again.");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("G9: every region failed is one failed state for the page, under its title", () => {
    atWidth(1440);
    draw({ pageFailed: [readOf("error"), readOf("error")] });
    expect(screen.getByText("Couldn't load this page. Try again.")).toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("CM-01: nothing ranks. No busy-spaces panel, no member count, and no count in the left panel's head", () => {
    atWidth(1440);
    draw();
    expect(screen.queryByRole("region", { name: "Most new posts this week" })).toBeNull();
    expect(screen.queryByText(/members?\b/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Join / })).toBeNull();
    expect(screen.queryByRole("heading", { name: /\d+ spaces?/ })).toBeNull();
  });

  it("from 761 to 1100: the left panel goes, All my spaces is a menu above the feed", () => {
    atWidth(1024);
    draw();
    expect(screen.queryByRole("region", { name: "My spaces" })).toBeNull();
    expect(screen.getByRole("button", { name: "All my spaces" })).toBeInTheDocument();
  });

  it("on a phone (prompt 20): the tabs, the spaces as pills after All with Find spaces last, the posts, and no round button of its own (29d: the frame's create button is the one)", () => {
    atWidth(390);
    draw();
    expect(screen.queryByRole("region", { name: "My spaces" })).toBeNull();
    expect(screen.queryByRole("button", { name: "All my spaces" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Most new posts this week" })).toBeNull();
    const pills = within(screen.getByRole("group", { name: "Show" })).getAllByRole("button");
    expect(pills.slice(0, 3).map((pill) => pill.textContent)).toEqual(["All posts", "Requests for help", "Not answered"]);
    expect(pills[pills.length - 1].textContent).toBe("Find spaces");
    expect(screen.queryByTestId("round-post-button")).toBeNull();
  });

  it("on a phone (29f): one 44 row under the header with the reader's avatar at 32 and \"Start a post\", opening the post window", () => {
    atWidth(390);
    const onPost = vi.fn();
    draw({ onPost, viewer: { id: "u1", name: "Maya Okafor", avatarUrl: null } });
    const box = screen.getByRole("button", { name: "Start a post" });
    expect(box.style.minHeight).toBe("44px");
    expect(box.style.fontSize).toBe("17px");
    expect((box.querySelector('[data-ui="avatar"]') as HTMLElement).style.width).toBe("32px");
    fireEvent.click(box);
    expect(onPost).toHaveBeenCalledTimes(1);
  });

  it("CM-10: Find spaces replaces Make a space, and opens the window", () => {
    atWidth(1440);
    const onFindSpaces = vi.fn();
    draw({ onFindSpaces });
    expect(screen.queryByRole("button", { name: "Make a space" })).toBeNull();
    fireEvent.click(within(screen.getByRole("region", { name: "My spaces" })).getByRole("button", { name: "Find spaces" }));
    expect(onFindSpaces).toHaveBeenCalled();
  });

  it("uses no em dash in any copy", () => {
    atWidth(1440);
    draw();
    expect(document.body.textContent).not.toContain(String.fromCharCode(8212));
  });
});
