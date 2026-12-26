/* SV-10: `/`, the container.

   Loads Home's data through `src/lib/` functions only, maps it to `HomeView`'s props and renders it. No Supabase call in
   this file. Every section loads on its own and says so in its own place when it fails.

   TWO ROUNDS. Round 1: every read that does not depend on another starts at once with the feed's first page, the left
   and right columns included. Round 2: only what needs the feed's ids: the build posts' `post_doc` (in batches, below),
   their engagement, and the reader's Me too marks on the asks shown.

   `post_doc` ONLY WHERE IT IS SEEN. It is heavy (SV-03 took it out of list reads). The posts in the first screen are read
   as soon as the feed answers; the rest as each comes within one screen of view, one request per batch.

   THE ADDRESS HOLDS THE TAB AND THE KIND (`?tab=following`, `?kind=notes`): the same page with new parameters, so the old
   items stay until the new arrive and nothing fades. A signed-out reader who asks for Following is sent to sign in. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { topicHref } from "@/components/post/postCardModel";
import { reportError } from "@/lib/errors/report";
import { SITE_NAME, siteUrl } from "@/lib/site";
import { feedMedia, useSignedMedia, type CardMedia } from "@/components/gallery/cardMedia";
import { PageArrival } from "@/components/shell/PageArrival";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useSessionPhase } from "@/components/pagestate/useSessionPhase";
import { allFailed, type ReadLike } from "@/components/pagestate/pageStateModel";
import { useAuth } from "@/contexts/AuthContext";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import { librarySessionsKey, useLibrarySessions } from "@/hooks/useLibrarySessions";
import { listPosts, postKey } from "@/lib/openbuilds";
import { listPublishedBuildsByCreator } from "@/lib/build/builds";
import { listDraftFirstPrompts, listDraftsWithSessions } from "@/lib/build/drafts";
import { copyToClipboard } from "@/lib/deepLink";
import { getGalleryBuildsByIds, listGallery } from "@/lib/build/gallery";
import { attachSession } from "@/lib/build/sessions";
import { listCommentItems } from "@/lib/feed/commentItems";
import { listActivityFor } from "@/lib/feed/activity";
import { getFollowingFeed } from "@/lib/feed/followingFeed";
import { getBuildFeed, type FeedItem, type PostFeedEntry, type RepostedPiece } from "@/lib/feed/getBuildFeed";
import { likePost, unlikePost } from "@/lib/openbuilds";
import { readFeedTopics } from "@/lib/openbuilds/feedTopics";
import { listYourThreads } from "@/lib/openbuilds/follows";
import { yourThreadsKey } from "@/pages/site/openbuilds/openBuildsFeedModel";
import { yourThreadsOf } from "@/pages/site/openbuilds/yourThreads";
import { readFeedAnswers } from "@/lib/feed/answers";
import { NO_TIES, cardReason, readReaderTies } from "@/lib/feed/cardReasons";
import { listStepThreads } from "@/lib/watch/stepThreads";
import { saveItem, savedPostIds, unsaveItem } from "@/lib/library/savedItems";
import { REPLY_BOX_ID, ReplyBox } from "@/pages/site/openbuilds/ReplyBox";
import { replyDraftTitle } from "@/pages/site/openbuilds/postModel";
import { cardLines } from "@/lib/classify/lines";
import { LIST_STALE_MS } from "@/lib/query/client";
import { usePageReady } from "@/lib/routing/pageReady";
import { draftMeta, draftRowTitle, isUntitled, promptLine, sessionDate } from "@/pages/site/drafts/draftsModel";

import { usePieceReads } from "@/components/reposts/usePieceReads";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import type { RepostThing } from "@/components/reposts/repostsContext";
import { feedItemOf, isChecking, useSendingReposts } from "@/lib/reposts/sending";

import { HomeLoadingView } from "./HomeFrame";
import { HomeView, type HomeScope, type Loadable } from "./HomeView";
import { checkingItemOf, feedTopicIds, homePostItemOf } from "./homeTopics";
import { homeThreadRows } from "./homeThreads";
import {
  filterOf,
  firstScreenPosts,
  feedKey,
  feedWaitsForSession,
  homeItemOf,
  type HomeFeedRow,
  newerThan,
  newAuthorsOf,
  readHomeSeen,
  shownItems,
  sinceSection,
  commentSection,
  withoutAnswerReplies,
  writeHomeSeen,
  type HomeFilter,
  type HomePostDetail,
  HOME_BUILD_ROWS,
  broughtBy,
  STILL_OPEN_SHOWN,
  stillOpenRows,
  type StillOpenScope,
} from "./homeModel";
import { SAVE_FAILED, COPY_LINK_FAILED, DONE } from "@/lib/copy/copy";

const STALE_MS = LIST_STALE_MS;
const SIGN_IN = "/login?redirect=/";

/** The part of a query a section reads. G1: a read that never answers fails at READ_TIMEOUT_MS by itself, so no section
    keeps a timer of its own. */
