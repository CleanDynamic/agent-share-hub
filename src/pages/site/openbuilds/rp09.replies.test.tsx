// RP-09: taking your work out of a reply, and a post a moderator hid has no Repost.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { RepostsContext, type Reposts } from "@/components/reposts/repostsContext";
import type { CardWork } from "@/lib/openbuilds/cardWork";
import type { Post, PostThread } from "@/lib/openbuilds/types";
import { learnReposts } from "@/lib/reposts/live";
import { homePostItemOf } from "@/pages/site/home/homeTopics";

import { replyItem } from "./postModel";
import { ReplyList, type ReplyActions } from "./PostReplies";

const NOW = Date.parse("2026-12-26T09:00:00Z");
const work: CardWork = { builds: new Map([["b1", { id: "b1", slug: "iht", title: "Inheritance tax desk calculator", madeWith: null, status: "published", published_at: null, builderId: "amara", builder: "amara" }]]), nodes: new Map(), asked: new Set(["b1"]) };
const post = (over: Partial<Post>): Post => ({
  id: "r1", authorId: "kit", parentId: "p1", rootId: "p1", title: null, kind: null, body: "This one.", aboutBuildId: null, aboutNodeId: null, stillOpen: false, tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null,
  likeCount: 0, createdAt: "2026-12-24T14:26:00Z", updatedAt: "2026-12-24T14:26:00Z", author: { id: "kit", handle: "kit", name: "Kit Ward", avatarUrl: null }, attachments: [], spaces: [], replyCount: 0, ...over,
});
const build = { position: 0, kind: "build" as const, buildId: "b1", nodeId: null, partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: null };
const actions = { onReply: vi.fn(), onLike: vi.fn(), onPin: vi.fn(), onUnpin: vi.fn(), onHide: vi.fn(), branchHref: () => "" } satisfies ReplyActions;

const draw = (me: string | null, over: Partial<Post>) => {
  const removeWork = vi.fn();
  const reply = replyItem({ ...post(over), replies: [] } as PostThread, 0, { work, signed: new Map(), liked: new Set(), now: NOW, stepLabels: new Map(), handleOf: () => null, canPin: false, canHide: false });
  render(
    <MemoryRouter>
      <RepostsContext.Provider value={{ me, open: vi.fn(), undo: vi.fn(), remove: vi.fn(), removeWork, startPost: vi.fn() } satisfies Reposts}>
        <ReplyList items={[reply]} actions={actions} />
      </RepostsContext.Provider>
    </MemoryRouter>,
  );
  return removeWork;
};

beforeAll(() => learnReposts(true));
afterEach(cleanup);

describe("a reply carrying someone's work", () => {
  it("has the row in its menu for whoever built it, and no menu for anyone else", async () => {
    const removeWork = draw("amara", { attachments: [build] });
    fireEvent.keyDown(screen.getByRole("button", { name: "More for this reply" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove my work from this post" }));
    expect(removeWork).toHaveBeenCalledWith({ id: "r1", positions: [0] });
    cleanup();
    draw("ana", { attachments: [build] });
    expect(screen.queryByRole("button", { name: "More for this reply" })).toBeNull();
  });

  it("says so in its place once it is out", () => {
    draw("amara", { gone: [{ position: 0, kind: "build", removed: "builder" }] });
    expect(screen.getByTestId("original-gone")).toHaveTextContent(/^Removed by the builder$/);
    expect(screen.queryByRole("button", { name: "More for this reply" })).toBeNull();
  });
});

describe("a post a moderator hid", () => {
  it("can't be reposted, by those who still see it", () => {
    const entry = { kind: "post", key: "post:p1", at: "2026-12-24T14:26:00Z", postId: "p1", replyCount: 0 } as never;
    const read = (over: Partial<Post>) => ({ posts: new Map([["p1", post({ id: "p1", parentId: null, ...over })]]), liked: new Set(), newReplies: {}, extras: { work, digests: new Map(), signed: new Map(), labelled: new Set(), reposts: new Map(), threads: new Map() } }) as never;
    const action = { on: false, count: 2, onPress: () => undefined };
    expect(homePostItemOf(entry, read({}), NOW, undefined, () => action)).toMatchObject({ repost: action });
    expect((homePostItemOf(entry, read({ hiddenBy: "ola" }), NOW, undefined, () => action) as { repost?: unknown }).repost).toBeUndefined();
  });
});
