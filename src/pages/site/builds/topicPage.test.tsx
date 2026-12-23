// CN-08 H27, H28: a topic's page is Builds held to its facts, with the name for a heading, its tabs and Follow.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));
const gallery = vi.hoisted(() => ({
  listBuildsTable: vi.fn(),
  getGalleryStats: vi.fn(async () => ({ inGallery: 600, reproducedThisWeek: 0, weeklyGoal: null, freshPct: 0 })),
  countGalleryLenses: vi.fn(async () => ({ all: 2, proven: 0, rebuilt: 0, unsolved: 0 })),
  getClassificationFacets: vi.fn(async () => ({ live: true, counts: {} })),
  getGalleryFacets: vi.fn(async () => ({ roles: [], tools: [], patterns: [], patternsLive: false })),
  getCountSpread: vi.fn(async () => null),
  getModelCounts: vi.fn(async () => null),
  countBuildsTable: vi.fn(async () => 2),
  getDatasetTitle: vi.fn(async () => "Ticket labels"),
}));
vi.mock("@/lib/build/gallery", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/gallery")>()), ...gallery }));
const reads = vi.hoisted(() => ({ readTopicScope: vi.fn(), listTopicSteps: vi.fn(), listTopicPostIds: vi.fn(), listTopicPosts: vi.fn() }));
vi.mock("@/lib/build/topicReads", () => reads);
const follows = vi.hoisted(() => ({ readTopicFollows: vi.fn(), setTopicFollow: vi.fn() }));
vi.mock("@/lib/build/topicFollows", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/topicFollows")>()), ...follows }));

import { topicOf } from "@/lib/build/topics";

import TopicPage from "./TopicPage";

const build = (n: number) => ({
  id: `b${n}`, slug: `b${n}`, title: `Build ${n}`, shape: "app", madeWith: ["Claude Code"], reproductionCount: n, lastConfirmedAt: null, lastConfirmedModel: null,
  publishedAt: null, rebuildCount: 0, maker: { handle: "kit", name: null }, open: { count: 0, reward: null },
});

let address = "";
function Where() {
  const location = useLocation();
  address = `${location.pathname}${location.search}`;
  return null;
}

const show = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Where />
        <Routes>
          <Route path="/topics/:slug" element={<TopicPage />} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const newest = [{ id: "b1", slug: "b1", title: "Build 1" }];

beforeEach(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
  gallery.listBuildsTable.mockReset();
  gallery.listBuildsTable.mockResolvedValue({ builds: [build(1), build(2)], total: 2 });
  auth.user = null;
  for (const fn of [...Object.values(reads), ...Object.values(follows)]) fn.mockReset();
  reads.readTopicScope.mockResolvedValue({ builds: 5, newest, steps: 31 });
  reads.listTopicPostIds.mockResolvedValue(["p1", "p2"]);
  reads.listTopicSteps.mockResolvedValue({ rows: [{ id: "s1", title: "Plan the router", line: "Step 1 · Build 1", href: "/b2/b1#node-s1" }], next: null });
  reads.listTopicPosts.mockResolvedValue({ posts: [], next: null, extras: {} });
  follows.readTopicFollows.mockResolvedValue([]);
  follows.setTopicFollow.mockResolvedValue(undefined);
});

describe("a topic's page", () => {
  it("is Builds under the topic's name, held to its facts, with All, Steps and Posts", async () => {
    show("/topics/claude-code-with-vercel");
    expect(await screen.findByRole("heading", { level: 1, name: "Claude Code with Vercel" })).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["All", "Steps31", "Posts2"]));
    expect(gallery.listBuildsTable.mock.calls[0][0]).toMatchObject({ within: topicOf("claude-code-with-vercel")!.facts.map((fact) => fact.key) });
    expect(screen.queryByTestId("builds-count")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("keeps every filter and view on the topic, and Clear all clears only what was added", async () => {
    show("/topics/claude-code?model=opus-5-5");
    fireEvent.click(await screen.findByRole("button", { name: "Clear all" }));
    await waitFor(() => expect(address).toBe("/topics/claude-code"));
    expect(screen.getByRole("link", { name: "Maps" }).getAttribute("href")).toBe("/topics/claude-code?view=maps");
  });

  it("opens Steps from its tab, each row a step's title and where it is", async () => {
    show("/topics/claude-code");
    fireEvent.click(await screen.findByRole("tab", { name: /^Steps/ }));
    const row = await screen.findByRole("link", { name: /Plan the router/ });
    expect(row.getAttribute("href")).toBe("/b2/b1#node-s1");
    expect(row.textContent).toBe("Plan the routerStep 1 · Build 1");
    expect(address).toBe("/topics/claude-code?tab=steps");
  });

  it("leaves out a tab with nothing in it, and a number that isn't known", async () => {
    reads.readTopicScope.mockResolvedValue({ builds: 5, newest, steps: null });
    reads.listTopicPostIds.mockResolvedValue([]);
    show("/topics/claude-code");
    await screen.findByRole("tab", { name: "Steps" });
    await waitFor(() => expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["All", "Steps"]));
  });

  it("with fewer than five builds is Builds with the same filter", async () => {
    reads.readTopicScope.mockResolvedValue({ builds: 4, newest, steps: 4 });
    show("/topics/claude-code");
    await waitFor(() => expect(address).toMatch(/^\/builds\?/));
    expect(address).toContain("claude-code");
  });

  it("sends a pair written the other way round to its one address, and an unknown topic to Builds", async () => {
    show("/topics/vercel-with-claude-code?tab=steps");
    await waitFor(() => expect(address).toBe("/topics/claude-code-with-vercel?tab=steps"));
    show("/topics/nothing-here");
    await waitFor(() => expect(address).toBe("/builds"));
  });
});

describe("Follow", () => {
  it("follows and unfollows the topic", async () => {
    auth.user = { id: "u1" };
    show("/topics/claude-code");
    const button = await screen.findByTestId("topic-follow");
    expect(button.textContent).toBe("Follow");
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByTestId("topic-follow").textContent).toBe("Following"));
    expect(follows.setTopicFollow).toHaveBeenCalledWith("claude-code", true);
    fireEvent.click(screen.getByTestId("topic-follow"));
    await waitFor(() => expect(follows.setTopicFollow).toHaveBeenLastCalledWith("claude-code", false));
  });

  it("goes back when it could not be saved", async () => {
    auth.user = { id: "u1" };
    follows.setTopicFollow.mockRejectedValue(new Error("setTopicFollow: code 500"));
    show("/topics/claude-code");
    fireEvent.click(await screen.findByTestId("topic-follow"));
    await waitFor(() => expect(follows.setTopicFollow).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("topic-follow").textContent).toBe("Follow"));
  });

  it("asks a signed-out reader to sign in, and comes back here", async () => {
    show("/topics/claude-code");
    fireEvent.click(await screen.findByTestId("topic-follow"));
    await waitFor(() => expect(address).toBe("/login?redirect=%2Ftopics%2Fclaude-code"));
  });

  it("is not drawn before its migration", async () => {
    follows.readTopicFollows.mockResolvedValue(null);
    show("/topics/claude-code");
    await screen.findByRole("tab", { name: /^Posts/ });
    expect(screen.queryByTestId("topic-follow")).toBeNull();
  });
});
