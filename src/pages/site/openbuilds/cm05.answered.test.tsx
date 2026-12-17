// CM-05: Answered says what helped. Only the starter marks; never on Discuss; the note shows above the replies; undo takes it away.

import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PostPageExtras } from "@/lib/openbuilds/postPage";
import type { PostThread } from "@/lib/openbuilds/types";

const getPost = vi.fn();
const readPostExtras = vi.fn();
let user: { id: string } | null = { id: "me" };

vi.mock("@/lib/openbuilds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds")>()),
  getPost: (id: string) => getPost(id),
  pinPost: vi.fn(async () => undefined),
  likePost: vi.fn(async () => undefined),
}));
let pieces: Record<string, unknown> = {};
const setPostAnswered = vi.fn(async (..._args: unknown[]) => true);
vi.mock("@/lib/openbuilds/pieceState", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds/pieceState")>()),
  readPieceState: async () => pieces,
  setPostAnswered: (...args: unknown[]) => setPostAnswered(...args),
}));
vi.mock("@/lib/openbuilds/postPage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds/postPage")>()),
  readPostExtras: (thread: unknown, viewer: unknown) => readPostExtras(thread, viewer),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user, profile: null, loading: false, isLoggedIn: user !== null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("@/hooks/useEngagement", () => ({ useEngagement: () => ({ counts: {}, liked: new Set(), saved: new Set(), loaded: true }), engagementFor: () => ({ counts: null, liked: false, saved: false }) }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));
