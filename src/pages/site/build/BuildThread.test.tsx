// PT-08 — the build page opens with the maker's thread under the title, every post open. Without a thread the hero is
// today's, with its well and result window.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: null, isLoggedIn: false }),
}));

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import type { Post } from "@/lib/build/thread";

import { BuildView, type BuildViewProps } from "./BuildView";
import { stepTabs, type BuildThreadView } from "./buildModel";

const posts: Post[] = [
  { content: [{ type: "paragraph", content: [{ type: "text", text: "First I sorted the inbox by hand." }] }] },
  { content: [{ type: "paragraph", content: [{ type: "text", text: "Then I taught the agent the rules." }] }] },
  { content: [{ type: "paragraph", content: [{ type: "text", text: "It now clears forty a day." }] }] },
];

function threadView(over: Partial<BuildThreadView> = {}): BuildThreadView {
  return {
    posts,
    mediaById: new Map(),
    srcByPath: new Map(),
    published: "6 Oct",
    build: { id: "b1", slug: "inbox-triage", title: "Inbox triage agent", rebuild_count: 2 },
    engagement: { counts: { likes: 24, comments: 5 }, liked: false, saved: false },
    follow: { following: false, busy: false, onToggle: () => undefined },
    ...over,
  };
}

function props(over: { thread?: BuildThreadView | null; rebuilt?: boolean; viewport?: "desktop" | "mobile" } = {}): BuildViewProps {
  const { title, outcome, ...steps } = buildStepsFixture("list");
  const base = buildFixture(over.viewport ?? "desktop");
  const rebuilt = over.rebuilt ?? false;
  return {
    ...base,
    hero: {
      ...base.hero,
      title,
      outcome,
      credit: { rebuiltFrom: rebuilt ? { title: "Inbox sorter", handle: "kofi" } : null, madeBy: "@maya" },
      // CN-02 H2: the page turns the credit into the byline's Rebuilt from link.
      links: rebuilt ? [{ key: "rebuilt-from", label: "Rebuilt from Inbox sorter", to: "/b2/inbox-sorter", title: "Rebuilt from Inbox sorter by @kofi" }] : [],
      delta: rebuilt ? "Δ swapped model" : null,
      thread: over.thread === undefined ? threadView() : over.thread,
      maker: { name: "Maya Okafor", handle: "maya", avatarUrl: null, userId: "u-maya" },
      madeWith: ["Claude Code"],
      modelsUsed: [],
    },
    viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" },
    steps,
  };
}

const SAVE_SHARE = { build: { id: "b1", slug: "inbox-triage", title: "Inbox triage agent" }, saved: false };

