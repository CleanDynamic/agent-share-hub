// UX-05 Part 2: the OpenBuilds feed's address, keys and words. Pure.

import { postKey } from "@/lib/openbuilds/types";

/**
 * Where the reader is lives in the address: `?scope=everyone`, `?open=1` and `?unanswered=1`. A default value leaves it. CM-04: `open`
 * is Requests for help (the old Still open address keeps working), and `notAnswered` is Not answered, on by itself or with it.
 */
export type FeedScope = "mine" | "everyone";

export interface FeedAddress {
  scope: FeedScope;
  open: boolean;
  notAnswered: boolean;
  /** `?space=<slug>`: only that space's posts (the phone's space pills). Null: none. */
  space: string | null;
}

/** Signed in, the default is Your spaces; signed out there is only Everyone. */
export function readFeedAddress(params: URLSearchParams, signedIn: boolean): FeedAddress {
  return { scope: signedIn && params.get("scope") !== "everyone" ? "mine" : "everyone", open: params.get("open") === "1", notAnswered: params.get("unanswered") === "1", space: signedIn ? params.get("space") || null : null };
}

/** The address with `next` in it; a default value leaves the address. Other parameters stay. */
export function feedSearch(params: URLSearchParams, next: Partial<FeedAddress>, signedIn: boolean): URLSearchParams {
  const out = new URLSearchParams(params);
  if (next.scope !== undefined) {
    if (next.scope === "mine" || !signedIn) out.delete("scope");
    else out.set("scope", "everyone");
  }
  if (next.open !== undefined) {
    if (next.open) out.set("open", "1");
    else out.delete("open");
  }
  if (next.notAnswered !== undefined) {
    if (next.notAnswered) out.set("unanswered", "1");
    else out.delete("unanswered");
  }
  if (next.space !== undefined) {
    if (next.space) out.set("space", next.space);
    else out.delete("space");
  }
  return out;
}

/** The reads' keys, shared by the page and the route table's prefetch: ['posts', '<fn>', ...args]. */
export const feedKey = (scope: FeedScope, open: boolean, viewerId: string | null, spaceId?: string | null, notAnswered = false) =>
  postKey("listPostCards", "feed", scope, open, viewerId, ...(spaceId ? [spaceId] : []), ...(notAnswered ? [NOT_ANSWERED_KEY] : []));

/** CM-04: the mark a Not answered list's key ends with. */
export const NOT_ANSWERED_KEY = "not-answered";

/** CM-04: the filter chips, in order. All posts clears the other two. */
export const SHOW_COPY = { all: "All posts", requests: "Requests for help", notAnswered: "Not answered" } as const;
/** CN-06 H7: what Not answered means, as the chip's title and so its accessible description. Never on the page. */
export const NOT_ANSWERED_MEANS = "Not marked answered";
export const mySpacesKey = (viewerId: string | null) => postKey("listMySpaces", viewerId);
export const recentTimesKey = (ids: readonly string[]) => postKey("listRecentPostTimes", ...ids);
/** CM-09: the reader's threads, and the requests in their spaces waiting for a first reply. */
export const yourThreadsKey = (viewerId: string | null) => postKey("listYourThreads", viewerId);
export const waitingKey = (ids: readonly string[]) => postKey("listWaitingForFirstReply", ...ids);

/* ── CN-06 H5: Spaces ── */

export const openSpacesKey = postKey("listOpenSpaces");
export const SPACES_PANEL = "Spaces";
/** Rows in the panel: Find spaces holds the rest. */
export const SPACES_SHOWN = 5;

export interface OpenSpaceRow {
  id: string;
  slug: string;
  name: string;
  purpose: string;
  /** "12 posts"; null at zero. */
  posts: string | null;
}

/** The spaces the reader is not in, as they were read (newest first). */
export const openSpaceRows = (spaces: readonly { id: string; slug: string; name: string; description: string; posts: number }[], mine: readonly string[]): OpenSpaceRow[] =>
  spaces
    .filter((space) => !mine.includes(space.id))
    .slice(0, SPACES_SHOWN)
    .map((space) => ({ id: space.id, slug: space.slug, name: space.name, purpose: space.description.trim(), posts: space.posts > 0 ? `${space.posts} ${space.posts === 1 ? "post" : "posts"}` : null }));

/** Posts a page. */
export const FEED_PAGE = 20;

/** "3 new", or nothing at zero. */
export const newWords = (n: number): string | null => (n > 0 ? `${n} new` : null);

/** How many of a space's posts are newer than the reader's last visit (or the week, when there was none). */
export function freshCount(times: readonly string[] | undefined, seenAt: string | null): number {
  if (!times) return 0;
  const since = seenAt ? Date.parse(seenAt) : 0;
  return times.filter((time) => Date.parse(time) > since).length;
}

const SEEN_PREFIX = "openbuilds:seen:";
/** The time the reader last opened a space. Browser storage can be missing or refuse: then there is none. */
export function readSeen(slug: string): string | null {
  try {
    return window.localStorage.getItem(`${SEEN_PREFIX}${slug}`);
  } catch {
    return null;
  }
}
export function markSeen(slug: string, now: number = Date.now()): void {
  try {
    window.localStorage.setItem(`${SEEN_PREFIX}${slug}`, new Date(now).toISOString());
  } catch {
    /* a per-reader convenience only */
  }
}