const reportTarget = vi.fn(async (_input: unknown) => undefined);
const openTopicThread = vi.fn(async (_author: string) => "thread-9");
vi.mock("@/lib/messaging/topics", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/messaging/topics")>()), openTopicThread: (author: string) => openTopicThread(author) }));
const siteHiddenPostsOf = vi.fn(async (_id: string) => [] as { id: string; kind: "topic" | "reply"; heading: string }[]);
vi.mock("@/lib/moderation/siteHidden", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/moderation/siteHidden")>()), siteHiddenPostsOf: (id: string) => siteHiddenPostsOf(id) }));
vi.mock("@/lib/moderation", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/moderation")>()), reportTarget: (input: unknown) => reportTarget(input) }));

import { attachment, entry } from "./postModel.fixtures";
import PostPage from "./PostPage";

const crowd = (role: "none" | "member" | "moderator") => ({
  space: { id: "s1", slug: "claude-code", name: "Claude Code", description: "Work made with Claude Code", rules: "", creatorId: "sam", whoCanPost: "anyone", postOrder: "newest", defaultView: "thread", createdAt: "" },
  creator: { id: "sam", handle: "sam" },
  runners: [{ id: "sam", handle: "sam", name: "Sam", avatarUrl: null }],
  moderators: [],
  role,
  runs: false,
  about: null,
});

const extras = (role: "none" | "member" | "moderator" = "member"): PostPageExtras => ({ work: { builds: new Map(), nodes: new Map() }, signed: new Map(), facts: new Map(), liked: new Set(), crowd: crowd(role) as PostPageExtras["crowd"] });

const thread = (extra: Partial<PostThread> = {}): PostThread =>
  entry("p1", 120, {
    parentId: null,
    authorId: "sam",
    body: "Can anyone make the scorer faster?\nIt takes four seconds a CV.",
    spaces: [{ id: "s1", slug: "claude-code", name: "Claude Code" }],
    replyCount: 2,
    replies: [entry("kit", 60, { aboutNodeId: "n4" }), entry("ola", 30)],
    ...extra,
  });

// Radix's checkbox measures itself with a ResizeObserver, which jsdom does not have.
class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", NoResize);

let where = "";
function Where() {
  where = useLocation().search;
  return null;
}

/** UX-09 Q4: where Message @sam lands, and the post it hands over. */
function Arrived() {
  const location = useLocation();
  return <p data-testid="arrived">{`${location.pathname} ${JSON.stringify(location.state)}`}</p>;
}

function mount(path = "/openbuilds/topics/p1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <HelmetProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/openbuilds/topics/:id" element={<><PostPage /><Where /></>} />
            <Route path="/messages/:threadId" element={<Arrived />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}


const ready = (extra: Record<string, unknown> = {}) => ({ ready: true, noteReady: true, answered: new Set<string>(), used: new Map(), notes: new Map(), ...extra });

describe("CM-05: Mark answered on the post page", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    user = { id: "sam" };
    pieces = ready();
    setPostAnswered.mockClear();
    getPost.mockReset().mockResolvedValue(thread({ kind: "ask_for_help" }));
    readPostExtras.mockReset().mockResolvedValue(extras());
  });

  it("offers the starter Mark answered, which opens What helped? with the replies in time order", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Mark answered" }));
    const window = await screen.findByTestId("mark-answered-window");
    expect(within(window).getByText("What helped?")).toBeInTheDocument();
    const rows = within(within(window).getByTestId("ma-replies")).getAllByRole("checkbox");
    expect(rows).toHaveLength(2);
    // kit is 60 minutes old, ola 30: the older first, as the thread shows them.
    expect(within(window).getByTestId("ma-replies").textContent).toMatch(/KIT[\s\S]*OLA/);
  });

  it("sends the chosen replies and the note, and shows the note above the replies at once", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Mark answered" }));
    const window = await screen.findByTestId("mark-answered-window");
    fireEvent.click(within(window).getAllByRole("checkbox")[1]);
    fireEvent.change(within(window).getByLabelText(/Note/), { target: { value: "Caching the rubric did it." } });
    fireEvent.click(within(window).getByRole("button", { name: "Mark answered" }));
    await waitFor(() => expect(setPostAnswered).toHaveBeenCalledWith("p1", true, { note: "Caching the rubric did it.", replyIds: ["ola"] }));
    const note = await screen.findByTestId("answer-note");
    expect(note).toHaveTextContent("P1 marked this answered");
    expect(note).toHaveTextContent("“Caching the rubric did it.”");
    expect(within(note).getByRole("link", { name: /OLA/ })).toHaveAttribute("href", "#reply-ola");
    // Replies keep their place: none moves, none is labelled best.
    expect(screen.getAllByTestId("reply")).toHaveLength(2);
    expect(screen.queryByText(/best answer|accepted/i)).toBeNull();
  });

  it("undo takes the note away and tells the database (which keeps the history)", async () => {
    pieces = ready({ answered: new Set(["p1"]), notes: new Map([["p1", { note: "It works now.", replyIds: ["kit"], at: "2026-11-04T11:00:00Z" }]]) });
    mount();
    const note = await screen.findByTestId("answer-note");
    fireEvent.click(within(note).getByRole("button", { name: "Undo answered" }));
    await waitFor(() => expect(setPostAnswered).toHaveBeenCalledWith("p1", false, {}));
    await waitFor(() => expect(screen.queryByTestId("answer-note")).toBeNull());
  });

  it("is never offered to anyone but the starter, who sees the note without Undo", async () => {
    user = { id: "me" };
    pieces = ready({ answered: new Set(["p1"]), notes: new Map([["p1", { note: null, replyIds: [], at: "2026-11-04T11:00:00Z" }]]) });
    mount();
    expect(await screen.findByTestId("answer-note")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark answered" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo answered" })).toBeNull();
  });

  it("is never offered on Discuss", async () => {
    getPost.mockResolvedValue(thread({ kind: "discuss" }));
    mount();
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark answered" })).toBeNull();
  });

  it("before the migration, Answered works as it did, with no window", async () => {
    pieces = ready({ noteReady: false, notes: undefined });
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Mark as answered" }));
    await waitFor(() => expect(setPostAnswered).toHaveBeenCalledWith("p1", true));
    expect(screen.queryByTestId("mark-answered-window")).toBeNull();
  });
});
