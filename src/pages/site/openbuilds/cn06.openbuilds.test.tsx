// CN-06: the Spaces panel, what Not answered means, a space's Work and Answer with a build.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PostCard } from "@/components/post/PostCard";
import type { PostCardData } from "@/components/post/postCardModel";
import { SPACE_WORK, visionOpenBuildsProps, visionSpaceProps } from "@/dev/fixtures/vision/openbuilds";
import type { CardBuildFacts } from "@/lib/openbuilds/cardWork";

import { atWidth } from "./OpenBuildsFeedView.test";
import { OpenBuildsFeedView } from "./OpenBuildsFeedView";
import { openSpaceRows } from "./openBuildsFeedModel";
import { NOW, attachment, entry } from "./postModel.fixtures";
import { spaceWorkOf, workLine } from "./sharedWork";
import { SpaceView } from "./SpaceView";
import { SpacesPanel } from "./SpacesPanel";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, profile: null, loading: false, isLoggedIn: false }) }));

const draw = (node: ReactNode) => render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
afterEach(() => vi.unstubAllGlobals());

const space = (id: string, posts: number, description = "What it is for.") => ({ id, slug: id, name: `Space ${id}`, description, posts });

describe("H5 Spaces", () => {
  it("keeps the order it was read in, whatever the counts, and leaves out the reader's own", () => {
    const rows = openSpaceRows([space("new", 0), space("mine", 90), space("old", 40), space("one", 1)], ["mine"]);
    expect(rows.map((row) => [row.id, row.posts])).toEqual([["new", null], ["old", "40 posts"], ["one", "1 post"]]);
  });

  it("draws name, purpose and posts, and Join by name; a link for the space and a button to join it", () => {
    const onJoin = vi.fn();
    draw(<SpacesPanel rows={openSpaceRows([space("a", 12), space("b", 0)], [])} onJoin={onJoin} />);
    const [first, second] = screen.getAllByTestId("space-row");
    expect(within(first).getByRole("link")).toHaveAttribute("href", "/openbuilds/spaces/a");
    expect(first).toHaveTextContent("What it is for. · 12 posts");
    expect(second).not.toHaveTextContent("posts");
    fireEvent.click(within(first).getByRole("button", { name: "Join Space a" }));
    expect(onJoin).toHaveBeenCalledWith("a");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("is not drawn with nothing to join", () => {
    draw(<SpacesPanel rows={[]} onJoin={vi.fn()} />);
    expect(screen.queryByTestId("spaces-panel")).toBeNull();
  });
});

describe("H7 Not answered", () => {
  it.each([1440, 390])("says what it means to a pointer and a screen reader, not on the page, at %i", (width) => {
    atWidth(width);
    draw(<OpenBuildsFeedView {...visionOpenBuildsProps()} />);
    const chip = screen.getByRole("button", { name: "Not answered" });
    expect(chip).toHaveAttribute("title", "Not marked answered");
    expect(chip).toHaveAccessibleDescription("Not marked answered");
    expect(screen.queryByText("Not marked answered")).toBeNull();
  });
});

describe("H9 Work", () => {
  const facts = (id: string, title: string): CardBuildFacts => ({ id, slug: id, title, madeWith: null, status: "published", published_at: "2026-10-01T00:00:00Z" });
  const root = { ...entry("p1", 200, { parentId: null, attachments: [attachment("build", { buildId: "b1" })] }), rootId: "p1" };
  const reply = { ...entry("r1", 100, { attachments: [attachment("build", { buildId: "b2" })] }), rootId: "p1" };
  const step = { ...entry("r2", 50, { attachments: [attachment("step", { snapshot: { type: "prompt", title: "Write the tokens", number: "2", payload: { text: "Name them." } } })] }), rootId: "p1" };
  const read = { topics: new Map([["p1", { heading: "Keeping layouts consistent", replies: 2 }]]), posts: [root, reply, step], extras: { work: { builds: new Map([["b1", facts("b1", "Bakery homepage")], ["b2", facts("b2", "Consistent layouts")]]), nodes: new Map() }, digests: new Map() } };

  it("says how each piece got here, newest first, and opens where it stands", () => {
    expect(spaceWorkOf(read, NOW).map((card) => [card.heading, card.text, card.to])).toEqual([
      ["Step 2 · Write the tokens", "Quoted in ‘Keeping layouts consistent’", "/openbuilds/topics/p1#reply-r2"],
      ["Consistent layouts", "Answers ‘Keeping layouts consistent’", "/openbuilds/topics/p1#reply-r1"],
      ["Bakery homepage", "Shared in ‘Keeping layouts consistent’", "/openbuilds/topics/p1"],
    ]);
  });

  it("lists nothing from a topic that is not the space's", () => {
    expect(spaceWorkOf({ ...read, topics: new Map() }, NOW)).toEqual([]);
  });

  it("keeps the three lines apart", () => {
    expect([workLine("build", true, "x"), workLine("build", false, "x"), workLine("session", false, "x")]).toEqual(["Answers ‘x’", "Shared in ‘x’", "Quoted in ‘x’"]);
  });

  it("draws Work as post cards under its tab", () => {
    atWidth(1440);
    draw(<SpaceView {...visionSpaceProps("shared")} />);
    expect(screen.getByRole("tab", { name: "Work" })).toHaveAttribute("aria-selected", "true");
    expect(within(screen.getByRole("tabpanel", { name: "Work" })).getAllByRole("article").map((card) => card.getAttribute("aria-label"))).toEqual(SPACE_WORK.map((card) => card.heading));
  });

  it("says so when nothing is attached", () => {
    atWidth(1440);
    draw(<SpaceView {...visionSpaceProps("shared", true)} />);
    expect(screen.getByText("No work here yet. A step, session or build in a post shows here.")).toBeInTheDocument();
  });
});

describe("H10 Answer with a build", () => {
  const card: PostCardData = { ...SPACE_WORK[0], heading: "Which way?", text: "", replies: null };

  it("stands under a post that attaches nothing, and only where the page gives its address", () => {
    const { unmount } = draw(<PostCard card={card} page answerTo="/compose/new?reply=p1" />);
    expect(screen.getByRole("link", { name: "Answer with a build" })).toHaveAttribute("href", "/compose/new?reply=p1");
    unmount();
    draw(<PostCard card={card} page />);
    expect(screen.queryByRole("link", { name: "Answer with a build" })).toBeNull();
  });

  it("follows Open in the build on the piece's own line", () => {
    const piece = { postId: "p1", position: 0, buildId: "b", nodeId: "n", slug: "b", builderId: null, badge: "4", place: "Step 4 · Prompt", snapshot: { type: "prompt", title: "Build it", payload: { text: "Go" } }, origin: null, suggestion: true };
    draw(<PostCard card={{ ...card, attachments: [{ kind: "step", key: "p1:0", head: "Step 4 · Prompt", text: "Go", piece }] }} page answerTo="/compose/new?reply=p1" />);
    const line = screen.getByTestId("piece-view-open");
    expect(within(line).getAllByRole("link").map((link) => link.textContent)).toEqual(["Open in the build", "Answer with a build"]);
  });
});
