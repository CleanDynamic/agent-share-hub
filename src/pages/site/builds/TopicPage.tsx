/* CN-08 H27, H28: /topics/<slug>, a harness, a model, a tool, a result kind or any classification value, or a pair of them, with at
   least five posted builds (README Decision 7).

   It is the Builds page, held to the topic's facts (`within`), with the topic's name for a heading, Follow in the head and its own tabs.
   With fewer builds the address leads to Builds with the same filter; a pair written the other way round to its one address; anything
   else to Builds. The tab is in the address (`?tab=steps`), beside Builds' own parameters. */

import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { lazy, Suspense } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { useAuth } from "@/contexts/AuthContext";
import { galleryHref } from "@/lib/build/galleryParams";
import { readTopicFollows, setTopicFollow, topicFollowsKey } from "@/lib/build/topicFollows";
import { listTopicPostIds, listTopicPosts, listTopicSteps, readTopicScope } from "@/lib/build/topicReads";
import { TOPIC_MIN_BUILDS, topicFilters, topicOf, topicPath, type Topic } from "@/lib/build/topics";
import { FOLLOW_FAILED, UNFOLLOW_FAILED } from "@/lib/copy/copy";
import { reportError } from "@/lib/errors/report";
import { LIST_STALE_MS, SLOW_STALE_MS } from "@/lib/query/client";

import BuildsPage from "./BuildsPage";
import { StepRows, TOPIC_COPY, TopicFollow, TopicPanel, topicTabs } from "./TopicTabs";

const TopicPosts = lazy(() => import("./TopicPosts"));

const tabOf = (value: string | null): "all" | "steps" | "posts" => (value === "steps" || value === "posts" ? value : "all");

function TopicBuilds({ topic }: { topic: Topic }) {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const facts = topic.facts.map((fact) => fact.key);
  const tab = tabOf(search.get("tab"));
  useCrumbTitle(topic.name);

  const scope = useQuery({ queryKey: ["build", "readTopicScope", facts], queryFn: () => readTopicScope(facts), staleTime: SLOW_STALE_MS });
  const enough = (scope.data?.builds ?? 0) >= TOPIC_MIN_BUILDS;
  const postIds = useQuery({ queryKey: ["posts", "listTopicPostIds", facts], queryFn: () => listTopicPostIds(facts), enabled: enough, staleTime: LIST_STALE_MS });
  const newest = scope.data?.newest ?? [];
  const steps = useInfiniteQuery({
    queryKey: ["build", "listTopicSteps", newest.map((build) => build.id)],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listTopicSteps(newest, pageParam),
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: enough && tab === "steps",
    staleTime: SLOW_STALE_MS,
  });
  const ids = postIds.data ?? [];
  const posts = useInfiniteQuery({
    queryKey: ["posts", "listTopicPosts", ids],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listTopicPosts(ids, pageParam),
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: ids.length > 0 && tab === "posts",
    staleTime: LIST_STALE_MS,
  });

  /* Follow is drawn once the table has answered; before its migration it never does. */
  const followsKey = topicFollowsKey(userId);
  const follows = useQuery({ queryKey: followsKey, queryFn: readTopicFollows, enabled: !authLoading, staleTime: SLOW_STALE_MS });
  const following = follows.data?.includes(topic.slug) ?? false;
  const onFollow = async () => {
    if (!userId) {
      finishAfterSignIn("followTopic", topic.slug);
      return navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
    }
    const was = follows.data ?? [];
    queryClient.setQueryData(followsKey, following ? was.filter((slug) => slug !== topic.slug) : [topic.slug, ...was]);
    try {
      await setTopicFollow(topic.slug, !following);
      void queryClient.invalidateQueries({ queryKey: ["feed", "getBuildFeed", "following"] });
    } catch (error) {
      queryClient.setQueryData(followsKey, was);
      reportError(error, { source: "query", context: "setTopicFollow" });
      toast.error(following ? UNFOLLOW_FAILED : FOLLOW_FAILED);
    }
  };

  // CN-12: a Follow pressed signed out is finished here.
  useFinishAction("followTopic", topic.slug, userId !== null && Boolean(follows.data), () => {
    if (!following) void onFollow();
  });

  if (scope.data && !enough) return <Navigate to={galleryHref(topicFilters(topic))} replace />;

  const tabs = topicTabs({ steps: scope.data?.steps, posts: postIds.data?.length }, tab);
  const onTab = (next: string) => {
    const params = new URLSearchParams(search);
    params.delete("view");
    if (next === "all") params.delete("tab");
    else params.set("tab", next);
    const written = params.toString();
    navigate(`${topicPath(topic.slug)}${written ? `?${written}` : ""}`, { preventScrollReset: true });
  };
  const frame = { tabs, tab, onTab };
  const stepRows = steps.data?.pages.flatMap((page) => page.rows) ?? [];
  const panel =
    tab === "steps" ? (
      <TopicPanel {...frame} read={steps} empty={stepRows.length === 0} line={TOPIC_COPY.noSteps} more={steps.hasNextPage ? { loading: steps.isFetchingNextPage, onMore: () => void steps.fetchNextPage() } : undefined}>
        <StepRows steps={stepRows} />
      </TopicPanel>
    ) : tab === "posts" ? (
      <TopicPanel {...frame} read={ids.length > 0 ? posts : postIds} empty={postIds.data?.length === 0 || posts.data?.pages[0]?.posts.length === 0} line={TOPIC_COPY.noPosts} more={posts.hasNextPage ? { loading: posts.isFetchingNextPage, onMore: () => void posts.fetchNextPage() } : undefined}>
        <Suspense fallback={null}>
          <TopicPosts pages={posts.data?.pages ?? []} />
        </Suspense>
      </TopicPanel>
    ) : null;

  return <BuildsPage topic={{ slug: topic.slug, name: topic.name, facts, pending: scope.isPending, action: follows.data ? <TopicFollow following={following} onFollow={() => void onFollow()} /> : null, tabs, tab, onTab, panel }} />;
}

export default function TopicPage() {
  const { slug = "" } = useParams();
  const { search } = useLocation();
  const topic = topicOf(slug.toLowerCase());
  if (!topic) return <Navigate to={galleryHref()} replace />;
  if (topic.slug !== slug) return <Navigate to={`${topicPath(topic.slug)}${search}`} replace />;
  return <TopicBuilds key={topic.slug} topic={topic} />;
}