type SectionRead<T> = { data: T | undefined; error: unknown; status: "pending" | "error" | "success"; fetchStatus: "fetching" | "paused" | "idle"; refetch: () => unknown };

/** A section's state: signed out, loading, failed, or its data mapped for the view. */
function loadable<T, U>(signedIn: boolean | null, query: SectionRead<T>, map: (data: T) => U): Loadable<U> {
  if (signedIn === null) return { status: "loading" };
  if (!signedIn) return { status: "signed-out" };
  return publicLoadable(query, map);
}

function publicLoadable<T, U>(query: SectionRead<T>, map: (data: T) => U): Loadable<U> {
  if (query.data !== undefined) return { status: "ready", data: map(query.data) };
  if (query.status === "error") return { status: "error", onRetry: () => void query.refetch(), error: query.error, retrying: query.fetchStatus === "fetching" };
  return { status: "loading" };
}

/** One batch of build posts, read with their post_doc. */
const postsQuery = (ids: string[]) => ({
  queryKey: ["build", "getGalleryBuildsByIds", ids.join(",")],
  queryFn: () => getGalleryBuildsByIds(ids),
  staleTime: STALE_MS,
});

/** The ids of a feed's build posts and rebuilds, in order: a rebuild's thread opens in place too. */
const postIds = (items: readonly FeedItem[]) => items.filter((item) => item.kind === "build" || item.kind === "rebuild").map((item) => item.build.id);

