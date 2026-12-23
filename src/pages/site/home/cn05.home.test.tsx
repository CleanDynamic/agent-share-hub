// CN-05: Home brings you back. Your threads in Requests for help's place; one reason a card; a build posted as an answer is one card.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { visionHomeProps, visionHomeWith, type VisionHomeOptions } from "@/dev/fixtures/vision/home";
import type { PostFeedEntry } from "@/lib/feed/getBuildFeed";
import type { StepThread } from "@/lib/watch/stepThreads";
import type { ThreadRow } from "@/pages/site/openbuilds/yourThreads";

import { HomeView } from "./HomeView";
import { withoutAnswerReplies, type HomeFeedRow } from "./homeModel";
import { homeThreadRows } from "./homeThreads";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false, loading: false }) }));

let width = 1440;
beforeEach(() => {
  width = 1440;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)/.exec(query);
    const max = /max-width:\s*(\d+)/.exec(query);
    return { matches: min ? width >= Number(min[1]) : max ? width <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const mount = (options: VisionHomeOptions = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <HomeView {...visionHomeWith("populated", options)} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const topic = (id: string, over: Partial<ThreadRow> = {}): ThreadRow => ({ id, title: `Topic ${id}`, line: "", at: "2026-12-10T00:00:00Z", unseen: 1, to: `/openbuilds/topics/${id}?reply=r`, reason: "replied", space: "Design systems", ...over });
const step = (over: Partial<StepThread> = {}): StepThread => ({ address: "/b2/bakery#node-n1", buildId: "b1", build: "Bakery site", step: "Build the homepage", slug: "bakery", unseen: 2, firstUnseen: "c9", at: "2026-12-11T00:00:00Z", ...over });

describe("H4 · the rows", () => {
  it("are the topics and steps with something new, newest first, each with where it is and how many", () => {
    expect(homeThreadRows([topic("a"), topic("b", { at: "2026-12-12T00:00:00Z", unseen: 3, space: null })], [step()])).toEqual([
      { key: "topic:b", title: "Topic b", detail: "3 new", href: "/openbuilds/topics/b?reply=r" },
      { key: "/b2/bakery#node-n1", title: "Build the homepage", detail: "Bakery site · 2 new", href: "/b2/bakery#comment-c9" },
      { key: "topic:a", title: "Topic a", detail: "Design systems · 1 new", href: "/openbuilds/topics/a?reply=r" },
    ]);
  });
  it("leave out what holds nothing new and what the reader only follows, and stop at five", () => {
    expect(homeThreadRows([topic("a", { unseen: 0 }), topic("b", { reason: "followed" })], null)).toEqual([]);
    expect(homeThreadRows(["1", "2", "3", "4", "5", "6"].map((id) => topic(id)), [])).toHaveLength(5);
  });
  it("say nothing while no read point is live", () => {
    expect(homeThreadRows(null, null)).toBeUndefined();
  });
});

describe("H4 · the section", () => {
  it("takes Requests for help's place, with links to the first unseen reply", () => {
    mount({ threads: "rows" });
    const room = screen.getByRole("complementary", { name: "The room" });
    expect(within(room).getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["Your threads"]);
    const rows = within(room).getAllByTestId("home-thread-row");
    expect(rows[0].textContent).toBe("Keeping layouts consistentDesign systems · 2 new");
    expect(rows[0].getAttribute("href")).toBe("/openbuilds/topics/t1?reply=r1");
    expect(rows[1].getAttribute("href")).toBe("/b2/call-notes#comment-c1");
  });
  it("is left out with nothing new, and Requests for help does not come back", () => {
    mount({ threads: "none" });
    expect(screen.queryByRole("heading", { name: "Your threads" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Requests for help" })).toBeNull();
  });
  it("is the phone's one row inside the feed, and none when there is nothing new", () => {
    width = 390;
    mount({ threads: "rows" });
    const row = screen.getByTestId("home-open-row");
    expect(row.textContent).toContain("Your threads");
    expect(row.getAttribute("href")).toBe("/openbuilds");
    cleanup();
    mount({ threads: "none" });
    expect(screen.queryByTestId("home-open-row")).toBeNull();
  });
});

describe("H6, H28 · the reason", () => {
  it("follows the time on Everyone, at most one a card, on desktop and phone", () => {
    for (const at of [1440, 390]) {
      width = at;
      mount({ reasons: true });
      const cards = screen.getAllByTestId("home-feed-item");
      expect(cards[0].querySelector("[data-feed-author-row]")?.textContent).toContain("@maya · 1h · Following");
      expect(cards[1].querySelector("[data-feed-author-row]")?.textContent).toContain("@dax · 3h · Rebuild of a saved build");
      expect(cards[2].querySelector('[data-testid="card-reason"]')).toBeNull();
      cleanup();
    }
  });
  it("says none on Following, and none with nothing to say", () => {
    mount({ reasons: true, scope: "following" });
    expect(screen.queryAllByTestId("card-reason")).toHaveLength(0);
    expect(screen.getByTestId("home-feed").textContent).not.toContain("saved build");
    cleanup();
    mount();
    expect(screen.queryAllByTestId("card-reason")).toHaveLength(0);
  });
});

describe("H3 · one act, one card", () => {
  it("reads Answers '<topic>' with the space in its meta, and keeps the build's name in the build line", () => {
    mount({ answer: true });
    const card = screen.getAllByTestId("home-feed-item")[2];
    expect(within(card).getByTestId("feed-post-heading-link").textContent).toBe("Answers ‘Keeping layouts consistent’");
    expect(within(card).getByTestId("card-reason").textContent).toBe(" · Design systems");
    expect(within(card).getByTestId("feed-build-title").textContent).toBe("gbngd");
  });

  it("keeps a post's own words under it when the post does not open with the build's name", () => {
    const base = visionHomeProps();
    const first = base.feed.items[0];
    if (first.kind !== "build") throw new Error("the first item is a build");
    const own = { ...first, answers: "Notes from calls", build: { ...first.build, title: "Another name" } };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <HomeView {...base} feed={{ ...base.feed, items: [own] }} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const text = screen.getByTestId("home-feed-item").querySelector("[data-feed-post-body]")?.textContent ?? "";
    expect(text.indexOf("Answers ‘Notes from calls’")).toBeLessThan(text.indexOf("Call notes that write themselves"));
    expect(text).toContain("Call notes that write themselves");
  });

  it("leaves out the reply group the build's card already says, and keeps every other", () => {
    const build = { kind: "build", key: "build:b1", at: "2026-12-10T10:00:00Z", build: { id: "b1" } } as unknown as HomeFeedRow;
    const group = (key: string, replyId: string) => ({ kind: "reply_group", key, reply: { id: replyId } }) as unknown as PostFeedEntry;
    const post = { kind: "post", key: "post:1" } as unknown as PostFeedEntry;
    const answers = new Map([["b1", { replyId: "r1" }]]);
    expect(withoutAnswerReplies([build], [group("g1", "r1"), post, group("g2", "r2")], answers).map((entry) => entry.key)).toEqual(["post:1", "g2"]);
    expect(withoutAnswerReplies([], [group("g1", "r1")], answers)).toHaveLength(1);
  });
});
