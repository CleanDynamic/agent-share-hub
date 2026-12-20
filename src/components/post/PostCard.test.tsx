// UX-05 Part 1: the post card. Each attachment kind renders; one heading link per card; the replies strip is absent at zero.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false, loading: false }) }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => ({ state: "missing", view: null, published: false, build: null }) }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => null }));

import { PostCard } from "./PostCard";
import { PostControl } from "./postControls";
import { splitBody, topicHref, type PostCardData } from "./postCardModel";

const base: PostCardData = {
  id: "p1",
  to: "/openbuilds/topics/p1",
  author: { id: "u1", name: "Sam Ellis", handle: "sam", avatarUrl: null },
  age: "2h",
  spaces: [
    { slug: "claude-code", name: "Claude Code" },
    { slug: "hiring-tools", name: "Hiring tools" },
  ],
  heading: "Can anyone make the scorer faster?",
  text: "It takes four seconds a CV.",
  attachments: [],
  stillOpen: false,
  tags: [],
    replies: null,
  pinned: false,
  hidden: null,
  engagementBuild: null,
};

const draw = (card: Partial<PostCardData> = {}, clamp = true) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PostCard card={{ ...base, ...card }} clamp={clamp} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("PostCard", () => {
  it("G12: the heading is an h3 in a feed under a section's h2, and an h2 where the feed sits under the page's h1", () => {
    draw();
    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
    cleanup();
    render(
      <MemoryRouter>
        <PostCard card={base} headingLevel={2} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });

  it("CM-03: the kind is a line above the title in a feed, and a post with no kind has none", () => {
    draw({ kind: "Ask for help" });
    const line = screen.getByTestId("post-kind");
    expect(line).toHaveTextContent("Ask for help");
    expect(line.compareDocumentPosition(screen.getByRole("heading", { level: 3 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.style.fontSize).toBe("13px");
    expect(line.style.fontWeight).toBe("500");
    cleanup();
    draw({ kind: null });
    expect(screen.queryByTestId("post-kind")).toBeNull();
  });

  it("CM-03: on the post's own page the kind line reads the kind and the space, over the title as the page's h1", () => {
    draw({ kind: "Request a build" }, false);
    cleanup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PostCard card={{ ...base, kind: "Request a build" }} page />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId("post-kind")).toHaveTextContent("Request a build · Claude Code");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Can anyone make the scorer faster?");
  });

  it("MC-14: a labelled post's card says Mostly written with AI, at 13, under its text; an unlabelled one says nothing", () => {
    draw({ aiLabel: "Mostly written with AI" });
    const line = screen.getByTestId("post-card-ai-label");
    expect(line).toHaveTextContent("Mostly written with AI");
    expect(line.style.fontSize).toBe("13px");
    cleanup();
    draw({});
    expect(screen.queryByTestId("post-card-ai-label")).toBeNull();
  });

  it("CM-02: the author's own post, sent and not yet through the check, says Checking; a written post does not", () => {
    draw({ id: "pending-1790000000000" });
    expect(screen.getByTestId("post-checking")).toHaveTextContent("Checking");
    cleanup();
    draw({ id: "7f1c" });
    expect(screen.queryByTestId("post-checking")).toBeNull();
  });

  it("draws the head: name, handle, age, and the spaces as links", () => {
    draw();
    const article = screen.getByRole("article");
    expect(within(article).getByText("Sam Ellis")).toBeInTheDocument();
    expect(article.textContent).toContain("@sam · 2h · in");
    expect(within(article).getByRole("link", { name: "Claude Code" })).toHaveAttribute("href", "/openbuilds/spaces/claude-code");
    expect(within(article).getByRole("link", { name: "Hiring tools" })).toHaveAttribute("href", "/openbuilds/spaces/hiring-tools");
    // G11: a link in the meta line is underlined at rest, not by colour alone.
    expect((within(article).getByRole("link", { name: "Claude Code" }) as HTMLElement).style.textDecoration).toBe("underline");
    expect(within(article).queryByText(/£/)).toBeNull();
  });

  it("has one heading link to the post, and the replies strip as the only other link to it", () => {
    draw({ replies: { count: 6, people: [{ id: "u2", name: "Kit", avatarUrl: null }], detail: "3 builds · latest from @kit 20m ago", to: "/openbuilds/topics/p1" } });
    const toPost = screen.getAllByRole("link").filter((link) => link.getAttribute("href") === "/openbuilds/topics/p1");
    expect(toPost).toHaveLength(2);
    expect(screen.getAllByTestId("post-card-heading-link")).toHaveLength(1);
    // The control-heights pass: the heading link is a 24 line box.
    const heading = screen.getByTestId("post-card-heading-link");
    expect([heading.style.display, heading.style.lineHeight]).toEqual(["inline-block", "24px"]);
    const strip = screen.getByTestId("post-card-replies-strip");
    expect(strip.textContent).toContain("6 replies");
    expect(strip.textContent).toContain("3 builds · latest from @kit 20m ago");
  });

  it("has no replies strip at zero replies", () => {
    draw();
    expect(screen.queryByTestId("post-card-replies-strip")).toBeNull();
    expect(screen.getAllByRole("link").filter((link) => link.getAttribute("href") === "/openbuilds/topics/p1")).toHaveLength(1);
  });

  it("draws attached work as a Card: Build, the name 15/600, its sessions and steps, and the still open step as a dashed slot", () => {
    draw({
      attachments: [
        {
          kind: "build",
          key: "b",
          title: "Resume screener",
          harness: "Claude Code",
          steps: 6,
          sessions: 3,
          to: null,
          tiles: [
            { id: "s3", number: "Step 3", kind: "Code", title: "Rubric", open: false },
            { id: "s4", number: "Step 4", kind: "Prompt", title: "Scorer", open: true },
          ],
        },
      ],
    });
    const work = screen.getByTestId("post-card-build");
    expect(within(work).getByText("Build")).toBeInTheDocument();
    expect(screen.getByText("Resume screener").style.fontSize).toBe("15px");
    expect(screen.getByText("Resume screener").style.fontWeight).toBe("600");
    // Synth 11: no harness beside the work; its facts are plain text joined by " · ".
    expect(screen.getByText("3 sessions · 6 steps")).toBeInTheDocument();
    expect(work.textContent).not.toContain("Claude Code");
    const open = document.querySelector('[data-ui="dashed-slot"]') as HTMLElement;
    expect(open.textContent).toContain("Step 4 · Prompt");
    expect(open.textContent).toContain("Help requested for this step");
  });

  it("draws a step, a session and a part", () => {
    draw({
      attachments: [
        { kind: "step", key: "a", head: "Step 4 · Prompt", text: "Score each CV from 1 to 5.", piece: { postId: "p1", position: 0, buildId: null, nodeId: null, slug: null, builderId: null, badge: "4", place: "Step 4 · Prompt", snapshot: { type: "prompt", title: null, payload: { text: "Score each CV from 1 to 5." } }, origin: "from Hiring tool by @sam", suggestion: false } },
        { kind: "piece", key: "b", piece: { postId: "p1", position: 1, buildId: null, nodeId: null, slug: null, builderId: null, badge: "S", place: "Session", snapshot: { type: "session", title: "Theme", payload: {} }, origin: null, suggestion: false, size: "session", pieceKey: "s3", raw: { type: "session", title: "Theme", payload: {}, steps: [], nodes: [{ id: "x1", type: "prompt", title: null, note: null, payload: { text: "First prompt of the session" }, children: [] }, { id: "x2", type: "prompt", title: null, note: null, payload: { text: "Second prompt of the session" }, children: [] }] } } },
      ],
    });
    // CS-13b: a step and a session are drawn in full, each from its copy here (a draft), with the line that the build has no address.
    expect(screen.getAllByText("Score each CV from 1 to 5.").length).toBeGreaterThan(0);
    expect(screen.getAllByText("First prompt of the session").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Second prompt of the session").length).toBeGreaterThan(0);
  });

  it("draws pictures as a build's posts do: the post media grid, and a file with a Download control", () => {
    draw({
      attachments: [
        { kind: "picture", key: "i", path: "entries/u1/a.png", mediaKind: "image", src: "https://example.test/a.png" },
        { kind: "picture", key: "j", path: "entries/u1/b.png", mediaKind: "image", src: "https://example.test/b.png" },
        { kind: "file", key: "f", name: "scores.csv", href: "https://example.test/scores.csv" },
      ],
    });
    const grid = screen.getByRole("group", { name: "2 pictures" });
    expect(grid).toHaveAttribute("data-post-media-grid", "");
    expect(document.querySelectorAll("[data-post-media-grid]")).toHaveLength(1);
    expect(screen.getByText("scores.csv")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("href", "https://example.test/scores.csv");
  });

  it("sets the lead line and the author at the pack's name size, 15/600", () => {
    draw();
    const heading = screen.getByRole("heading", { name: base.heading });
    expect(heading.style.fontSize).toBe("15px");
    expect(heading.style.fontWeight).toBe("600");
    expect(screen.getByText("Sam Ellis").style.fontSize).toBe("15px");
    expect(screen.getByText("Sam Ellis").style.fontWeight).toBe("600");
  });

  it("on the topic's own page, the lead line is the h1 at 20/600", () => {
    render(
      <MemoryRouter>
        <PostCard card={{ ...base }} page />
      </MemoryRouter>,
    );
    const h1 = screen.getByRole("heading", { level: 1, name: base.heading });
    expect(h1.style.fontSize).toBe("20px");
    expect(h1.style.fontWeight).toBe("600");
  });

  it("draws the properties: the state line and tags, and no closing date", () => {
    draw({ stillOpen: true, tags: ["scoring", "cv"] });
    expect(screen.getByText("Not answered")).toBeInTheDocument();
    expect(screen.getByText("#scoring #cv")).toBeInTheDocument();
    expect(screen.queryByText(/Closes/)).toBeNull();
  });

  it("shows Pinned above the author line in Text 2, and a moderator's greyed card for a hidden post", () => {
    const { unmount } = draw({ pinned: true });
    const pinned = screen.getByText("Pinned");
    expect(pinned.compareDocumentPosition(screen.getByText("Sam Ellis")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    draw({ hidden: { by: "@ola", reason: null } });
    expect(screen.getByText("Hidden by @ola · only moderators see this")).toBeInTheDocument();
  });

  it("uses no em dash in any copy it draws", () => {
    draw({ stillOpen: true, tags: ["a"], pinned: true, replies: { count: 1, people: [], detail: "latest from @kit 2m ago", to: "/x" } });
    expect(document.body.textContent).not.toContain(String.fromCharCode(8212));
  });
});

describe("splitBody", () => {
  it("takes the first line as the heading and the rest as the text", () => {
    expect(splitBody("Heading\nMore words\nand more")).toEqual({ heading: "Heading", text: "More words\nand more" });
  });
  it("cuts a long first line at a space under 140 characters and carries the rest on", () => {
    const long = `${"word ".repeat(40)}end`;
    const { heading, text } = splitBody(long);
    expect(heading.length).toBeLessThanOrEqual(140);
    expect(`${heading} ${text}`.replace(/\s+/g, " ")).toBe(long);
  });
});

describe("PostControl", () => {
  it("keeps the handlers a menu or popover trigger puts on it (Radix opens on pointer down), and adds its own", () => {
    const onPointerDown = vi.fn();
    const onClick = vi.fn();
    render(
      <PostControl onPointerDown={onPointerDown} onClick={onClick}>
        Open
      </PostControl>,
    );
    const button = screen.getByRole("button", { name: "Open" });
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("topicHref", () => {
  it("is /openbuilds/topics/<id>, with the reply in view for a reply, and the Wall when the space sets it", () => {
    expect(topicHref("r1")).toBe("/openbuilds/topics/r1");
    expect(topicHref("r1", { replyId: "x9" })).toBe("/openbuilds/topics/r1?reply=x9");
    expect(topicHref("r1", { view: "shared" })).toBe("/openbuilds/topics/r1?view=shared");
    expect(topicHref("r1", { view: "thread" })).toBe("/openbuilds/topics/r1");
  });
});

describe("CM-04 · the state line under a card", () => {
  it("says Not answered in --label, or Answered · <name> marked it in --text2, and nothing for Discuss", () => {
    const { unmount } = draw({ state: { answered: false, by: "Maya" } });
    const open = screen.getByTestId("post-not-answered");
    expect(open.textContent).toBe("Not answered");
    expect(open.style.fontSize).toBe("13px");
    unmount();
    const again = draw({ state: { answered: true, by: "Maya" } });
    expect(screen.getByTestId("post-answered").textContent).toBe("Answered · Maya marked it");
    again.unmount();
    draw({ state: null, stillOpen: false });
    expect(screen.queryByTestId("post-answered")).toBeNull();
    expect(screen.queryByTestId("post-not-answered")).toBeNull();
  });
});
