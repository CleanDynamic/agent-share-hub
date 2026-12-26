// RP-04: a repost with words as Home draws it: what is under it, whose replies it counts, and the reader's own while the check runs.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { PostFeedItem } from "@/lib/feed/getBuildFeed";
import { NO_CARD_WORK } from "@/lib/openbuilds/cardWork";
import type { FeedTopics } from "@/lib/openbuilds/feedTopics";
import type { RepostCard } from "@/lib/reposts/types";

import { checkingItemOf, homePostItemOf, postOfRow } from "./homeTopics";

const NOW = Date.parse("2026-12-24T14:30:00Z");
const person = (name: string) => ({ id: name.toLowerCase(), handle: name.toLowerCase(), name: `${name} Chen`, avatarUrl: null });
const entry = { kind: "post", key: "post:p1", at: "2026-12-24T14:00:00Z", postId: "p1", author: person("Priya"), body: "We hit this last month.", stillOpen: false, replyCount: 1 } as unknown as PostFeedItem;
const words = (kind: string | null): RepostCard => ({
  earlier: [],
  original: { of: "post", state: "ok", id: "help", rootId: "help", title: "My Lovable app signs in locally", kind, body: "", createdAt: "2026-12-24T10:00:00Z", replyCount: 5, isRepost: false, author: person("Maya") },
});
const read = (under: RepostCard): FeedTopics => ({ posts: new Map([["p1", { ...postOfRow(entry), replies: [] }]]), extras: { work: NO_CARD_WORK, digests: new Map(), signed: new Map(), labelled: new Set(), reposts: new Map([["p1", under]]) }, liked: new Set(), newReplies: {} }) as unknown as FeedTopics;

describe("a repost with words on Home", () => {
  it("counts the request's replies when that is where a reply goes, and its own otherwise", () => {
    expect(homePostItemOf(entry, read(words("ask_for_help")), NOW)).toMatchObject({ kind: "topic", replies: 5 });
    expect(homePostItemOf(entry, read(words("discuss")), NOW)).toMatchObject({ replies: 1 });
    expect(homePostItemOf(entry, read({ earlier: [], original: { of: "step", state: "builder" } }), NOW)).toMatchObject({ replies: 1 });
  });

  it("is drawn from its row until what is under it has been read, or from what the reader just posted", () => {
    const plain = homePostItemOf(entry, undefined, NOW);
    expect(plain.kind === "topic" && plain.card.repost).toBeFalsy();
    const sent = homePostItemOf(entry, undefined, NOW, undefined, undefined, new Map([["p1", words("discuss")]]));
    expect(sent.kind === "topic" && sent.card.repost?.under.original).toMatchObject({ of: "post", id: "help" });
  });

  it("while the check runs it is the reader's alone, with nothing to press under it", () => {
    const item = checkingItemOf({ id: "pending-c1", clientId: "c1", at: "2026-12-24T14:29:00Z", author: person("Kit"), words: "Adding this.", under: words("discuss") } as unknown as Parameters<typeof checkingItemOf>[0], NOW);
    expect(item).toMatchObject({ key: "sending:c1", postId: "pending-c1", likes: 0, replies: 0 });
    expect(item.repost).toBeUndefined();
    expect(item.card.repost?.under.original).toMatchObject({ id: "help" });
  });
});