export function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();

  const userId = user?.id ?? null;
  const signedIn = authLoading ? null : userId !== null;
  const scope: HomeScope = params.get("tab") === "following" && userId ? "following" : "everyone";
  const filter = filterOf(params.get("kind"));

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const onScopeChange = (next: HomeScope) => {
    if (next === "following" && !userId) {
      navigate(SIGN_IN);
      return;
    }
    setParam("tab", next === "following" ? "following" : null);
  };
  const onFilterChange = (next: HomeFilter) => setParam("kind", next === "all" ? null : next);

  /* ── round 1: the feed ── */

  /* New since you looked: the previous visit, read once; this one is recorded when the first page has arrived. The items
     newer than it are held back until the pill is chosen. */
  const [seenAt] = useState(readHomeSeen);
  const [revealedByPill, setRevealed] = useState(false);
  /* Prompt 29a: a phone has no pill to show the posts held back, so it shows them at once; what is new after that arrives with
     the pull to refresh. Desktop holds them back for its pill as before. */
  const phone = useIsPhone();
  const revealed = revealedByPill || phone;

  const feedQuery = useInfiniteQuery({
    queryKey: feedKey(scope, userId),
    // UX-01 P5: Everyone starts at once; Following waits for the reader.
    enabled: !feedWaitsForSession(scope) || !authLoading,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const page = await (scope === "following" ? getFollowingFeed({ before: pageParam }) : getBuildFeed({ before: pageParam, onlyFollowing: false }));
      // The first screen's posts are asked for the moment the first page answers, not a render later: round 2 at once.
      if (!pageParam) void qc.prefetchQuery(postsQuery(firstScreenPosts(shownItems(page.items, seenAt, revealed))));
      return page;
    },
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    staleTime: STALE_MS,
    // Everyone to Following keeps the first list on screen until the second arrives.
    placeholderData: keepPreviousData,
  });

  const items = useMemo(() => {
    const byKey = new Map<string, HomeFeedRow>();
    for (const page of feedQuery.data?.pages ?? []) for (const item of page.items) byKey.set(item.key, item);
    return [...byKey.values()];
  }, [feedQuery.data]);

  /* UX-07 P1: the topics and reply groups the feed carries, kept apart from the build items, newest first. */
  /* RP-04: the reader's own reposts with words from this visit: first while they are checked, then with the feed's rows until the feed
     has them itself. */
  const sending = useSendingReposts();
  const checking = useMemo(() => sending.filter(isChecking), [sending]);
  const sent = useMemo(() => new Map(sending.map((one) => [one.id, one.under])), [sending]);
  const postEntries = useMemo(() => {
    const byKey = new Map<string, PostFeedEntry>();
    for (const page of feedQuery.data?.pages ?? []) for (const entry of page.postItems ?? []) byKey.set(entry.key, entry);
    const inFeed = new Set([...byKey.values()].map((entry) => entry.postId));
    return [...sending.filter((one) => !isChecking(one) && !inFeed.has(one.id)).map(feedItemOf), ...byKey.values()];
  }, [feedQuery.data, sending]);

  /* RP-03: the sessions and steps people the reader follows reposted. */
  const pieces = useMemo(() => {
    const byKey = new Map<string, RepostedPiece>();
    for (const page of feedQuery.data?.pages ?? []) for (const piece of page.pieces ?? []) byKey.set(piece.key, piece);
    return [...byKey.values()];
  }, [feedQuery.data]);

  /* CN-05 H3: the builds posted in answer to a topic: the build's card says so, and the reply that carried it has no card of its own.
     Asked with each page, so it lands with round 2; until it does the reply shows, as it does if the read fails. */
  const answerOf = useMemo(() => items.map((item) => ({ id: item.build.id, makerId: item.maker.id, at: item.build.published_at ?? item.at })), [items]);
  const answers = useQuery({
    queryKey: ["feed", "readFeedAnswers", answerOf.map((build) => build.id).join(",")],
    queryFn: () => readFeedAnswers(answerOf),
    enabled: answerOf.length > 0,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
  const entries = useMemo(() => (answers.data?.size ? withoutAnswerReplies(items, postEntries, answers.data) : postEntries), [items, postEntries, answers.data]);

  const recorded = useRef(false);
  useEffect(() => {
    if (feedQuery.isSuccess && !recorded.current) {
      recorded.current = true;
      writeHomeSeen(Date.now());
    }
  }, [feedQuery.isSuccess]);
  // RP-03: what the reader reposted themselves is not news to them. Held back with the rest, it comes with the rest.
  const isSent = (entry: PostFeedEntry) => entry.kind === "post" && sent.has(entry.postId);
  const news = [...items, ...entries.filter((entry) => !isSent(entry)), ...pieces].filter((item) => !broughtBy(item, userId));
  const newCount = revealed ? 0 : newerThan(news, seenAt);
  const newAuthors = revealed ? [] : newAuthorsOf(news, seenAt);
  const all = revealed || newCount === 0;
  const shown = shownItems(items, seenAt, all);
  // RP-04: what the reader just wrote is never held back.
  const shownPosts = all ? entries : entries.filter((entry) => isSent(entry) || Date.parse(entry.at) <= (seenAt ?? 0));
  const shownPieces = shownItems(pieces, seenAt, all);

  /* Prompt 29a: the phone's pull to refresh. The feed query is refetched through React Query (the count of new posts is read from
     it), the posts held back for the pill are shown, and the count of posts that were not on screen before is what it announces. */
  const onRefresh = async (): Promise<number> => {
    const before = new Set<string>([...shown, ...shownPosts, ...shownPieces].map((item) => item.key));
    const result = await feedQuery.refetch();
    if (result.isError) throw result.error;
    const after = new Set<string>();
    for (const page of result.data?.pages ?? []) {
      for (const item of page.items) after.add(item.key);
      for (const entry of page.postItems ?? []) after.add(entry.key);
      for (const piece of page.pieces ?? []) after.add(piece.key);
    }
    setRevealed(true);
    return [...after].filter((key) => !before.has(key)).length;
  };

  /* ── round 1: the columns ── */

  /* Since you were last here: the rebuilds of the reader's builds since the previous visit. `seenAt` is
     read once above, so the window does not move when this visit is recorded. No earlier visit: nothing to say. */
  const activity = useQuery({
    queryKey: ["feed", "listActivityFor", userId, seenAt],
    queryFn: () => listActivityFor({ userId: userId!, since: seenAt!, limit: 5 }),
    enabled: userId !== null && seenAt !== null,
    staleTime: STALE_MS,
  });

  /* CS-13: the builds with new comments since the previous visit: the reader's own and the ones they commented on, one row each. */
  const comments = useQuery({
    queryKey: ["feed", "listCommentItems", userId, seenAt],
    queryFn: () => listCommentItems(userId!, new Date(seenAt!).toISOString()),
    enabled: userId !== null && seenAt !== null,
    staleTime: STALE_MS,
  });

  /* UX-08 P3: Still open: the topics still waiting for a piece, from the reader's spaces (everyone's when signed out). One request,
     started with the rest of the first round; it waits only for the session check to say which. */
  const stillOpenScope: StillOpenScope = signedIn ? "spaces" : "everyone";
  /* CN-05 H4: the open-work panel becomes Your threads once a read point is live: the topics' (CM-09) or the steps' (CN-00). Each
     answers null before its migration; with neither, today's panel stays. */
  const threads = useQuery({ queryKey: yourThreadsKey(userId), queryFn: listYourThreads, enabled: userId !== null });
  const stepThreads = useQuery({ queryKey: ["watch", "listStepThreads", userId], queryFn: listStepThreads, enabled: userId !== null });
  const stillOpen = useQuery({
    queryKey: postKey("listPosts", stillOpenScope, "stillOpen", STILL_OPEN_SHOWN),
    queryFn: () => listPosts({ scope: stillOpenScope, stillOpen: true, limit: STILL_OPEN_SHOWN }),
    enabled: signedIn !== null,
    staleTime: STALE_MS,
  });

  const endCards = useQuery({ queryKey: ["build", "listGallery", 2], queryFn: () => listGallery({ limit: 2 }), staleTime: STALE_MS });

  const drafts = useQuery({
    queryKey: ["build", "listDraftsWithSessions", userId],
    queryFn: () => listDraftsWithSessions(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  /* UX-03 P7: the untitled drafts' first prompts, beside the drafts, so a draft with no title is shown by its prompt. */
  const draftPrompts = useQuery({
    queryKey: ["build", "listDraftFirstPrompts", userId],
    queryFn: () => listDraftFirstPrompts(userId),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });
  const library = useLibrarySessions({ active: false, withUnfinished: false, enabled: userId !== null });
  /* UX-03 P6: the maker's live builds, for the room when nothing else in it has anything to show. Started with the rest of round 1. */
  const published = useQuery({
    queryKey: ["build", "listPublishedBuildsByCreator", userId, HOME_BUILD_ROWS],
    queryFn: () => listPublishedBuildsByCreator(userId!, { limit: HOME_BUILD_ROWS }),
    enabled: userId !== null,
    staleTime: STALE_MS,
  });

  /* ── round 2: the posts near the screen ── */

  // Held by its ids, so the near-screen observers are not set up again on every render.
  const firstKey = firstScreenPosts(shown).join(",");
  const firstBatch = useMemo(() => (firstKey ? firstKey.split(",") : []), [firstKey]);
  const [nearBatches, setNearBatches] = useState<string[][]>([]);
  const pending = useRef<Set<string>>(new Set());
  const asked = useMemo(() => new Set([...firstBatch, ...nearBatches.flat()]), [firstBatch, nearBatches]);
  const postKinds = useMemo(() => new Set(postIds(items)), [items]);
  const onPostsNear = useCallback(
    (ids: string[]) => {
      const fresh = ids.filter((id) => postKinds.has(id) && !asked.has(id) && !pending.current.has(id));
      if (fresh.length === 0) return;
      const startBatch = pending.current.size === 0;
      for (const id of fresh) pending.current.add(id);
      // The posts that come near together are asked for together: one request per batch.
      if (startBatch) {
        window.setTimeout(() => {
          const batch = [...pending.current];
          pending.current.clear();
          setNearBatches((before) => [...before, batch]);
        }, 0);
      }
    },
    [asked, postKinds],
  );
  const batches = [firstBatch, ...nearBatches].filter((batch) => batch.length > 0);
  const postReads = useQueries({ queries: batches.map(postsQuery) });
  const details = new Map<string, HomePostDetail>();
  for (const read of postReads) {
    for (const row of read.data ?? []) details.set(row.id, { build: row, modelsUsed: row.models_used, classification: row.classifiedAs ?? null });
  }
  const firstScreenSettled = firstBatch.length === 0 || (postReads[0] !== undefined && !postReads[0].isPending);

  /* ── round 2: what the topics' cards need beyond the feed rows (their spaces and attachments, the reader's likes) ── */

  const topicIds = feedTopicIds(postEntries);
  const topicKey = ["openbuilds", "readFeedTopics", topicIds.topics.join(","), topicIds.replies.join(","), userId] as const;
  const topicReads = useQuery({
    queryKey: topicKey,
    queryFn: () => readFeedTopics(topicIds.topics, topicIds.replies),
    enabled: topicIds.topics.length > 0 && !authLoading,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
  /* A failure is reported once, by the query client's global report (lib/errors/wire.ts). */

  /* A like changes the card at once and asks the database after; a refusal puts it back and says so. */
  const [likeShift, setLikeShift] = useState<Record<string, boolean>>({});
  const onTopicLike = async (postId: string, on: boolean) => {
    if (!userId) {
      navigate(SIGN_IN);
      return;
    }
    setLikeShift((current) => ({ ...current, [postId]: on }));
    try {
      await (on ? likePost(postId) : unlikePost(postId));
      await qc.invalidateQueries({ queryKey: ["openbuilds", "readFeedTopics"] });
    } catch (error) {
      reportError(error, { source: "home", context: "likePost" });
      toast.error(SAVE_FAILED);
    } finally {
      setLikeShift((current) => {
        const { [postId]: _done, ...rest } = current;
        return rest;
      });
    }
  };

  /* UX-07 P4: Save on a topic keeps it in the reader's Library (saved_items, kind 'post'); nobody else sees a save. */
  const savedTopics = useQuery({
    queryKey: ["library", "savedPostIds", userId, topicIds.topics.join(",")],
    queryFn: () => savedPostIds(topicIds.topics),
    enabled: userId !== null && topicIds.topics.length > 0,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
  const [saveShift, setSaveShift] = useState<Record<string, boolean>>({});
  const isTopicSaved = (postId: string) => saveShift[postId] ?? savedTopics.data?.has(postId) ?? false;
  const onTopicSave = async (postId: string, on: boolean) => {
    if (!userId) {
      navigate(SIGN_IN);
      return;
    }
    setSaveShift((current) => ({ ...current, [postId]: on }));
    try {
      const existing = savedTopics.data?.get(postId);
      if (on) await saveItem({ kind: "post", ref: postId });
      else if (existing) await unsaveItem(existing);
      await qc.invalidateQueries({ queryKey: ["library", "savedPostIds"] });
      void qc.invalidateQueries({ queryKey: ["library", "listSavedItems"] });
      void qc.invalidateQueries({ queryKey: ["library", "countSavedItems"] });
    } catch (error) {
      reportError(error, { source: "home", context: on ? "saveItem" : "unsaveItem" });
      toast.error(SAVE_FAILED);
    } finally {
      setSaveShift((current) => {
        const { [postId]: _done, ...rest } = current;
        return rest;
      });
    }
  };

  const isRepost = (postId: string) => sent.has(postId) || Boolean(topicReads.data?.extras.reposts?.get(postId)?.original);

  /* The one reply box, under the topic it answers. */
  const [replyAt, setReplyAt] = useState<string | null>(null);
  const replyEntry = replyAt ? postEntries.find((entry) => entry.postId === replyAt) : undefined;

  /* ── round 2: engagement and Me too, for the ids the feed holds ── */

  const engagementIds = useMemo(() => items.filter((item) => item.kind === "build" || item.kind === "rebuild").map((item) => item.build.id), [items]);
  const engagement = useEngagement(engagementIds);

  /* RP-03: every card's Repost, one read for the page. */
  const repostThings = useMemo<RepostThing[]>(
    () => [
      ...items.map((item): RepostThing => ({ target: { kind: "build", buildId: item.build.id }, slug: item.build.slug })),
      ...postEntries.flatMap((entry): RepostThing[] => (entry.kind === "post" ? [{ target: { kind: "post", postId: entry.postId } }] : [])),
      ...pieces.map((piece): RepostThing => ({ target: piece.target, slug: piece.build.slug })),
    ],
    [items, postEntries, pieces],
  );
  const repost = useRepostActions(repostThings);
  usePieceReads(pieces);

  const onAddSession = async (sessionId: string) => {
    try {
      const id = await attachSession(sessionId, { kind: "new" });
      toast("New build started.", { action: { label: "Open", onClick: () => navigate(`/compose/${id}`) } });
    } catch (error) {
      reportError(error, { source: "home", context: "attachSession" });
      toast.error("Couldn't start a build from that session. Try again.");
    } finally {
      void qc.invalidateQueries({ queryKey: ["build", "listDraftsWithSessions"] });
      void qc.invalidateQueries({ queryKey: librarySessionsKey });
      void qc.invalidateQueries({ queryKey: ["build", "countDraftBuilds"] });
    }
  };

  /* CN-05 H6: what ties the reader to the cards, for the one reason each may give. Everyone only: on Following every card is there
     because of a person. */
  const people = useMemo(() => [...new Set([...items.map((item) => item.maker.id), ...postEntries.map((entry) => (entry.kind === "post" ? entry.author.id : entry.reply.author.id))])].sort(), [items, postEntries]);
  const parents = useMemo(() => [...new Set(items.flatMap((item) => (item.kind === "rebuild" && item.build.parent_build_id ? [item.build.parent_build_id] : [])))].sort(), [items]);
  const ties = useQuery({
    queryKey: ["feed", "readReaderTies", userId, people.join(","), parents.join(",")],
    queryFn: () => readReaderTies(userId!, people, parents),
    enabled: userId !== null && scope === "everyone" && people.length > 0,
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });
  const readerTies = userId && ties.data ? ties.data : NO_TIES;

  /* ── pictures: one signing pass for the page ── */

  // useSignedMedia keys on the paths, so a new array with the same pictures signs nothing again.
  const media = (() => {
    const rows: CardMedia[] = [];
    const seen = new Set<string>();
    const push = (row: CardMedia | null) => {
      if (!row || seen.has(row.id)) return;
      seen.add(row.id);
      rows.push(row);
    };
    for (const item of shown) {
      if (item.kind !== "build") continue;
      for (const row of feedMedia(details.get(item.build.id)?.build ?? item.build)) push(row);
    }
    return rows;
  })();
  const srcByPath = useSignedMedia(media);

  /* ── mapping ── */

  const now = Date.now();
  const context = {
    details,
    // Drawn from the start, its counts filling in when they come, so the row does not push the feed down.
    engagement: (buildId: string) => engagementFor(engagement, buildId),
    repost,
    answer: (buildId: string) => answers.data?.get(buildId)?.topic ?? null,
    reason: (item: HomeFeedRow) => cardReason({ scope, authorId: item.maker.id, space: answers.data?.get(item.build.id)?.space, parentBuildId: item.kind === "rebuild" ? item.build.parent_build_id : null, topic: item.topic }, readerTies),
  };
  const postReason = (authorId: string, space: string | null) => (scope === "everyone" ? cardReason({ scope, authorId, space }, readerTies) : null);

  /* The page arrives once, with the feed's first page; it never goes back to its loading state after that (a new tab
     keeps the old items instead). Holding it for the first screen's posts as well was measured: no shift as a post takes
     its shape, but the arrival fade then lands on the largest element and LCP is about 150 ms later. The page-ready mark
     still waits for those posts: that is when the first screen is real. */
  const arrived = useRef(false);
  if (!feedQuery.isPending) arrived.current = true;
  const feedFailed = feedQuery.isError && items.length === 0;
  const feedStatus = feedFailed ? "error" : arrived.current ? "ready" : "loading";
  usePageReady("home", feedStatus !== "loading" && firstScreenSettled);

  /* G9: every region the reader can see failed (the feed, the open topics, and, signed in, the studio). */
  const regionReads: ReadLike[] = [feedQuery, stillOpen, ...(signedIn ? [drafts, library] : [])];
  // G18: drawn again when the session's phase moves, so allFailed below is read again (it holds while checking).
  useSessionPhase();
  const pageFailed = feedFailed && allFailed(regionReads) ? regionReads : undefined;

  return (
    <>
      <SeoHead
        title={SITE_NAME}
        description="Share what you built with AI. Read how it was made, reuse any step, and rebuild it your way."
        path="/"
      />
      {/* SV-04 P5: the page arrives over its loading state, the route's Placeholder, when the feed lands. */}
      <PageArrival loading={feedStatus === "loading"} placeholder={<HomeLoadingView />} region="Home" onRetry={() => void feedQuery.refetch()}>
        <HomeView
          now={now}
          since={seenAt !== null && activity.data ? sinceSection(activity.data, seenAt, now) : null}
          comments={seenAt !== null && comments.data ? commentSection(comments.data.filter((item) => item.reason === "built" || !(stepThreads.data ?? []).some((thread) => thread.buildId === item.buildId))) : null}
          drafts={loadable(signedIn, drafts, (rows) => ({
            total: rows.length,
            rows: rows
              .filter((draft) => draft.sessionCount > 0)
              .slice(0, 3)
              // UX-03 P7: an untitled draft is shown by its first prompt.
              .map((draft) => ({ id: draft.id, title: draftRowTitle({ ...draft, firstPrompt: draftPrompts.data?.get(draft.id) ?? null }), untitled: isUntitled(draft.title), meta: draftMeta(draft, now) })),
          }))}
          sessions={loadable(signedIn, library, (rows) => ({
            total: rows.length,
            rows: rows.slice(0, 2).map((session) => {
              const inDrafts = (session.draftIds ?? (session.buildId ? [session.buildId] : [])).length;
              return {
                id: session.id,
                title: promptLine(session),
                // "10 Oct · In 4 drafts": no tool and no model.
                meta: [sessionDate(session.createdAt, now), inDrafts > 0 ? `In ${inDrafts} ${inDrafts === 1 ? "draft" : "drafts"}` : null].filter(Boolean).join(" · "),
              };
            }),
          }))}
          onAddSession={(id) => void onAddSession(id)}
          scope={scope}
          onScopeChange={onScopeChange}
          filter={filter}
          onFilterChange={onFilterChange}
          feed={{
            status: feedStatus,
            items: [
              ...checking.map((one) => checkingItemOf(one, now)),
              ...shown.map((item) => homeItemOf(item, context)),
              ...shownPosts.map((entry) => {
                const drawn = homePostItemOf(entry, topicReads.data, now, postReason, repost, sent);
                if (drawn.kind !== "topic" || likeShift[drawn.postId] === undefined || likeShift[drawn.postId] === drawn.liked) return drawn;
                const on = likeShift[drawn.postId];
                return { ...drawn, liked: on, likes: Math.max(0, drawn.likes + (on ? 1 : -1)) };
              }),
              ...shownPieces.map((piece) => ({ kind: "piece" as const, key: piece.key, at: piece.at, piece, repost: repost(piece.target) })),
            ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
            hasMore: feedQuery.hasNextPage,
            loadingMore: feedQuery.isFetchingNextPage,
            onMore: () => void feedQuery.fetchNextPage(),
            onRetry: () => void feedQuery.refetch(),
            error: feedQuery.error,
            retrying: feedFailed && feedQuery.isFetching,
          }}
          newCount={newCount}
          newAuthors={newAuthors}
          onShowNew={() => setRevealed(true)}
          onRefresh={onRefresh}
          srcByPath={srcByPath}
          onPostsNear={onPostsNear}
          topics={{
            onLike: (postId, on) => void onTopicLike(postId, on),
            // RP-04: a repost's words are answered on its own page, where the box says who the reply goes to.
            onReply: (postId) => (isRepost(postId) ? navigate(`${topicHref(postId)}#${REPLY_BOX_ID}`) : setReplyAt((current) => (current === postId ? null : postId))),
            save: { isSaved: isTopicSaved, onSave: (postId, on) => void onTopicSave(postId, on) },
            box: replyEntry
              ? {
                  at: replyEntry.postId,
                  node: (
                    <ReplyBox
                      pageId={replyEntry.postId}
                      rootId={replyEntry.postId}
                      parentId={replyEntry.postId}
                      about={null}
                      onRemoveAbout={() => undefined}
                      signInTo={SIGN_IN}
                      draftTitle={replyDraftTitle({ body: replyEntry.kind === "post" ? replyEntry.body : replyEntry.root.body })}
                      onSent={() => {
                        setReplyAt(null);
                        toast("Replied.", { action: { label: "Open post", onClick: () => navigate(topicHref(replyEntry.postId)) } });
                        void qc.invalidateQueries({ queryKey: feedKey(scope, userId) });
                      }}
                    />
                  ),
                }
              : null,
          }}
          endCards={(endCards.data?.builds ?? []).map((build) => ({ id: build.id, title: build.title, href: `/b2/${build.slug}`, facts: cardLines(build.classifiedAs).line1.join(" · ") }))}
          requests={signedIn === null || (signedIn && (threads.isPending || stepThreads.isPending)) ? { status: "loading" } : publicLoadable(stillOpen, (page) => stillOpenRows(page.posts))}
          stillOpenScope={stillOpenScope}
          threads={homeThreadRows(threads.data ? yourThreadsOf(threads.data, now) : null, stepThreads.data)}
          published={loadable(signedIn, published, (result) => ({
            total: result.total,
            rows: result.rows.map((row) => ({ id: row.id, title: row.title, slug: row.slug, href: `/b2/${row.slug}`, published: row.published_at ? sessionDate(row.published_at, now) : "" })),
          }))}
          pageFailed={pageFailed}
          onCopyLink={(slug) =>
            void copyToClipboard(siteUrl(`/b2/${slug}`)).then((copied) => toast(copied ? DONE.linkCopied : COPY_LINK_FAILED))
          }
        />
      </PageArrival>
    </>
  );
}

export default HomePage;
