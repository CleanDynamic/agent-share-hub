// RP-04 Part 2: a repost with words, wherever a post's card is drawn: the order, what opens what, and what stands in for what isn't there.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { PostCard, type PostCardProps } from "@/components/post/PostCard";
import { toCardData } from "@/components/post/postCardModel";
import { NO_CARD_WORK } from "@/lib/openbuilds/cardWork";
import type { Post } from "@/lib/openbuilds/types";
import { forgetReposts, learnReposts } from "@/lib/reposts/live";
import type { EarlierWords, RepostCard, RepostOriginal } from "@/lib/reposts/types";

import { RepostsContext, type Reposts } from "./repostsContext";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false }) }));
vi.mock("./Original", async (original) => ({ ...(await original<object>()), default: ({ work, live }: { work: { of: string; title: string }; live: boolean }) => <div data-testid={`drawn-${work.of}`} data-live={live}>{work.title}</div> }));
vi.mock("@/components/shell/useMinWidth", async (original) => ({ ...(await original<object>()), useIsPhone: () => false }));

const NOW = Date.parse("2026-12-24T14:30:00Z");
const person = (name: string) => ({ id: name.toLowerCase(), handle: name.toLowerCase(), name: `${name} Shah`, avatarUrl: null });
const said = (name: string, body: string): EarlierWords => ({ state: "ok", id: `post-${name.toLowerCase()}`, rootId: `post-${name.toLowerCase()}`, title: null, kind: null, body, createdAt: "2026-12-24T13:00:00Z", replyCount: 0, isRepost: true, author: person(name) });
const step: RepostOriginal = { of: "step", state: "ok", buildId: "b1", buildSlug: "iht", buildTitle: "Inheritance tax desk calculator", postedAt: null, nodeId: "n4", sessionKey: null, seenSteps: null, snapshot: null, builder: person("Amara") };

