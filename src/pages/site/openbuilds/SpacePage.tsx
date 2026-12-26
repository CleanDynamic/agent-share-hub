/* UX-05 Part 3: /openbuilds/spaces/:slug, the container.

   Round 1 is the space with its people and the reader's role. Round 2, which needs the space's id and order: its topics, in the
   order the space sets, with hidden ones too when the reader moderates it. Pin, Unpin, Hide and Unhide change the list on the
   page at once and ask the database after; a refusal puts the list back and says so. */

import { Suspense, lazy, useEffect, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { spaceSeo } from "./openBuildsSeo";
import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { toCardData, topicHref } from "@/components/post/postCardModel";
import { useAuth } from "@/contexts/AuthContext";
import { useAttachedBuildReposts } from "@/components/reposts/useAttachedBuildReposts";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import { reportError } from "@/lib/errors/report";
import { getSpaceCrowd, hidePost, joinSpace, listFoundSpaces, listHiddenWork, listPostCards, listSpaceRedirects, listSpaceWork, movePost, pinPost, spaceExtrasLive, unhidePost, unpinPost, type CardsPage } from "@/lib/openbuilds";
import { usePageReady } from "@/lib/routing/pageReady";

import { PlaceholderTitle } from "@/components/pagestate/PlaceholderTitle";
import { OpenBuildsFeedLoadingView } from "./OpenBuildsFeedFrame";
import { OpenBuildsState } from "./OpenBuildsFeedParts";
import { FEED_PAGE, markSeen, mySpacesKey } from "./openBuildsFeedModel";
import type { FeedItem } from "./OpenBuildsFeedView";
import type { PostingWindow } from "./PostingWindows";
import { ORDER_LINE, SPACE_COPY, foundSpacesKey, readSpaceTab, spaceCrowdKey, spaceDay, spaceMeta, spacePostsKey, spaceRedirectsKey, spaceSearch, spaceWorkKey } from "./spaceModel";
import { hiddenWorkKey, spaceWorkOf } from "./sharedWork";
import { SpaceView } from "./SpaceView";
import { PostControl } from "@/components/post/postControls";
import { screenError } from "@/lib/auth/authMessages";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { SAVE_FAILED, JOIN_SPACE_FAILED } from "@/lib/copy/copy";

const PostingWindows = lazy(() => import("./PostingWindows"));
/* CM-11: the Settings tab's form, loaded the first time the tab opens. */
const SpaceSettings = lazy(() => import("./SpaceSettings"));

type Patch = { pinned?: boolean; hidden?: { by: string; reason: string | null } | null };

export default function SpacePage() {
  const { slug = "" } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const viewerId = user?.id ?? null;
  const tab = readSpaceTab(params);
  const now = Date.now();

  const crowd = useQuery({ queryKey: spaceCrowdKey(slug, viewerId), queryFn: () => getSpaceCrowd(slug, viewerId), enabled: !authLoading });
  const space = crowd.data?.space ?? null;
  // UX-09 P6: the trail is OpenBuilds / <space name>.
  useCrumbTitle(space ? space.name : crowd.isPending ? null : "Not found");
  const moderator = crowd.data?.role === "moderator";

  const feed = useInfiniteQuery({
    queryKey: spacePostsKey(space?.id ?? "", moderator),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listPostCards({ scope: "everyone", spaceId: space!.id, includeHidden: moderator, offset: pageParam, limit: FEED_PAGE }),
    getNextPageParam: (last) => last.next ?? undefined,
    placeholderData: keepPreviousData,
    enabled: space !== null,
  });

  /* CM-10: the posts moved out of this space, the other spaces a moderator can move one to, and the pieces a moderator hid. */
  const redirects = useQuery({ queryKey: spaceRedirectsKey(space?.id ?? ""), queryFn: () => listSpaceRedirects(space!.id), enabled: space !== null });
  const others = useQuery({ queryKey: foundSpacesKey, queryFn: listFoundSpaces, enabled: moderator && crowd.data?.about != null });
  /* CN-06 H9: Work is read when its tab is open. */
  const work = useQuery({ queryKey: spaceWorkKey(space?.id ?? ""), queryFn: () => listSpaceWork(space!.id), enabled: space !== null && tab === "shared" });
  const feedIds = (work.data?.posts ?? []).map((post) => post.id);
  const hiddenWork = useQuery({ queryKey: ["posts", "listHiddenWork", ...feedIds], queryFn: () => listHiddenWork(feedIds), enabled: viewerId !== null && feedIds.length > 0 && spaceExtrasLive() === true });

  const arriving = authLoading || crowd.isPending || (space !== null && feed.isPending);
  useEffect(() => {
    if (crowd.error) reportError(crowd.error, { source: "openbuilds", context: "space-crowd" });
    if (feed.error) reportError(feed.error, { source: "openbuilds", context: "space-posts" });
  }, [crowd.error, feed.error]);
  usePageReady("openbuilds", !arriving);
  // Looking at a space is what clears its `n new`.
  useEffect(() => {
    if (space) markSeen(space.slug);
  }, [space]);

  const [win, setWin] = useState<PostingWindow | null>(null);
  const signIn = () => navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);

  const join = async () => {
    if (!viewerId) {
      if (space) finishAfterSignIn("join", space.id);
      return signIn();
    }
    if (!space) return;
    try {
      await joinSpace(space.id);
      void qc.invalidateQueries({ queryKey: spaceCrowdKey(slug, viewerId) });
      void qc.invalidateQueries({ queryKey: mySpacesKey(viewerId) });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "joinSpace" });
      toast.error(screenError(error, JOIN_SPACE_FAILED, false));
    }
  };

  useFinishAction("join", space?.id, viewerId !== null, () => void join());

  /* ── moderation: shown at once, put back if refused ── */

  const key = spacePostsKey(space?.id ?? "", moderator);
  const change = (postId: string, patch: Patch) =>
    qc.setQueryData<InfiniteData<CardsPage, number>>(key, (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          posts: page.posts.map((post) =>
            post.id !== postId
              ? post
              : {
                  ...post,
                  ...(patch.pinned !== undefined ? { pinnedBy: patch.pinned ? (viewerId ?? "") : null, pinnedAt: patch.pinned ? new Date().toISOString() : null } : null),
                  ...(patch.hidden !== undefined ? { hiddenBy: patch.hidden ? patch.hidden.by : null, hiddenReason: patch.hidden ? patch.hidden.reason : null } : null),
                },
          ),
        })),
      },
    );
  const moderate = async (postId: string, patch: Patch, undo: Patch, write: () => Promise<void>) => {
    change(postId, patch);
    try {
      await write();
      void qc.invalidateQueries({ queryKey: ["posts", "listPostCards"] });
    } catch (error) {
      change(postId, undo);
      reportError(error, { source: "openbuilds", context: "moderatePost" });
      toast.error(screenError(error, SAVE_FAILED, false));
    }
  };

  const moveOut = async (postId: string, spaceId: string, reason: string) => {
    try {
      await movePost(postId, spaceId, reason);
      void qc.invalidateQueries({ queryKey: ["posts", "listPostCards"] });
      void qc.invalidateQueries({ queryKey: spaceRedirectsKey(space?.id ?? "") });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "movePost" });
      toast.error(screenError(error, SAVE_FAILED, false));
    }
  };

  /* ── the view's props ── */

  /* The people who run the space hide posts too (CM-11, Miles' answer 4): their handle is said as a moderator's is. */
  const handles = new Map([...(crowd.data?.runners ?? []), ...(crowd.data?.moderators ?? [])].map((person) => [person.id, person.handle]));
  const pages = feed.data?.pages ?? [];
  const posts = pages.flatMap((page) => page.posts.map((post) => ({ post, extras: page.extras })));
  const view = space?.defaultView === "wall" ? ("shared" as const) : ("thread" as const);
  const contextFor = (extras: CardsPage["extras"]) => ({ work: extras.work, signed: extras.signed, digests: extras.digests, labelled: extras.labelled, now, hrefOf: (target: { id: string }) => topicHref(target.id, { view }), moderator: () => moderator, handleOf: (id: string) => handles.get(id) ?? null });
  const builds = posts.flatMap(({ post, extras }) => toCardData(post, contextFor(extras)).engagementBuild ?? []);
  const engagement = useEngagement(builds.map((build) => build.id));
  const repost = useAttachedBuildReposts(builds);
  const items: FeedItem[] = posts.map(({ post, extras }) => {
    const drawn = toCardData(post, contextFor(extras));
    /* CN-13: the page says this space; a card names only the others it is in (F6). */
    const card = { ...drawn, spaces: drawn.spaces.filter((entry) => entry.slug !== space?.slug) };
    return {
      card,
      engagement: card.engagementBuild ? { ...engagementFor(engagement, card.engagementBuild.id), repost: repost(card.engagementBuild.id) } : undefined,
      moderation: moderator
        ? {
            onPin: () => void moderate(post.id, { pinned: true }, { pinned: false }, () => pinPost(post.id)),
            onUnpin: () => void moderate(post.id, { pinned: false }, { pinned: true }, () => unpinPost(post.id)),
            onHide: (reason: string) => void moderate(post.id, { hidden: { by: viewerId ?? "", reason: reason || null } }, { hidden: null }, () => hidePost(post.id, reason || undefined)),
            onUnhide: () => void moderate(post.id, { hidden: null }, { hidden: { by: post.hiddenBy ?? "", reason: post.hiddenReason } }, () => unhidePost(post.id)),
            ...(others.data && others.data.length > 1
              ? {
                  move: {
                    spaces: others.data.filter((entry) => entry.space.id !== space?.id).map((entry) => ({ id: entry.space.id, name: entry.space.name })),
                    onMove: (spaceId: string, reason: string) => void moveOut(post.id, spaceId, reason),
                  },
                }
              : null),
          }
        : undefined,
    };
  });

  const hiddenSet = new Set((hiddenWork.data ?? []).map((entry) => hiddenWorkKey(entry.postId, entry.position)));
  const workCards = work.data ? spaceWorkOf(work.data, now, hiddenSet) : [];
  const about = crowd.data?.about ?? null;
  /* CM-10: the people who run the space, and its moderators once CM-10 is applied (they keep its information). */
  const canSettings = Boolean(crowd.data && (crowd.data.runs || (crowd.data.role === "moderator" && about !== null)));
  const created = crowd.data ? SPACE_COPY.about.created(crowd.data.creator.handle ? `@${crowd.data.creator.handle}` : "someone", spaceDay(crowd.data.space.createdAt)) : null;

  /* G4, G7: failed, or not found only when the server answered that there is no such space. */
  if (!arriving && (crowd.isError || !crowd.data)) {
    return <OpenBuildsState title="Space" read={crowd} thing="this space" region="The space" kind="space" missing={([found]) => found === null} />;
  }

  return (
    <>
      <SeoHead {...spaceSeo(space)} path={`/openbuilds/spaces/${slug}`} />
      {arriving || !crowd.data || !space ? (
        <>
          <PlaceholderTitle>Space</PlaceholderTitle>
          <OpenBuildsFeedLoadingView />
        </>
      ) : (
        <SpaceView
          name={space.name}
          description={space.description}
          meta={spaceMeta(crowd.data)}
          orderLine={ORDER_LINE}
          rules={space.rules}
          role={crowd.data.role}
          whoCanPost={space.whoCanPost}
          canSettings={canSettings}
          settingsPanel={
            canSettings && tab === "settings" ? (
              <Suspense fallback={null}>
                <SpaceSettings slug={space.slug} />
              </Suspense>
            ) : null
          }
          info={about?.info ?? null}
          about={{ examples: about?.examples ?? [], notFor: about?.notFor ?? "", created }}
          work={{ read: work, cards: workCards }}
          redirects={redirects.data ?? []}
          tab={tab === "settings" && !canSettings ? "posts" : tab}
          onTab={(next) => setParams(spaceSearch(params, next), { replace: true })}
          onJoin={() => void join()}
          onPost={() => setWin({ kind: "post", spaceSlug: space.slug })}
          posts={{ status: feed.isError ? "error" : "ready", items, onRetry: () => void feed.refetch(), read: feed, more: feed.hasNextPage ? { loading: feed.isFetchingNextPage, onMore: () => void feed.fetchNextPage() } : undefined }}
        />
      )}
      {win ? (
        <Suspense fallback={null}>
          <PostingWindows window={win} onClose={() => setWin(null)} onReopen={setWin} />
        </Suspense>
      ) : null}
    </>
  );
}

