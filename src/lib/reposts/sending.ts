// RP-04: a repost with words from the moment it is sent. Its writer sees the card at once, marked Checking, and nobody else sees anything:
// nothing is written until the check has passed. Once it has its own id the card stays, with its own row, until the feed brings it.
//
// It is kept in the query cache, so signing out clears it with everything else that is the reader's own.

import { useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";

import type { BuildFeedPage, PostFeedItem } from "@/lib/feed/getBuildFeed";
import { PENDING_ID_PREFIX, isChecking } from "@/lib/openbuilds/pending";
import type { RepostCard, RepostPerson } from "./types";

export interface SendingRepost {
  clientId: string;
  /** Not one the database gives until it is written (`isChecking`). */
  id: string;
  at: string;
  words: string;
  author: RepostPerson;
  under: RepostCard;
}

export const SENDING_KEY = ["reposts", "sending"] as const;
const NONE: readonly SendingRepost[] = [];

const change = (queryClient: QueryClient, next: (was: readonly SendingRepost[]) => readonly SendingRepost[]) => queryClient.setQueryData<readonly SendingRepost[]>(SENDING_KEY, (was) => next(was ?? NONE));

/** Show it, first, marked Checking. Sending the same one again takes the place of the last try. */
export function startSending(queryClient: QueryClient, repost: Omit<SendingRepost, "id" | "at">, now = new Date()): void {
  // Kept for as long as the page is open: a list off the screen would otherwise forget it.
  queryClient.setQueryDefaults(SENDING_KEY, { gcTime: Infinity, staleTime: Infinity });
  change(queryClient, (was) => [{ ...repost, id: `${PENDING_ID_PREFIX}${repost.clientId}`, at: now.toISOString() }, ...was.filter((one) => one.clientId !== repost.clientId)]);
}

/** It is written: the same card, with the post's own id. */
export function finishSending(queryClient: QueryClient, clientId: string, id: string): void {
  change(queryClient, (was) => was.map((one) => (one.clientId === clientId ? { ...one, id } : one)));
}

/** Nothing was written, or it has been deleted. */
export function dropSending(queryClient: QueryClient, clientId: string): void {
  change(queryClient, (was) => was.filter((one) => one.clientId !== clientId));
}

/** Take a deleted post out of every feed on the page. */
export function removeFromFeeds(queryClient: QueryClient, postId: string): void {
  queryClient.setQueriesData<InfiniteData<BuildFeedPage>>({ queryKey: ["feed", "getBuildFeed"] }, (data) =>
    data && { ...data, pages: data.pages.map((page) => (page.postItems?.some((entry) => entry.postId === postId) ? { ...page, postItems: page.postItems.filter((entry) => entry.postId !== postId) } : page)) },
  );
}

export function useSendingReposts(): readonly SendingRepost[] {
  return useQuery<readonly SendingRepost[]>({ queryKey: SENDING_KEY, queryFn: () => NONE, enabled: false, initialData: NONE, gcTime: Infinity, staleTime: Infinity }).data;
}

/** One that is written, as the feed's own row will have it. */
export const feedItemOf = (repost: SendingRepost): PostFeedItem => ({
  kind: "post",
  key: `post:${repost.id}`,
  at: repost.at,
  postId: repost.id,
  author: { id: repost.author.id, handle: repost.author.handle, name: repost.author.name, avatarUrl: repost.author.avatarUrl },
  body: repost.words,
  stillOpen: false,
  replyCount: 0,
});

export { isChecking };