const post = (over: Partial<Post> = {}): Post => ({
  id: "p1", authorId: "kit", parentId: null, rootId: "p1", title: null, kind: null, body: "Adding this to our payroll engine.\nThe 40 cases matter as much.", aboutBuildId: null, aboutNodeId: null, stillOpen: false, tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null,
  likeCount: 2, createdAt: "2026-12-24T14:26:00Z", updatedAt: "2026-12-24T14:26:00Z", author: person("Kit"), attachments: [], spaces: [], replyCount: 0, ...over,
});
const draw = (under: RepostCard, props: Partial<PostCardProps> = {}, over: Partial<Post> = {}, moderator = false) => {
  const one = post(over);
  const card = toCardData(one, { work: NO_CARD_WORK, signed: new Map(), digests: new Map(), reposts: new Map([[one.id, under]]), now: NOW, hrefOf: (row) => `/openbuilds/topics/${row.id}`, moderator: () => moderator });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PostCard x="desktop" card={card} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const row = { replies: 3, onReply: vi.fn(), likes: 2, liked: false, onLike: vi.fn() };
/** React hands jsdom the property as it is written, and jsdom keeps it only under that name. */
const linesOf = (node: HTMLElement) => (node.style as unknown as { WebkitLineClamp?: string }).WebkitLineClamp;
const inOrder = () => [...document.querySelectorAll('[data-testid="card-words"], [data-testid="earlier-words"], [data-testid="earlier-toggle"], [data-testid="card-original"], [data-testid="engagement-row"]')].map((node) => node.getAttribute("data-testid"));

// Drawn once, so no test waits for it.
beforeAll(() => Promise.all([import("./Original"), import("./OwnWork")]), 30_000);
afterEach(() => (cleanup(), vi.clearAllMocks()));

describe("a repost with words", () => {
  it("has the newest words first, the earlier person's, how many are further back, then one original", async () => {
    draw({ earlier: [said("Ana", "Same rule for benefits."), said("Priya", "We did it by hand.")], original: step }, { topic: row });
    expect(await screen.findByTestId("drawn-step")).toHaveTextContent("Inheritance tax desk calculator");
    expect(inOrder()).toEqual(["card-words", "earlier-words", "earlier-toggle", "card-original", "engagement-row"]);
    // Whole: a repost has no title, so its first line is not set apart.
    expect(screen.getByTestId("card-words").textContent).toBe("Adding this to our payroll engine.\nThe 40 cases matter as much.");
    expect(linesOf(screen.getByTestId("card-words"))).toBe("6");
    const ana = screen.getByTestId("earlier-words");
    expect(ana).toHaveTextContent("Ana Shah@anaSame rule for benefits.");
    expect(linesOf(within(ana).getByText("Same rule for benefits.").closest("p")!)).toBe("3");
    expect(screen.queryByText("We did it by hand.")).toBeNull();
  });

  it("opens the earlier posts in place, between the two, and closes them", () => {
    draw({ earlier: [said("Ana", "One"), said("Priya", "Two"), said("Tom", "Three")], original: step }, { topic: row });
    const toggle = screen.getByRole("button", { name: "2 earlier posts" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(inOrder()).toEqual(["card-words", "earlier-words", "earlier-words", "earlier-words", "earlier-toggle", "card-original", "engagement-row"]);
    expect(screen.getAllByTestId("earlier-words").map((node) => node.textContent)).toEqual(["ASAna Shah@anaOne", "PSPriya Shah@priyaTwo", "TSTom Shah@tomThree"]);
    fireEvent.click(screen.getByRole("button", { name: "Hide earlier posts" }));
    expect(screen.getAllByTestId("earlier-words")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "2 earlier posts" })).toBe(toggle);
  });

  it("says one post, and nothing at all when there is no post further back", () => {
    draw({ earlier: [said("Ana", "One"), said("Priya", "Two")], original: step });
    expect(screen.getByRole("button", { name: "1 earlier post" })).toBeInTheDocument();
    cleanup();
    draw({ earlier: [said("Ana", "One")], original: step });
    expect(screen.queryByTestId("earlier-toggle")).toBeNull();
  });

  it("opens a profile from a name and each person's own post from their words", () => {
    draw({ earlier: [said("Ana", "Same rule for benefits.")], original: step }, { topic: row });
    expect(screen.getByRole("link", { name: "Kit Shah" })).toHaveAttribute("href", "/profile/kit");
    expect(screen.getByRole("link", { name: /^Adding this/ })).toHaveAttribute("href", "/openbuilds/topics/p1");
    expect(screen.getByRole("link", { name: "Ana Shah" })).toHaveAttribute("href", "/profile/ana");
    expect(screen.getByRole("link", { name: "Same rule for benefits." })).toHaveAttribute("href", "/openbuilds/topics/post-ana");
  });

  it("keeps a reference in the words its own link", () => {
    draw({ earlier: [], original: step }, {}, { body: "What [Step 4](/b2/iht#node-n4) did here" });
    expect(screen.getByRole("link", { name: "Step 4" })).toHaveAttribute("href", "/b2/iht#node-n4");
    expect(screen.getByTestId("card-words").textContent).toBe("What Step 4 did here");
  });

  it("says plainly what isn't there, with no name and nothing to press", () => {
    draw({ earlier: [{ state: "blocked" }, { state: "removed" }, { state: "hidden" }, { state: "unavailable" }], original: { of: "step", state: "step" } });
    fireEvent.click(screen.getByRole("button", { name: "3 earlier posts" }));
    expect(screen.getAllByTestId("earlier-words").map((node) => node.textContent)).toEqual(["Post from someone you blocked", "Post removed", "Post hidden", "Post unavailable"]);
    for (const one of screen.getAllByTestId("earlier-words")) expect(within(one).queryByRole("link")).toBeNull();
    expect(screen.getByTestId("original-gone")).toHaveTextContent("Step removed");
  });

  it("has a post at its foot as a post: whose it is, what it asks and its title", () => {
    const ask = said("Maya", "On my laptop the link works.\nOn Vercel it doesn't.") as Extract<EarlierWords, { state: "ok" }>;
    draw({ earlier: [], original: { of: "post", ...ask, kind: "ask_for_help", title: "Signs in locally but not after deployment", isRepost: false } }, { topic: row });
    const original = screen.getByTestId("original-post");
    expect(original).toHaveTextContent("Maya Shah@mayaAsk for helpSigns in locally but not after deployment");
    expect(within(original).getByRole("link", { name: "Signs in locally but not after deployment" })).toHaveAttribute("href", "/openbuilds/topics/post-maya");
  });

  it("acts on the person whose words these are, and isn't cut on its own page", () => {
    draw({ earlier: [], original: step }, { topic: row, page: true });
    fireEvent.click(screen.getByRole("button", { name: /^Reply/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Like/ }));
    expect(row.onReply).toHaveBeenCalledOnce();
    expect(row.onLike).toHaveBeenCalledOnce();
    expect(screen.getByTestId("card-words").style.webkitLineClamp).toBe("");
    // The page is the post, so its words lead nowhere.
    expect(screen.queryByRole("link", { name: /^Adding this/ })).toBeNull();
  });

  it("has its writer's own work after the original, from the draft's copy, with nothing to do but copy its words, and no Repost of its own (RP-05)", async () => {
    const copy = { type: "prompt", title: "Write the payslip engine", number: "2", payload: { text: "One pure function." }, source: { buildId: "d1", buildTitle: "Payroll engine" } };
    const own = { position: 1, kind: "step", buildId: "d1", nodeId: "n2", partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: copy } as const;
    draw({ earlier: [], original: step }, { topic: row }, { attachments: [own] });
    const mine = await screen.findByTestId("card-own");
    expect(screen.getByTestId("card-original").compareDocumentPosition(mine) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await within(mine).findByTestId("own-from")).toHaveTextContent("Payroll engine · Draft, 24 Dec");
    expect(await within(mine).findByText("One pure function.", undefined, { timeout: 10_000 })).toBeInTheDocument();
    // The post's row passes on the whole post; the piece has no row, no menu and no link.
    expect(screen.getAllByTestId("engagement-row")).toHaveLength(1);
    expect(within(mine).queryByRole("button", { name: /repost|rebuild/i })).toBeNull();
    fireEvent.keyDown(within(mine).getByRole("button", { name: "Step 2 options" }), { key: "Enter" });
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Copy"]);
    expect(within(mine).queryByRole("link")).toBeNull();
  }, 20_000);

  it("says Checking to its writer, with nothing to press yet", () => {
    draw({ earlier: [], original: step }, { topic: row }, { id: "pending-c1", rootId: "pending-c1" });
    expect(screen.getByTestId("post-checking")).toHaveTextContent("Checking");
    expect(screen.queryByTestId("engagement-row")).toBeNull();
    expect(screen.queryByRole("button", { name: /^More/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Adding this/ })).toBeNull();
  });

  it("is the hidden line when a moderator hid it, and any other post is as it was", async () => {
    draw({ earlier: [], original: step }, {}, { hiddenBy: "mod" }, true);
    expect(screen.queryByTestId("words-card")).toBeNull();
    cleanup();
    draw({ earlier: [], original: null });
    expect(screen.queryByTestId("words-card")).toBeNull();
    await waitFor(() => expect(screen.getByText("Adding this to our payroll engine.")).toBeInTheDocument());
  });
});

describe("taking work out (RP-09)", () => {
  const reposts = (me: string | null): Reposts => ({ me, open: vi.fn(), undo: vi.fn(), remove: vi.fn(), removeWork: vi.fn(), startPost: vi.fn() });
  const work = { builds: new Map([["b1", { id: "b1", slug: "iht", title: "Inheritance tax desk calculator", madeWith: null, status: "published", published_at: null, builderId: "amara", builder: "amara" }]]), nodes: new Map(), asked: new Set(["b1"]) };
  const piece = (position: number) => ({ position, kind: "step" as const, buildId: "b1", nodeId: "n4", partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: { title: "Step", source: { makerId: "amara" } } });
  const show = (given: Reposts, props: Partial<PostCardProps> = {}, over: Partial<Post> = {}, under: RepostCard | null = { earlier: [], original: step }, later: Post[] = []) => {
    const one = post({ attachments: [piece(0)], ...over });
    const card = toCardData(one, { work, signed: new Map(), digests: new Map(), reposts: under ? new Map([[one.id, under]]) : new Map(), threads: new Map([["p1", later]]), now: NOW, hrefOf: (row) => `/openbuilds/topics/${row.id}` });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RepostsContext.Provider value={given}>
            <PostCard x="desktop" card={card} {...props} />
          </RepostsContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  };
  const menu = async (name: RegExp) => {
    fireEvent.keyDown(screen.getByRole("button", { name }), { key: "Enter" });
    return (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
  };
  const ROW = "Remove my work from this post";
  beforeAll(() => learnReposts(true));

  it("is in the builder's menu on someone else's repost, for every piece of theirs", async () => {
    const given = reposts("amara");
    show(given, {}, { attachments: [piece(0), { ...piece(1), snapshot: null }] });
    expect(await menu(/^More/)).toContain(ROW);
    fireEvent.click(screen.getByRole("menuitem", { name: ROW }));
    expect(given.removeWork).toHaveBeenCalledWith({ id: "p1", positions: [0, 1] });
  });

  it("is in the menu of an ordinary post, which has one for it alone", async () => {
    const given = reposts("amara");
    show(given, {}, {}, null);
    expect(await menu(/^More for this post$/)).toEqual([ROW]);
    fireEvent.click(screen.getByRole("menuitem", { name: ROW }));
    expect(given.removeWork).toHaveBeenCalledWith({ id: "p1", positions: [0] });
  });

  it("is nobody else's: not another reader's, not the writer's, not signed out", async () => {
    for (const me of ["ana", "kit", null]) {
      show(reposts(me));
      expect(await menu(/^More/)).not.toContain(ROW);
      cleanup();
    }
    show(reposts("ana"), {}, {}, null);
    expect(screen.queryByRole("button", { name: /^More/ })).toBeNull();
  });

  it("is a later post's own on the thread's page, beside nothing its writer has", async () => {
    const given = reposts("amara");
    const later = post({ id: "p2", rootId: "p1", threadPosition: 2, body: "And the cases.", attachments: [piece(0)] });
    show(given, { page: true }, { attachments: [] }, { earlier: [], original: { of: "step", state: "step" } }, [later]);
    const own = within(screen.getByTestId("later-post"));
    fireEvent.keyDown(own.getByRole("button", { name: /^More/ }), { key: "Enter" });
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([ROW, "Copy link"]);
    fireEvent.click(items[0]);
    expect(given.removeWork).toHaveBeenCalledWith({ id: "p2", positions: [0] });
  });

  it("isn't there while reposts aren't live", async () => {
    forgetReposts();
    show(reposts("amara"));
    expect(await menu(/^More/)).not.toContain(ROW);
    learnReposts(true);
  });
});

it("says what has gone where the writer's own work was, with nothing to press (RP-09)", () => {
  draw({ earlier: [], original: step }, {}, { gone: [{ position: 1, kind: "session", removed: "session" }, { position: 2, kind: "step", removed: "builder" }] });
  expect(screen.getAllByTestId("card-own").map((node) => node.textContent)).toEqual(["Session removed", "Removed by the builder"]);
  for (const one of screen.getAllByTestId("card-own")) expect(within(one).queryByRole("button")).toBeNull();
});
