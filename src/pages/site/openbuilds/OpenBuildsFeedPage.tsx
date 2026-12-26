/* UX-05 Part 2: /openbuilds, the container.

   Loads through `src/lib/openbuilds` only (UX-04's layer; the prompt calls it `src/lib/posts`), maps the results to
   `OpenBuildsFeedView`'s props, and opens the posting windows. Round 1 starts together: the posts with their cards' extras
   (the posts, then one round for the work, replies and pictures they name, inside `listPostCards`) and the reader's spaces. The `n new` counts need the reader's space ids, so they are one read behind and never hold the page.

   WHERE THE READER IS lives in the address (`?scope=everyone`, `?open=1`). Changing either is the same page with new
   parameters: the old list stays until the new arrives, with no fade. */

import { Suspense, lazy, useEffect, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { SeoHead } from "@/components/SeoHead";
import { OPENBUILDS_SEO } from "./openBuildsSeo";
import { PageArrival } from "@/components/shell/PageArrival";
import { useSessionPhase } from "@/components/pagestate/useSessionPhase";
import { allFailed, type ReadLike } from "@/components/pagestate/pageStateModel";
import { toCardData, topicHref } from "@/components/post/postCardModel";
import { useAuth } from "@/contexts/AuthContext";
import { useAttachedBuildReposts } from "@/components/reposts/useAttachedBuildReposts";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import { joinSpace, listMySpaces, listOpenSpaces, listPostCards, listRecentPostTimes } from "@/lib/openbuilds";
import { listWaitingForFirstReply, listYourThreads } from "@/lib/openbuilds/follows";
import { SITE_NAV } from "@/components/shell/siteNav";
import { space } from "@/lib/theme/space";
import { usePageReady } from "@/lib/routing/pageReady";

import { OpenBuildsFeedLoadingView } from "./OpenBuildsFeedFrame";
import { OpenBuildsFeedView } from "./OpenBuildsFeedView";
import { SpacesPanel } from "./SpacesPanel";
import { YourThreads } from "./YourThreads";
import { waitingRowsOf, yourThreadsOf } from "./yourThreads";
import { FEED_PAGE, feedKey, feedSearch, freshCount, mySpacesKey, openSpaceRows, openSpacesKey, readFeedAddress, readSeen, recentTimesKey, waitingKey, yourThreadsKey } from "./openBuildsFeedModel";
import { toast } from "sonner";
import { screenError } from "@/lib/auth/authMessages";
import { finishAfterSignIn, takeFinish } from "@/lib/auth/finishAction";
import { JOIN_SPACE_FAILED } from "@/lib/copy/copy";
import { reportError } from "@/lib/errors/report";
import type { PostingWindow } from "./PostingWindows";

const PostingWindows = lazy(() => import("./PostingWindows"));

export default function OpenBuildsFeedPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { user, profile, loading: authLoading } = useAuth();
  const viewerId = user?.id ?? null;
  const address = readFeedAddress(params, viewerId !== null);
  const now = Date.now();

  /* ── round 1 ── */

  // A space pill (`?space=slug`) narrows the feed to that space; its id comes from the reader's spaces.
  const mine = useQuery({ queryKey: mySpacesKey(viewerId), queryFn: listMySpaces, enabled: viewerId !== null });
  const pickedSpace = address.space ? (mine.data ?? []).find((space) => space.slug === address.space) ?? null : null;
  const feed = useInfiniteQuery({
    queryKey: feedKey(address.scope, address.open, viewerId, pickedSpace?.id, address.notAnswered),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listPostCards({ scope: address.scope === "mine" && !pickedSpace ? "spaces" : "everyone", ...(pickedSpace ? { spaceId: pickedSpace.id } : null), requests: address.open || undefined, notAnswered: address.notAnswered || undefined, offset: pageParam, limit: FEED_PAGE }),
    getNextPageParam: (last) => last.next ?? undefined,
    placeholderData: keepPreviousData,
    // The key carries the reader: asked once the session is known, never once as nobody first.
    enabled: !authLoading && (!address.space || !mine.isPending),
  });
  const spaceIds = (mine.data ?? []).map((space) => space.id);
  const times = useQuery({ queryKey: recentTimesKey(spaceIds), queryFn: () => listRecentPostTimes(spaceIds), enabled: spaceIds.length > 0 });
  /* CM-09: Your threads and Waiting for a first reply, beside the feed and never holding it. Null while following is not live: the
     column is not drawn. */
  const threads = useQuery({ queryKey: yourThreadsKey(viewerId), queryFn: listYourThreads, enabled: viewerId !== null });
  const waiting = useQuery({ queryKey: waitingKey(spaceIds), queryFn: () => listWaitingForFirstReply(spaceIds), enabled: threads.data != null && spaceIds.length > 0 });

  /* CN-06 H5: Spaces, last in the same column. It holds nothing up, and waits for the reader's own so a space they are in never shows. */
  const open = useQuery({ queryKey: openSpacesKey, queryFn: listOpenSpaces, enabled: !authLoading });
  const openRows = viewerId !== null && !mine.data ? [] : openSpaceRows(open.data ?? [], (mine.data ?? []).map((space) => space.id));

  /* G1: a read that never answers fails at READ_TIMEOUT_MS by itself, so the page keeps no timer of its own. A failed
     read is reported once, by the query client's global report (lib/errors/wire.ts). */
  const out = (query: { status: string; fetchStatus: string }) => query.status === "pending" && query.fetchStatus !== "idle";
  const arriving = authLoading || out(feed) || (viewerId !== null && out(mine));
  usePageReady("openbuilds", !arriving);
  /* G9: every region failed (the posts, and, signed in, the reader's spaces). */
  const regionReads: ReadLike[] = [feed, ...(viewerId !== null ? [mine] : [])];
  // G18: drawn again when the session's phase moves, so allFailed below is read again (it holds while checking).
  useSessionPhase();
  const pageFailed = allFailed(regionReads) ? regionReads : undefined;

  /* ── the windows ── */

  const [win, setWin] = useState<PostingWindow | null>(null);
  const signIn = () => navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
  const onPost = () => {
    if (viewerId) return setWin({ kind: "post" });
    // CN-12: back to the same feed, with the window open.
    const back = new URLSearchParams(location.search);
    back.set("new", "1");
    navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}?${back}`)}`);
  };
  const onJoin = async (spaceId: string) => {
    if (!viewerId) {
      finishAfterSignIn("join", spaceId);
      return navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
    }
    try {
      await joinSpace(spaceId);
      void qc.invalidateQueries({ queryKey: mySpacesKey(viewerId) });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "joinSpace" });
      toast.error(screenError(error, JOIN_SPACE_FAILED, false));
    }
  };
  /* CN-12: a Join pressed signed out is finished here, and `?new=1` (New post on your own profile, or Start a post before signing in)
     opens Start a post. */
  const wantsNew = params.get("new") === "1";
  useEffect(() => {
    if (!viewerId) return;
    if (wantsNew) {
      setWin({ kind: "post" });
      setParams((before) => { const next = new URLSearchParams(before); next.delete("new"); return next; }, { replace: true });
    }
    for (const space of open.data ?? []) if (takeFinish("join", space.id)) void onJoin(space.id);
    // onJoin is rebuilt each render; the space it is asked for is what this depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId, wantsNew, open.data]);
  const onFindSpaces = () => setWin({ kind: "find-spaces" });

  /* ── the view's props ── */

  const pages = feed.data?.pages ?? [];
  const posts = pages.flatMap((page) => page.posts.map((post) => ({ post, extras: page.extras })));
  const builds = posts.flatMap(({ post, extras }) => toCardData(post, { work: extras.work, signed: extras.signed, digests: extras.digests, now, hrefOf: () => "" }).engagementBuild ?? []);
  const engagement = useEngagement(builds.map((build) => build.id));
  const repost = useAttachedBuildReposts(builds);
  const items = posts.map(({ post, extras }) => {
    const card = toCardData(post, { work: extras.work, signed: extras.signed, digests: extras.digests, labelled: extras.labelled, now, hrefOf: (target) => topicHref(target.id) });
    return { card, engagement: card.engagementBuild ? { ...engagementFor(engagement, card.engagementBuild.id), repost: repost(card.engagementBuild.id) } : undefined };
  });

  const move = (next: Parameters<typeof feedSearch>[1]) => setParams(feedSearch(params, next, viewerId !== null), { replace: true });

  return (
    <>
      <SeoHead title={OPENBUILDS_SEO.title} description={OPENBUILDS_SEO.description} path="/openbuilds" />
      <PageArrival loading={arriving} placeholder={<OpenBuildsFeedLoadingView />} region="OpenBuilds" onRetry={() => void feed.refetch()}>
        {arriving ? (
          <OpenBuildsFeedLoadingView />
        ) : (
          <OpenBuildsFeedView
            signedIn={viewerId !== null}
            right={
              threads.data || openRows.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: space[6] }}>
                  {threads.data ? <YourThreads threads={yourThreadsOf(threads.data, now)} waiting={waitingRowsOf(waiting.data ?? [], now)} notificationsTo={SITE_NAV.activity} /> : null}
                  <SpacesPanel rows={openRows} onJoin={(id) => void onJoin(id)} />
                </div>
              ) : undefined
            }
            scope={address.scope}
            onScope={(scope) => move({ scope })}
            open={address.open}
            onOpen={(open) => move({ open })}
            notAnswered={address.notAnswered}
            onNotAnswered={(notAnswered) => move({ notAnswered })}
            space={address.space}
            onShow={(next) => move(next)}
            onPost={onPost}
            viewer={user ? { id: user.id, name: profile?.display_name || profile?.username || "", avatarUrl: profile?.avatar_url } : null}
            onFindSpaces={onFindSpaces}
            signInTo={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`}
            pageFailed={pageFailed}
            spaces={{
              read: mine,
              rows: (mine.data ?? []).map((space) => ({ id: space.id, slug: space.slug, name: space.name, fresh: freshCount(times.data?.[space.id], readSeen(space.slug)) })),
            }}
            posts={{
              read: feed,
              items,
              more: feed.hasNextPage ? { loading: feed.isFetchingNextPage, onMore: () => void feed.fetchNextPage() } : undefined,
            }}
          />
        )}
      </PageArrival>
      {win ? (
        <Suspense fallback={null}>
          <PostingWindows window={win} onClose={() => setWin(null)} onReopen={setWin} onSignIn={signIn} />
        </Suspense>
      ) : null}
    </>
  );
}
