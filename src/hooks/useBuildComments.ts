// A build's comments and its part counts, as the page holds them (RC-P17).
//
// TWO REQUESTS, ISSUED TOGETHER ⟦neoscale-performance⟧: the first page of
// comments (replies and authors included, src/lib/social/comments.ts) and the
// comment count of every part, both asked for once the comments section comes
// within 400px of the viewport. The anatomy's part markers read the same cached
// counts without asking again, so the page never makes a third.
//
// A POSTED, EDITED OR DELETED COMMENT IS WRITTEN INTO THE CACHE, not re-read:
// the database has already answered with the row, and reading the whole list
// again to show one comment would cost the request the section was built to
// avoid. The build's comment count and the part's count move with it.

import { useInfiniteQuery, useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import {
  countComment,
    listComments,
  listPartCommentCounts,
  nestComments,
  type BuildComment,
  type CommentPage,
  type PieceCounts,
} from "@/lib/social";

export const COMMENTS_KEY = "build-comments";
export const PART_COUNTS_KEY = "build-part-comments";

/** A conversation is not a ticker. */
const COMMENTS_STALE_MS = 30_000;

type Pages = InfiniteData<CommentPage, string | undefined>;

/** The comment pages, asked for only once `enabled`. */
export function useCommentPages(buildId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: [COMMENTS_KEY, buildId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listComments(buildId, { after: pageParam }),
    getNextPageParam: (last: CommentPage) => last.nextAfter ?? undefined,
    enabled,
    staleTime: COMMENTS_STALE_MS,
    refetchOnWindowFocus: false,
  });
}

/**
 * Each piece's comments and suggestions (CS-07: steps, sessions and parts). `enabled` false reads the cache only: the tiles and heads
 * show what the comments section asked for, and ask nothing. The counts are always whole: a cache holding the old shape (a map of
 * step ids) reads as no counts.
 */
export function usePartCommentCounts(buildId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [PART_COUNTS_KEY, buildId],
    queryFn: () => listPartCommentCounts(buildId as string),
    enabled: enabled && Boolean(buildId),
    staleTime: COMMENTS_STALE_MS,
    refetchOnWindowFocus: false,
    select: whole,
  });
}

function whole(counts: unknown): PieceCounts {
  const value = (counts ?? {}) as Partial<PieceCounts>;
  return { node: value.node ?? {}, session: value.session ?? {}, part: value.part ?? {} };
}

function withRows(page: CommentPage, rows: BuildComment[]): CommentPage {
  return { ...page, rows, comments: nestComments(rows) };
}

/** A new comment, at the end of what the reader has loaded. */
export function appendComment(queryClient: QueryClient, buildId: string, comment: BuildComment): void {
  queryClient.setQueryData<Pages>([COMMENTS_KEY, buildId], (data) => {
    if (!data || data.pages.length === 0) return data;
    const last = data.pages.length - 1;
    // CN-09 H30: a comment can arrive twice, posted here and heard, or heard as the page was read again.
    if (data.pages.some((page) => page.rows.some((row) => row.id === comment.id))) return data;
    return {
      ...data,
      pages: data.pages.map((page, index) => (index === last ? withRows(page, [...page.rows, comment]) : page)),
    };
  });
}

/** An edited comment, in place. */
export function replaceComment(queryClient: QueryClient, buildId: string, comment: BuildComment): void {
  queryClient.setQueryData<Pages>([COMMENTS_KEY, buildId], (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) =>
        page.rows.some((row) => row.id === comment.id)
          ? withRows(page, page.rows.map((row) => (row.id === comment.id ? comment : row)))
          : page,
      ),
    };
  });
}

/**
 * A deleted comment and the replies that went with it. Returns the rows that
 * left, so the caller can move the counts by what the reader could see.
 */
export function removeComment(queryClient: QueryClient, buildId: string, commentId: string): BuildComment[] {
  const removed: BuildComment[] = [];
  queryClient.setQueryData<Pages>([COMMENTS_KEY, buildId], (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => {
        const gone = page.rows.filter((row) => row.id === commentId || row.parentId === commentId);
        if (gone.length === 0) return page;
        removed.push(...gone);
        return withRows(page, page.rows.filter((row) => !gone.includes(row)));
      }),
    };
  });
  return removed;
}

/** A piece gained or lost a comment or a suggestion. A comment about no piece, or one that was deleted but kept, moves nothing. */
export function bumpPartCount(queryClient: QueryClient, buildId: string, comment: Parameters<typeof countComment>[1], delta: number): void {
  queryClient.setQueryData<PieceCounts>([PART_COUNTS_KEY, buildId], (counts) => (counts ? countComment(whole(counts), comment, delta) : counts));
}

/**
 * A comment its author deleted that has replies: it stays as "Comment deleted", its words and work cleared, its replies standing.
 * Returns the row as it was, so the caller can move the counts. Null when it is not in the pages held.
 */
export function markCommentDeleted(queryClient: QueryClient, buildId: string, commentId: string, at: string): BuildComment | null {
  let before: BuildComment | null = null;
  queryClient.setQueryData<Pages>([COMMENTS_KEY, buildId], (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => {
        const row = page.rows.find((candidate) => candidate.id === commentId);
        if (!row) return page;
        before = row;
        const cleared: BuildComment = { ...row, body: "", nodeId: null, sessionKey: null, partKey: null, workKind: null, snapshot: null, mediaPath: null, mediaKind: null, usedAt: null, usedBy: null, deletedAt: at, ownWork: undefined };
        return withRows(page, page.rows.map((candidate) => (candidate.id === commentId ? cleared : candidate)));
      }),
    };
  });
  return before;
}