function mount(p: BuildViewProps) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BuildView {...p} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** A window `wide` px across, or a phone. */
function screenIs(kind: "wide" | "phone") {
  window.matchMedia = ((query: string) => ({
    matches: kind === "wide" ? query.includes("min-width") : query.includes("max-width"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("the build page with a thread", () => {
  it("shows the byline with a 20 avatar and no marks, and the post as a group with every post open, with no well, no result window and no shape tag", () => {
    mount(props());
    const hero = screen.getByTestId("build-hero");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);

    const row = within(hero).getByTestId("build-author-row");
    expect(within(row).getByText("Maya Okafor")).toBeTruthy();
    expect(row.textContent).toContain("@maya · posted 6 Oct");
    expect(row.querySelector("[data-made-with]")).toBeNull();
    expect(row.querySelector('[data-ui="avatar"]')?.getAttribute("style") ?? row.innerHTML).toMatch(/20px/);
    expect(screen.queryByTestId("build-shape-tag")).toBeNull();

    /* CS-03: the post is the group below the title block: every post shown, no "Show more" row, the group folds. */
    const group = screen.getByTestId("build-thread");
    expect(hero.contains(group)).toBe(false);
    for (const text of ["First I sorted the inbox by hand.", "Then I taught the agent the rules.", "It now clears forty a day."]) {
      expect(within(group).getByText(text)).toBeTruthy();
    }
    expect(group.querySelector('[data-thread-mode="open"]')).not.toBeNull();
    expect(within(group).queryByRole("button", { name: /show more|show less/i })).toBeNull();
    expect(within(group).getByTestId("post-group-count").textContent).toBe("3 posts");
    expect(within(hero).queryByRole("heading", { level: 2, name: "Post" })).toBeNull();

    expect(within(hero).queryByRole("img", { name: /· Result$/ })).toBeNull();
    expect(hero.querySelector('[data-ui="picture-light"]')).toBeNull();
    expect(screen.queryByTestId("build-thread-line")).toBeNull();
    expect(screen.queryByTestId("build-author-column")).toBeNull();
  });

  it("credits the other people who made tiles: two named, then how many more, and nothing when there are none", () => {
    const p = props();
    const withMaker = (contributors?: string[]) => ({ ...p, hero: { ...p.hero, maker: { ...p.hero.maker!, contributors } } });
    const { unmount } = mount(withMaker(["kit", "dax", "lou", "max"]));
    expect(screen.getByTestId("build-contributors").textContent).toContain("with @kit, @dax and 2 more");
    unmount();
    mount(withMaker(undefined));
    expect(screen.queryByTestId("build-contributors")).toBeNull();
  });

  it("has Rebuild as the main button, then Copy, Download, Save, Share, Lineage and, on a rebuild, Compare with the original", () => {
    const p = props({ rebuilt: true });
    mount({ ...p, actions: { ...p.actions, saveShare: SAVE_SHARE, compareTo: "/compare/inbox-triage" } });
    const group = screen.getByRole("group", { name: "Take this build" });
    expect(within(group).getAllByRole("button").map((button) => button.textContent)).toEqual(["Rebuild", "Copy", "Download", "Save", "Share"]);
    expect(within(group).getAllByRole("link").map((link) => link.textContent)).toEqual(["Lineage", "Compare with the original"]);
    expect(group.querySelectorAll('button[data-testid="build-copy-for-ai"]')).toHaveLength(1);
    expect(within(group).queryByRole("button", { name: "More actions" })).toBeNull();
    expect(screen.getByTestId("build-lineage").getAttribute("href")).toBe(p.actions.lineageTo);
    expect(screen.getByTestId("build-compare").getAttribute("href")).toBe("/compare/inbox-triage");
  });

  it("keeps Copy, Rebuild and Follow by name, and Follow calls through", () => {
    const onToggle = vi.fn();
    const p = props({ thread: threadView({ follow: { following: false, busy: false, onToggle } }) });
    mount(p);
    const dock = screen.getByRole("group", { name: "Take this build" });
    expect(within(dock).getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(within(dock).getByRole("button", { name: "Rebuild" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("says Following once followed", () => {
    mount(props({ thread: threadView({ follow: { following: true, busy: false, onToggle: () => undefined } }) }));
    expect(screen.getByRole("button", { name: "Following" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Follow" })).toBeNull();
  });

  it("has no Follow on the reader's own build", () => {
    mount(props({ thread: threadView({ follow: undefined }) }));
    expect(screen.queryByRole("button", { name: /^Follow/ })).toBeNull();
    expect(screen.getByTestId("build-author-row")).toBeTruthy();
  });

  it("puts the actions with the title block, and has no Like or Comment on the page (BP-01)", () => {
    mount(props());
    expect(within(screen.getByTestId("build-title-block")).getByRole("heading", { level: 1 })).toBeTruthy();
    expect(within(screen.getByTestId("build-title-block")).getByRole("group", { name: "Take this build" })).toBeTruthy();
    const hero = screen.getByTestId("build-hero");
    expect(screen.queryByTestId("engagement-row")).toBeNull();
    expect(screen.queryByTestId("build-engagement")).toBeNull();
    expect(screen.queryByRole("button", { name: /^(like|unlike|comment)$/i })).toBeNull();
    expect(hero.querySelector('a[href="/rebuild/inbox-triage"]')).toBeNull();
  });

  it("orders the title block, the post group, then The build, 24 apart", () => {
    screenIs("wide");
    mount(props());
    const top = screen.getByTestId("build-top");
    expect(top.style.gap).toBe("24px");
    expect(Array.from(top.children).map((child) => child.getAttribute("data-testid"))).toEqual(["build-hero", "post-place", "build-steps-panel"]);
    expect(screen.getByTestId("post-place").firstElementChild).toBe(screen.getByTestId("build-thread"));
  });

  it("draws no group for a build with no post", () => {
    const p = props();
    mount({ ...p, hero: { ...p.hero, thread: null } });
    expect(screen.queryByTestId("build-thread")).toBeNull();
  });

  it("CN-02 H2: says a rebuild's source once, as a link in the byline after @builder, and an original's byline as it was", () => {
    const { unmount } = mount(props({ rebuilt: true }));
    const row = screen.getByTestId("build-author-row");
    expect(row.textContent).toContain("@maya · posted 6 Oct · Rebuilt from Inbox sorter");
    const link = within(row).getByTestId("byline-rebuilt-from");
    expect(link.getAttribute("href")).toBe("/b2/inbox-sorter");
    expect(link.getAttribute("title")).toBe("Rebuilt from Inbox sorter by @kofi");
    expect(screen.getByTestId("build-hero").textContent?.match(/Rebuilt from/g)).toHaveLength(1);
    expect(screen.getByTestId("build-hero").textContent).not.toContain("made by");
    unmount();

    mount(props({ rebuilt: false }));
    expect(screen.queryByTestId("byline-links")).toBeNull();
    expect(screen.getByTestId("build-hero").textContent).not.toContain("made by");
  });

  it("lays the thread and The build in the main panel and What you need in the side panel", () => {
    screenIs("wide");
    mount(props());
    // UX-03 P2: one layout with a thread or without.
    const row = screen.getByTestId("build-main-row");
    // Synth 08: two panels, main and side.
    expect(row.style.display).toBe("grid");
    const [left, right] = Array.from(row.children) as HTMLElement[];
    expect(left.contains(screen.getByTestId("build-hero"))).toBe(true);
    expect(left.contains(screen.getByTestId("build-steps-panel"))).toBe(true);
    expect(screen.queryByTestId("build-proof")).toBeNull();
    expect(right.contains(screen.getByTestId("build-need"))).toBe(true);
  });
});

describe("the build page without a thread", () => {
  it("is the hero: the title block, then the well and the result window", () => {
    mount(props({ thread: null }));
    const hero = screen.getByTestId("build-hero");
    expect(hero.getAttribute("data-hero")).toBeNull();
    expect(within(hero).getByRole("img", { name: /· Result$/ })).toBeTruthy();
    expect(within(hero).getByRole("heading", { level: 1 })).toBeTruthy();
    expect(within(hero).getByRole("group", { name: "Take this build" })).toBeTruthy();
    expect(screen.queryByTestId("build-thread")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Follow/ })).toBeNull();
    // UX-03 P2: the same two columns as a thread's: the hero, then The build, on the left; the reproduction on the right.
    expect(screen.getByTestId("build-wide-column").contains(hero)).toBe(true);
    expect(screen.getByTestId("build-side-column").contains(screen.getByTestId("build-need"))).toBe(true);
  });
});

describe("the build page with a thread on a phone", () => {
  it("wraps the actions under the title and keeps the page's order", () => {
    screenIs("phone");
    mount(props({ viewport: "mobile" }));
    const title = screen.getByTestId("build-title-block");
    expect(title.style.flexDirection).toBe("column");
    expect(within(title).getByRole("group", { name: "Take this build" })).toBeTruthy();
    expect(screen.getAllByRole("group", { name: "Take this build" })).toHaveLength(1);
    const order = ["build-hero", "build-steps", "build-need"].map((id) => screen.getByTestId(id));
    for (let i = 1; i < order.length; i += 1) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});
