/* UX-06: /openbuilds/topics/:id, the container. (UX-05 made that the post's address; /openbuilds/posts/:id redirects to it.)

   Round 1 is `getPost` (the route table's prefetch, the same key and function). Round 2, which needs the post's ids, is
   `readPostExtras`: the work and pictures its replies name, the Wall's build facts, the reader's likes and the space. A branch
   opened from `View 3 more replies` (`?reply=<id>`) is one more `getPost`, of that reply.

   WHERE THE READER IS lives in the address: `?view=shared` (CM-07; `?view=wall` still opens it), `?step=<node id>`, `?reply=<id>`, `?compare=<post>:<position>` (CM-08). Changing them is the same
   page with new parameters: what is drawn stays until the new arrives, and nothing fades.

   Likes, pins and hides change the page at once and ask the database after; a refusal puts the page back and says so. */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { SeoHead } from "@/components/SeoHead";
import { BlockDialog, type BlockTarget } from "@/components/block/BlockDialog";
import { ReportDialog } from "@/components/moderation/ReportDialog";
import { BLOCK_COPY, blockKeys, listBlockedIds } from "@/lib/settings/blocks";
import { crumbHeading } from "@/components/shell/breadcrumbTrail";
import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { centre } from "@/components/build/partNav";
import { PageArrival } from "@/components/shell/PageArrival";
import { PieceStateProvider } from "@/components/post/pieceStateContext";
import { HelpRequestsProvider } from "@/components/build/HelpRequestLine";
import { helpRequestsOfPost } from "@/lib/openbuilds/connections";
import { KIND_NAMES, isHelpRequest, kindLine } from "@/lib/openbuilds/postKind";
import { AnswerNoteBox } from "./AnswerNote";
import { MARK_ANSWERED_COPY, MarkAnsweredWindow } from "./MarkAnsweredWindow";
import { answerChoices, helpedLinks, starterName } from "./answerModel";
import { PostControl } from "@/components/post/postControls";
import { headingOf, replyHref, toCardData, topicHref } from "@/components/post/postCardModel";
import type { StripTileData } from "@/components/vision/StepStripTiles";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { useAuth } from "@/contexts/AuthContext";
import type { RepostThing } from "@/components/reposts/repostsContext";
import { useAttachedBuildReposts } from "@/components/reposts/useAttachedBuildReposts";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import { ownPieces, requestUnder } from "@/lib/reposts/chain";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import { reportError } from "@/lib/errors/report";
import { getPost, hidePost, joinSpace, leaveSpace, likePost, pinPost, unlikePost, unpinPost, type PostThread } from "@/lib/openbuilds";
import type { StepToCopy } from "@/lib/openbuilds/addToDraft";
import { NO_PIECE_STATE, readPieceState, setPostAnswered, type PieceState, type PieceWork } from "@/lib/openbuilds/pieceState";
import { flattenThread, readPostExtras, type PostPageExtras } from "@/lib/openbuilds/postPage";
import { deleteOwnPost } from "@/lib/reposts/writes";
import { placeIn } from "@/lib/reposts/threads";
import { keepPlace } from "@/lib/keepPlace";
import { usePageReady } from "@/lib/routing/pageReady";
import { openTopicThread, type TopicShareState } from "@/lib/messaging/topics";
import { siteHiddenPostsOf } from "@/lib/moderation/siteHidden";
import { SiteHiddenNotice } from "./SiteHiddenNotice";
import { spaceMeta } from "./spaceModel";

import { addPost } from "./addPost";
import { AddToDraftButton } from "./AddToDraft";
import { LaterPostRow, canAddTo, threadHeading } from "./ThreadPosts";
import { PostPieceActions } from "./PostPieceActions";
import { OpenBuildsState } from "./OpenBuildsFeedParts";
import { PostLoadingView } from "./PostFrame";
import { PostStepMenu } from "./PostStepMenu";
import { groupSnapshotOf } from "@/lib/build/groupSnapshot";
import { REPLY_BOX_ID, ReplyBox, type SuggestTarget } from "./ReplyBox";
import { buildReplyHref } from "@/lib/openbuilds/buildReply";
import { topicSeo } from "./openBuildsSeo";
import type { ReplyDraft } from "./sendReply";
import { PostView, type PostSideShared } from "./PostView";
import { useSavedPost } from "./useSavedPost";
import { SharedWork } from "./SharedWork";
import { sharedKey, sharedWorkOf } from "./sharedWork";
import { WorkReportWindow, type WorkWindowTarget } from "./WorkReportWindow";
import { askWorkReview, hideWork, listHiddenWork, reportWork, spaceExtrasLive, unhideWork, type WorkReportReason } from "@/lib/openbuilds/spaceRoles";

/** CM-10: what the page says once a report or a review ask is sent. */
const WORK_COPY_SENT = { report: "Reported. The space's moderators will look at it.", review: "Review asked for. A site admin will look at it." } as const;
import { CompareWindow } from "./CompareWindow";
import { compareKey, compareOf, parseCompareKey } from "./compareModel";
import { attachmentKey } from "@/lib/openbuilds/pieceState";
import { refreshUnseen } from "@/lib/watch/threadOpened";
import { markPostRead, readPostFollow, setPostFollow, type FollowLevel, type PostFollow } from "@/lib/openbuilds/follows";
import { LIVE_REPLIES_COPY, useNewReplies } from "@/lib/openbuilds/liveReplies";
import { PostNotifications } from "./PostNotifications";
import {
  aiLabelLine,
  postBuildOf,
  postExtrasKey,
  postPageKey,
  postSearch,
  readPostAddress,
  repliesByStep,
  repliesByGroup,
  groupIdsOf,
  tileLabelsOf,
  replyDraftTitle,
  replyItem,
  threadItems,
  type PostTab,
  type ReplyItem,
  type ThreadContext,
} from "./postModel";
import { screenError } from "@/lib/auth/authMessages";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { SAVE_FAILED, JOIN_SPACE_FAILED } from "@/lib/copy/copy";

const EMPTY_EXTRAS: PostPageExtras = { work: { builds: new Map(), nodes: new Map() }, signed: new Map(), facts: new Map(), liked: new Set(), crowd: null };

/** What a place on the page is held by: a post of the thread, or a reply. */
const PLACES = "[data-post-thread] > [data-post], [data-testid='reply']";

/** Every post of the thread, at every depth it holds. */
const idsOf = (thread: PostThread): string[] => flattenThread(thread).map((entry) => entry.id);

/** A post in the thread with this change, at whatever depth it is. */
function patchThread(thread: PostThread, id: string, change: (post: PostThread) => PostThread): PostThread {
  if (thread.id === id) return change(thread);
  return { ...thread, replies: thread.replies.map((reply) => patchThread(reply, id, change)), ...(thread.later ? { later: thread.later.map((entry) => patchThread(entry, id, change)) } : null) };
}

/** The replies the Thread draws, at both levels. */
const drawnIds = (items: readonly ReplyItem[]): string[] => items.flatMap((item) => [item.id, ...drawnIds(item.children)]);

/** Replies a moderator hid are kept out of the Thread. */
const withoutHidden = (thread: PostThread): PostThread => {
  const seen = (entries: readonly PostThread[]) => entries.filter((entry) => entry.hiddenBy === null).map(withoutHidden);
  return { ...thread, replies: seen(thread.replies), ...(thread.later ? { later: seen(thread.later) } : null) };
};

export default function PostPage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { user, profile, loading: authLoading } = useAuth();
  const viewerId = user?.id ?? null;
  const now = Date.now();

  /* ── round 1, then round 2 ── */

  /* CM-09 Part 4: new replies never move the page: the post is not read again on focus; a reply that arrives says "New replies". */
  const post = useQuery({ queryKey: postPageKey(id), queryFn: () => getPost(id), enabled: id.length > 0, refetchOnWindowFocus: false });
  const thread = post.data ?? null;
  const extras = useQuery({ queryKey: postExtrasKey(id, viewerId), queryFn: () => readPostExtras(thread!, viewerId), enabled: thread !== null && !authLoading, placeholderData: keepPreviousData });
  const data = extras.data ?? EMPTY_EXTRAS;
  /* UX-09 Q5: the reader's own entries here that the site's moderators hid (nobody else reads them). Started with the post, signed in only. */
  const siteHidden = useQuery({ queryKey: ["moderation", "siteHiddenPostsOf", id, viewerId], queryFn: () => siteHiddenPostsOf(id), enabled: id.length > 0 && viewerId !== null && !authLoading });
  const ownHidden = siteHidden.data ?? [];
  const crowd = data.crowd;
  // CM-07: a space whose default was the Wall opens on Shared work.
  const defaultView: PostTab = crowd?.space.defaultView === "wall" ? "shared" : "thread";
  const address = readPostAddress(params, defaultView);
  const branch = useQuery({ queryKey: postPageKey(address.reply ?? ""), queryFn: () => getPost(address.reply!), enabled: address.reply !== null, placeholderData: keepPreviousData });

  const arriving = post.isPending || (thread !== null && extras.isPending);
  useEffect(() => {
    if (post.error) reportError(post.error, { source: "openbuilds", context: "post" });
    if (extras.error) reportError(extras.error, { source: "openbuilds", context: "post-extras" });
  }, [post.error, extras.error]);
  usePageReady("post", !arriving && thread !== null);

  /* UX-07 P5: `#reply-<id>` (a notification, a reply group on Home, a profile) brings that reply to the middle on arrival, once,
     with the page's own scroll helper, as `#node-<id>` does on a build page. */
  const scrolledTo = useRef<string | null>(null);
  useEffect(() => {
    const hash = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (arriving || !hash.startsWith("reply-") || scrolledTo.current === hash) return;
    const element = document.getElementById(hash);
    if (!element) return;
    scrolledTo.current = hash;
    centre(element);
    // UX-09 P1: `#reply-box` (Reply on a gap, from the build page) also puts the cursor in the box.
    if (hash === REPLY_BOX_ID) element.querySelector("textarea")?.focus({ preventScroll: true });
  });

  /* RP-06: opened at a later post or a reply, it stays there while the tiles above it arrive. */
  const holds = location.hash.startsWith("#reply-") && !arriving && thread !== null;
  useEffect(() => {
    const scroller = document.scrollingElement;
    if (!holds || !(scroller instanceof HTMLElement)) return;
    return keepPlace({ scroller, content: document.body, marks: () => document.querySelectorAll<HTMLElement>(PLACES), at: 0.5 });
  }, [holds]);

  /* ── the one reply box: at the foot, or under the reply it answers; about a step or not ── */

  const [replyAt, setReplyAt] = useState<"foot" | string>("foot");
  /* RP-06: on a thread's page the box at the foot can be for a later post, or for the next one: the thread's own writer's. */
  const [answering, setAnswering] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ start?: ReplyDraft; key: number } | null>(null);
  /** The box at the foot, brought into view with the cursor in it. */
  const goToBox = () => {
    setReplyAt("foot");
    window.requestAnimationFrame(() => {
      const box = document.getElementById(REPLY_BOX_ID);
      box?.scrollIntoView({ block: "center" });
      box?.querySelector("textarea")?.focus({ preventScroll: true });
    });
  };
  /* UX-09 P8: the topic or reply being reported, in the site's report dialog. */
  const [reporting, setReporting] = useState<{ type: "openbuild_post"; id: string; what: "topic" | "reply" } | null>(null);
  const report = (postId: string, what: "topic" | "reply") => (viewerId ? setReporting({ type: "openbuild_post", id: postId, what }) : signIn());
  /* UX-15 P5: Block in the `···`, and the replies of the people the reader blocked, collapsed. The ids are the reader's own rows; they
     are read beside the thread (they need only the reader), so the page takes no extra round. */
  const [blocking, setBlocking] = useState<BlockTarget | null>(null);
  const blockedQuery = useQuery({ queryKey: blockKeys.ids(viewerId), queryFn: () => listBlockedIds(), enabled: Boolean(viewerId), staleTime: 60_000 });
  const blockedAuthors: ReadonlySet<string> = new Set(blockedQuery.data ?? []);
  const [about, setAbout] = useState<ReplyDraft["about"]>(null);
  // CM-07: Shared work's Attach work opens the foot's reply box with its menu open.
  const [attachOpen, setAttachOpen] = useState(false);
  const phone = useIsPhone();

  const signInTo = `/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
  const signIn = () => navigate(signInTo);

  /* UX-09 Q4: "Message @maya": the reader's one direct thread with the author (found, or made once), opened with this topic waiting
     in its message box as a card, as a build is shared. Nothing is sent until the reader sends it. */
  const messageAuthor = async (entry: PostThread) => {
    if (!viewerId) return signIn();
    try {
      const threadId = await openTopicThread(entry.authorId);
      const state: TopicShareState = {
        shareTopic: { id: entry.rootId, label: headingOf(entry) || "A post", subtitle: entry.author?.handle ? `@${entry.author.handle}` : undefined },
      };
      navigate(`/messages/${threadId}`, { state });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "openTopicThread" });
      toast.error("Couldn't open the conversation. Try again.");
    }
  };
  const move = (change: Parameters<typeof postSearch>[1]) => setParams(postSearch(params, change, defaultView), { replace: true });

  /* ── changes shown at once ── */

  const patch = (postId: string, change: (entry: PostThread) => PostThread) => {
    const before = qc.getQueryData<PostThread | null>(postPageKey(id));
    if (before) qc.setQueryData(postPageKey(id), patchThread(before, postId, change));
    return () => qc.setQueryData(postPageKey(id), before);
  };
  const refused = (error: unknown, context: string, words: string) => {
    reportError(error, { source: "openbuilds", context });
    toast.error(screenError(error, words, false));
  };

  const like = async (postId: string, on: boolean) => {
    if (!viewerId) {
      finishAfterSignIn("likePost", id, postId);
      return signIn();
    }
    const key = postExtrasKey(id, viewerId);
    const was = qc.getQueryData<PostPageExtras>(key);
    const undo = patch(postId, (entry) => ({ ...entry, likeCount: Math.max(0, entry.likeCount + (on ? 1 : -1)) }));
    if (was) {
      const liked = new Set(was.liked);
      if (on) liked.add(postId);
      else liked.delete(postId);
      qc.setQueryData(key, { ...was, liked });
    }
    try {
      await (on ? likePost(postId) : unlikePost(postId));
    } catch (error) {
      undo();
      if (was) qc.setQueryData(key, was);
      refused(error, "likePost", SAVE_FAILED);
    }
  };

  const moderate = async (postId: string, change: (entry: PostThread) => PostThread, write: () => Promise<void>) => {
    const undo = patch(postId, change);
    try {
      await write();
    } catch (error) {
      undo();
      refused(error, "moderateReply", SAVE_FAILED);
    }
  };

  const join = async (on: boolean) => {
    if (!viewerId) {
      if (crowd) finishAfterSignIn("join", crowd.space.id);
      return signIn();
    }
    if (!crowd) return;
    try {
      await (on ? joinSpace(crowd.space.id) : leaveSpace(crowd.space.id));
      void qc.invalidateQueries({ queryKey: postExtrasKey(id, viewerId) });
    } catch (error) {
      refused(error, "joinSpace", JOIN_SPACE_FAILED);
    }
  };

  /* CN-12: a Like or a Join pressed signed out is finished here, once this reader's own likes and spaces are in. */
  const own = thread !== null && viewerId !== null && extras.isSuccess && !extras.isPlaceholderData;
  useFinishAction("likePost", id, own, (postId) => {
    if (typeof postId === "string" && !data.liked.has(postId)) void like(postId, true);
  });
  useFinishAction("join", crowd?.space.id, own, () => void join(true));

  const shown = thread ? withoutHidden(thread) : null;
  /* CM-09 Part 3: the reader's level on this post, once following is live; opening it moves where Continue reading starts. */
  const rootId = thread?.rootId ?? "";
  const followKey = ["posts", "readPostFollow", rootId, viewerId] as const;
  const followRead = useQuery({ queryKey: followKey, queryFn: () => readPostFollow(rootId), enabled: rootId.length > 0 && viewerId !== null && !authLoading, staleTime: 60_000 });
  const followLive = followRead.data?.live === true;
  useEffect(() => {
    // CN-09 H15: and everything that says "new" about this post is read again, so it is new nowhere.
    if (followLive && rootId) void markPostRead(rootId).then(() => refreshUnseen(qc), (error) => reportError(error, { source: "openbuilds", context: "markPostRead" }));
  }, [followLive, rootId, qc]);
  const fresh = useNewReplies(rootId, viewerId);
  const threads = useMemo(() => new Map([...(data.threads ?? []), ...(thread?.later ? [[thread.id, thread.later] as const] : [])]), [data.threads, thread]);
  const card = shown ? toCardData(shown, { work: data.work, signed: data.signed, digests: new Map(), reposts: data.reposts, threads, now, hrefOf: () => location.pathname, strip: false }) : null;
  const engagement = useEngagement(card?.engagementBuild ? [card.engagementBuild.id] : []);
  /* RP-04: a repost has a row of its own, as in Home. Words about a request for help are answered at the request. */
  const reposted = card?.repost ?? null;
  const request = requestUnder(reposted?.under);
  const ownThings = useMemo<RepostThing[]>(() => (reposted ? [{ target: { kind: "post", postId: id } }] : []), [reposted, id]);
  const repostOf = useRepostActions(ownThings);
  const saving = useSavedPost(reposted ? id : null, viewerId, signIn);
  const repost = useAttachedBuildReposts(card?.engagementBuild ? [card.engagementBuild] : []);
  /* CS-10: Answered, and the suggestions the builder took. Two columns the migration adds: until it is applied this reads `ready: false`
     and neither is offered. Read beside the thread; it needs only the posts' ids. */
  const pieceKey = ["posts", "pieceState", id, viewerId] as const;
  const pieceRead = useQuery({ queryKey: pieceKey, queryFn: () => readPieceState(idsOf(thread!)), enabled: thread !== null && !authLoading, staleTime: 30_000 });
  const pieceData: PieceState = pieceRead.data ?? NO_PIECE_STATE;
  // CM-08: "Compare with the original" opens the Compare window, by the address, so Back closes it.
  /* CM-10 Part 5: Report this work, a moderator's Hide this work, and the hidden pieces this reader may see. Once the migration is live. */
  const workLive = spaceExtrasLive() === true;
  const [workWindow, setWorkWindow] = useState<WorkWindowTarget | null>(null);
  const hiddenKey = ["posts", "listHiddenWork", id, viewerId] as const;
  const hiddenRead = useQuery({ queryKey: hiddenKey, queryFn: () => listHiddenWork(idsOf(thread!)), enabled: thread !== null && viewerId !== null && workLive, staleTime: 30_000 });
  const hiddenWork = new Map((hiddenRead.data ?? []).map((entry) => [attachmentKey(entry.postId, entry.position), { reason: entry.reason, reviewAsked: entry.reviewAsked }]));
  const moderates = crowd?.role === "moderator";
  const authorOf = (postId: string): string | null => (thread ? (flattenThread(thread).find((entry) => entry.id === postId)?.authorId ?? null) : null);
  const afterWork = () => {
    void qc.invalidateQueries({ queryKey: hiddenKey });
    void qc.invalidateQueries({ queryKey: ["posts", "getPost"] });
  };
  const work: PieceWork | undefined = workLive
    ? {
        hidden: hiddenWork,
        isAuthor: (postId) => viewerId !== null && authorOf(postId) === viewerId,
        report: viewerId ? (postId, position, name) => setWorkWindow({ mode: "report", postId, position, name }) : undefined,
        hide: moderates ? (postId, position, name) => setWorkWindow({ mode: "hide", postId, position, name }) : undefined,
        unhide: moderates ? (postId, position) => void unhideWork(postId, position).then(afterWork, (error) => toast.error(screenError(error, SAVE_FAILED, { source: "openbuilds", context: "unhideWork" }))) : undefined,
        askReview: (postId, position) => void askWorkReview(postId, position).then(() => (toast(WORK_COPY_SENT.review), afterWork()), (error) => toast.error(screenError(error, SAVE_FAILED, { source: "openbuilds", context: "askWorkReview" }))),
      }
    : undefined;
  const sendWork = async (what: { reason?: WorkReportReason; note?: string; hide?: string }) => {
    const target = workWindow;
    if (!target || !thread) return;
    const attachment = flattenThread(thread).find((entry) => entry.id === target.postId)?.attachments.find((entry) => entry.position === target.position);
    try {
      if (target.mode === "hide" && what.hide) {
        await hideWork(target.postId, target.position, what.hide);
        afterWork();
      } else if (what.reason && attachment) {
        await reportWork({ postId: target.postId, position: target.position, kind: attachment.kind, snapshotKey: sharedKey(attachment) }, what.reason, what.note ?? "");
        toast(WORK_COPY_SENT.report);
      }
      setWorkWindow(null);
    } catch (error) {
      reportError(error, { source: "openbuilds", context: target.mode === "hide" ? "hideWork" : "reportWork" });
      toast.error(screenError(error, SAVE_FAILED, false));
    }
  };
  const pieces: PieceState = { ...pieceData, work, compare: (postId, position) => setParams(postSearch(params, { compare: compareKey(postId, position) }, defaultView)) };
  /* CM-05: Answered is the starter's, and only on Ask for help, Request a build and Ask for feedback; never on Discuss. */
  const offersAnswer = Boolean(shown && pieces.ready && shown.parentId === null && shown.authorId === viewerId && isHelpRequest(shown));
  const [marking, setMarking] = useState(false);
  /* UX-09 P6: the trail is OpenBuilds / <first space> / <heading>, or OpenBuilds / <heading> in no space. */
  const firstSpace = shown?.spaces[0];
  useCrumbTitle(
    shown ? (reposted ? threadHeading(shown) : crumbHeading(headingOf(shown)) || "Post") : post.isPending ? null : "Not found",
    firstSpace ? { label: firstSpace.name, href: `/openbuilds/spaces/${firstSpace.slug}` } : null,
  );

  /* ── states ── */

  if (post.isError) {
    return <OpenBuildsState title="Post" read={post} thing="this post" region="The post" kind="post" />;
  }
  if (!post.isPending && (thread === null || (thread.hiddenBy !== null && crowd?.role !== "moderator" && !extras.isPending))) {
    // UX-09 Q5: the topic's own author, when the site hid it, is told so rather than told it isn't there.
    if (thread === null && viewerId !== null && siteHidden.isPending) return <PostLoadingView />;
    if (thread === null && ownHidden.length > 0) {
      return (
        <div style={{ padding: "24px 20px" }}>
          <SiteHiddenNotice entries={ownHidden} />
          <PostControl to="/openbuilds">Back to OpenBuilds</PostControl>
        </div>
      );
    }
    /* G7: not there, or hidden from this reader: to everyone but its author (above) it is not at this address. */
    return <OpenBuildsState title="Post" read={post} thing="this post" region="The post" kind="post" missing={() => true} />;
  }

  /* RP-06: a later post has no page of its own: its address is the thread's, at it. */
  if (thread?.threadPosition) return <Navigate to={replyHref(thread.rootId, thread.id)} replace />;

  /* ── the view's props ── */

  const postBuild = shown ? postBuildOf(shown, data.work) : { buildId: null, steps: [] };
  /* CN-04: the build whose steps a reply can name: the one the post is about, else the first its pieces come from. */
  const replyBuildSlug = [postBuild.buildId, ...(shown?.attachments ?? []).map((attachment) => attachment.buildId)].flatMap((buildId) => (buildId ? [data.work.builds.get(buildId)?.slug ?? null] : [])).find(Boolean) ?? null;
  const buildNodes = postBuild.buildId ? (data.work.nodes.get(postBuild.buildId) ?? []) : [];
  /* SW-03a P5: a tile inside a step is labelled by its place in the group ("Step 2.4 · Dataset"). */
  const stepLabels = new Map([...postBuild.steps.map((step): [string, string] => [step.id, step.label]), ...tileLabelsOf(buildNodes)]);
  const handles = new Map([...(crowd?.runners ?? []), ...(crowd?.moderators ?? [])].map((person) => [person.id, person.handle]));
  const moderator = crowd?.role === "moderator";
  const context: ThreadContext = {
    work: data.work,
    signed: data.signed,
    liked: data.liked,
    now,
    stepLabels,
    handleOf: (userId) => handles.get(userId) ?? (thread && userId === thread.authorId ? thread.author?.handle ?? null : null),
    canPin: viewerId !== null && (moderator || thread?.authorId === viewerId),
    canHide: viewerId !== null && moderator,
    viewerId,
    labelled: data.labelled,
  };
  /* SW-03a P5: a step's count is the sum over its group, from the counts already made; a tile's is its own. */
  const byStep = repliesByGroup(shown ? repliesByStep(shown) : new Map<string, number>(), buildNodes);
  let items = shown ? threadItems(shown, context, address.step, address.step ? groupIdsOf(buildNodes, address.step) : []) : [];
  let filter: { label: string; onShowAll: () => void } | null = address.step ? { label: `Replies on ${stepLabels.get(address.step) ?? "this step"}`, onShowAll: () => move({ step: null }) } : null;
  if (address.reply && branch.data) {
    const root = withoutHidden(branch.data);
    items = [replyItem(root, 0, context)];
    filter = { label: `Replies to ${root.author?.handle ? `@${root.author.handle}` : "this reply"}`, onShowAll: () => move({ reply: null }) };
  }

  /* CM-05: Mark answered asks "What helped?" (once the note's columns are there); the note shows above the replies at once. */
  const markAnswered = async (what: { note: string | null; replyIds: string[] }) => {
    if (!shown || shown.authorId !== viewerId) return;
    setMarking(false);
    const was = qc.getQueryData<PieceState>(pieceKey);
    const notes = new Map(pieces.notes ?? []);
    notes.set(shown.id, { note: what.note, replyIds: what.replyIds, at: new Date().toISOString() });
    qc.setQueryData(pieceKey, { ...pieceData, answered: new Set([...pieces.answered, shown.id]), notes });
    try {
      if (!(await setPostAnswered(shown.id, true, what))) qc.setQueryData(pieceKey, was);
    } catch (error) {
      qc.setQueryData(pieceKey, was);
      refused(error, "setPostAnswered", SAVE_FAILED);
    }
  };
  const undoAnswered = async () => {
    if (!shown || shown.authorId !== viewerId) return;
    const was = qc.getQueryData<PieceState>(pieceKey);
    const answered = new Set(pieces.answered);
    answered.delete(shown.id);
    const notes = new Map(pieces.notes ?? []);
    notes.delete(shown.id);
    qc.setQueryData(pieceKey, { ...pieceData, answered, notes });
    try {
      if (!(await setPostAnswered(shown.id, false, {}))) qc.setQueryData(pieceKey, was);
    } catch (error) {
      qc.setQueryData(pieceKey, was);
      refused(error, "setPostAnswered", SAVE_FAILED);
    }
  };

  /* CS-10: Answered is set and undone by the person who started the post, on the post itself, and shows at once. */
  const toggleAnswered = async () => {
    if (!shown || shown.authorId !== viewerId) return;
    const on = !pieces.answered.has(shown.id);
    const was = qc.getQueryData<PieceState>(pieceKey);
    const answered = new Set(pieces.answered);
    if (on) answered.add(shown.id);
    else answered.delete(shown.id);
    qc.setQueryData(pieceKey, { ...pieceData, answered });
    try {
      if (!(await setPostAnswered(shown.id, on))) qc.setQueryData(pieceKey, was);
    } catch (error) {
      qc.setQueryData(pieceKey, was);
      refused(error, "setPostAnswered", SAVE_FAILED);
    }
  };

  /* CS-10: the step the reply is about, when a reader may suggest an edit to it: published, with words, and the database can keep one. */
  const suggestTarget: SuggestTarget | null = (() => {
    if (!pieces.ready || !viewerId || !about?.buildId) return null;
    const facts = data.work.builds.get(about.buildId);
    const node = data.work.nodes.get(about.buildId)?.find((candidate) => candidate.id === about.nodeId);
    if (!facts || facts.status === "draft" || !node?.text) return null;
    return {
      buildId: about.buildId,
      nodeId: node.id,
      badge: /^Step (\d+)/.exec(about.label)?.[1] ?? "·",
      place: about.label,
      buildSlug: facts.slug,
      /* SW-11a: the step as a group, so a reply's suggestion can add a tile and take one out as a comment's can. */
      snapshot: (() => {
        const head = { type: node.type, title: node.title, payload: { text: node.text, ...(node.model ? { model: node.model } : null), ...(node.tool ? { tool: node.tool } : null) }, source: { build_id: facts.id, build_title: facts.title, build_slug: facts.slug } };
        const number = /^Step (\d+)$/.exec(about.label)?.[1];
        const inside = (data.work.nodes.get(about.buildId) ?? []).filter((candidate) => candidate.parent_id === node.id).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
        if (!number || inside.length === 0) return head;
        return groupSnapshotOf(head, number, inside.map((tile, i) => ({ id: tile.id, type: tile.type, title: tile.title, note: null, payload: { ...(tile.text ? { text: tile.text } : null) }, number: `${number}.${i + 1}` })));
      })(),
    };
  })();

  // CM-07: every piece shared in the post and its replies, once each, by when it was first shared; the side panel lists the same.
  // RP-04: what a repost is about is under its words already; only what its writer attached is shared here.
  const shared = shown ? sharedWorkOf(reposted ? { ...shown, attachments: ownPieces(shown.attachments, reposted.under) } : shown, data, now, new Set(hiddenWork.keys())) : [];
  const sideShared: PostSideShared[] = shared.map((entry) => ({ key: entry.key, tag: entry.tag, line: entry.sideLine, replyTo: entry.replyIds[0] ? replyHref(shown!.rootId, entry.replyIds[0]) : null }));

  // A step of the post's build, to copy: read again from a published build, or taken from the copy a draft's build carries.
  const copiedBuild = shown?.attachments.find((attachment) => attachment.kind === "build" && attachment.snapshot)?.snapshot ?? null;
  const stepToCopy = (nodeId: string): StepToCopy | null => {
    if (postBuild.buildId) return { kind: "published", buildId: postBuild.buildId, nodeId };
    const children = Array.isArray(copiedBuild?.children) ? (copiedBuild.children as { id: string }[]) : [];
    const child = children.find((entry) => entry.id === nodeId);
    return child ? { kind: "copy", snapshot: { ...child, source: { ...((copiedBuild?.source as Record<string, unknown> | undefined) ?? {}), nodeId } } } : null;
  };

  const postPieces = {
    buildId: postBuild.buildId,
    slug: postBuild.buildId ? (data.work.builds.get(postBuild.buildId)?.slug ?? null) : null,
    nodes: postBuild.buildId ? (data.work.nodes.get(postBuild.buildId) ?? []) : [],
    toCopy: stepToCopy,
  };
  const renderTile = (tile: StripTileData, inner: ReactNode) => (
    <PostPieceActions build={postPieces}>
      <PostStepMenu
        tile={tile}
        inner={inner}
        replies={byStep.get(tile.id) ?? 0}
        onReplyOn={() => {
          setAbout({ buildId: postBuild.buildId, nodeId: tile.id, label: stepLabels.get(tile.id) ?? `${tile.number} · ${tile.kind}` });
          setReplyAt("foot");
          move({ tab: "thread" });
        }}
        onShowReplies={() => move({ step: tile.id, reply: null })}
      />
    </PostPieceActions>
  );

  /* CM-08: Compare, on a reply's suggested edit, from the reply ("Compare with the original") and from Shared work ("Compare"). The
     original is the suggestion's own target, read from the thread the page already holds. */
  const comparing = (() => {
    const key = parseCompareKey(address.compare);
    return key && shown ? compareOf(shown, data.work, key.postId, key.position) : null;
  })();

  /* CM-09 Part 3: change the level or Suggestions for my work at once; a refusal puts it back and says so. */
  const changeFollow = async (change: { level?: FollowLevel; suggestions?: boolean }) => {
    const was = followRead.data?.follow ?? null;
    const next: PostFollow = { postId: rootId, level: was?.level ?? "direct", suggestions: was?.suggestions ?? true, reason: was?.reason ?? "followed", lastReadAt: was?.lastReadAt ?? null, createdAt: was?.createdAt ?? new Date().toISOString(), ...change };
    qc.setQueryData(followKey, { live: true, follow: next });
    try {
      await setPostFollow(rootId, change, was);
    } catch (error) {
      qc.setQueryData(followKey, { live: true, follow: was });
      refused(error, "setPostFollow", SAVE_FAILED);
    }
  };
  const notifications =
    followLive && viewerId ? (
      <PostNotifications
        level={followRead.data?.follow?.level ?? "direct"}
        suggestions={followRead.data?.follow?.suggestions ?? true}
        onLevel={(level) => void changeFollow({ level })}
        onSuggestions={(suggestions) => void changeFollow({ suggestions })}
      />
    ) : undefined;
  /* CM-09 Part 4: replies that arrived while the post is open, shown when the reader asks. */
  const newReplies =
    fresh.count > 0 ? (
      <PostControl
        data-testid="new-replies"
        onClick={() => {
          fresh.seen();
          void qc.invalidateQueries({ queryKey: postPageKey(id) });
          void qc.invalidateQueries({ queryKey: postExtrasKey(id, viewerId) });
        }}
      >
        {LIVE_REPLIES_COPY.notice}
      </PostControl>
    ) : null;

  // The box stands where it was asked for; under a reply that is no longer drawn, it goes back to the foot.
  const at = replyAt !== "foot" && drawnIds(items).includes(replyAt) ? replyAt : "foot";
  /* RP-04: words about a request for help are answered at the request. RP-06: a later post has its own replies. */
  const toRequest = at === "foot" && !answering && !adding ? request : null;
  const next = canAddTo(shown, viewerId) ? adding : null;
  /** Reply on a post of the thread: the box at the foot is for it. */
  const replyTo = (later: string | null) => {
    setAdding(null);
    setAnswering(later);
    goToBox();
  };
  /* RP-06: the later post the box answers, while it is there. */
  const answered = shown?.later?.find((entry) => entry.id === answering && !entry.deletedAt) ?? null;
  const answeredPlace = answered ? placeIn(shown?.later, answered.id) : null;
  const add = async (draft: ReplyDraft, clientId: string): Promise<string | null> => {
    const done = await addPost({ qc, first: id, clientId, draft, sender: { id: viewerId ?? "", handle: profile?.username ?? null, name: profile?.display_name ?? null, avatarUrl: profile?.avatar_url ?? null } });
    if ("refused" in done) return done.refused;
    toast(REPOST_COPY.thread.added, { action: { label: REPOST_COPY.doneUndo, onClick: () => void takeBack(done.id, draft) } });
    return null;
  };
  /** Undo deletes the post, and its words are in the box again. */
  const takeBack = async (added: string, draft: ReplyDraft) => {
    try {
      await deleteOwnPost(added);
    } catch (error) {
      return refused(error, "deleteOwnPost", REPOST_COPY.undoFailed);
    }
    void qc.invalidateQueries({ queryKey: postPageKey(id) });
    setAdding((was) => ({ start: draft, key: (was?.key ?? 0) + 1 }));
    goToBox();
  };
  const replyBox = shown && !shown.deletedAt
    ? {
        at,
        node: (
          <>
          {at === "foot" && newReplies ? <div style={{ marginBottom: 12 }}>{newReplies}</div> : null}
          <ReplyBox
            key={at !== "foot" ? at : next ? `next-${next.key}` : (answered?.id ?? at)}
            pageId={toRequest ? toRequest.id : id}
            rootId={toRequest ? toRequest.id : shown.rootId}
            parentId={at !== "foot" ? at : (answered?.id ?? toRequest?.id ?? shown.id)}
            label={at !== "foot" ? undefined : answeredPlace ? REPOST_COPY.thread.replyTo(answeredPlace.n) : toRequest ? REPOST_COPY.replyTo(toRequest.name, toRequest.kind === "ask_for_help") : undefined}
            next={at === "foot" && next ? { onPost: add, start: next.start } : undefined}
            about={at === "foot" ? about : null}
            onRemoveAbout={() => setAbout(null)}
            signInTo={signInTo}
            draftTitle={replyDraftTitle(shown)}
            suggest={at === "foot" ? suggestTarget : null}
            buildReplyTo={buildReplyHref(request?.id ?? shown.id)}
            attachOpen={at === "foot" && attachOpen}
            buildSlug={replyBuildSlug}
            bar={phone}
            onSent={() => {
              if (toRequest) toast(REPOST_COPY.replied, { action: { label: REPOST_COPY.openPost, onClick: () => navigate(topicHref(toRequest.id)) } });
              setAnswering(null);
              setReplyAt("foot");
              setAbout(null);
            }}
          />
          </>
        ),
      }
    : undefined;
  const space = crowd
    ? {
        name: crowd.space.name,
        to: `/openbuilds/spaces/${crowd.space.slug}`,
        // CM-10: who runs it, not who made it.
        madeBy: spaceMeta(crowd) || null,
        description: crowd.space.description,
        info: crowd.about?.info ?? [],
        joined: crowd.role !== "none" ? true : crowd.space.whoCanPost === "invite" ? null : false,
        onJoin: () => void join(true),
        onLeave: () => void join(false),
      }
    : null;

  return (
    <>
      <SeoHead {...topicSeo(shown)} path={`/openbuilds/topics/${id}`} />
      <PageArrival loading={arriving} placeholder={<PostLoadingView />}>
        {arriving || !shown || !card ? (
          <PostLoadingView />
        ) : (
          <PieceStateProvider value={pieces}>
          <HelpRequestsProvider requests={helpRequestsOfPost(shown, pieces.ready ? pieces.answered.has(shown.id) : Boolean(shown.answeredAt))}>
            {/* UX-09 Q5: the reader's own replies here that the site's moderators hid. */}
            <SiteHiddenNotice entries={ownHidden} />
            <PostView
              answered={
                /* CM-05: only the starter, only on the three kinds that ask for something; with the note's columns, Mark answered opens
                   What helped? and the note's own Undo answered takes it back. */
                offersAnswer
                  ? pieces.noteReady
                    ? pieces.answered.has(shown.id) ? undefined : { on: false, onToggle: () => setMarking(true), label: MARK_ANSWERED_COPY.submit }
                    : { on: pieces.answered.has(shown.id), onToggle: () => void toggleAnswered() }
                  : undefined
              }
              answerNote={
                pieces.noteReady && pieces.answered.has(shown.id) ? (
                  <AnswerNoteBox
                    links
                    starter={starterName(shown)}
                    note={pieces.notes?.get(shown.id)?.note ?? null}
                    helped={helpedLinks(shown, pieces.notes?.get(shown.id)?.replyIds ?? [], now)}
                    onUndo={shown.authorId === viewerId ? () => void undoAnswered() : undefined}
                  />
                ) : undefined
              }
              crumbs={[{ label: "OpenBuilds", to: "/openbuilds" }, ...(crowd ? [{ label: crowd.space.name, to: `/openbuilds/spaces/${crowd.space.slug}` }] : [])]}
              card={card}
              answerTo={viewerId ? buildReplyHref(shown.id) : signInTo}
              aiLabel={data.labelled?.has(shown.id) ? aiLabelLine(shown.author?.handle ?? null) : undefined}
              engagement={card.engagementBuild ? { ...engagementFor(engagement, card.engagementBuild.id), repost: repost(card.engagementBuild.id) } : undefined}
              row={
                reposted
                  ? {
                      replies: request?.replyCount ?? shown.replyCount,
                      onReply: () => replyTo(null),
                      likes: shown.likeCount,
                      liked: data.liked.has(shown.id),
                      onLike: () => void like(shown.id, !data.liked.has(shown.id)),
                      /* RP-09: its writer and moderators still see one that is hidden; it can't be reposted. */
                      repost: shown.hiddenBy ? undefined : repostOf({ kind: "post", postId: id }),
                      save: saving,
                    }
                  : undefined
              }
              heading={reposted ? threadHeading(shown) : undefined}
              laterRow={(entry) => {
                const post = shown.later?.find((one) => one.id === entry.id);
                return post ? <LaterPostRow post={post} size={phone ? "phone" : "desktop"} liked={data.liked.has(post.id)} viewerId={viewerId} onReply={() => replyTo(post.id)} onLike={() => void like(post.id, !data.liked.has(post.id))} onSignIn={signIn} /> : null;
              }}
              add={
                canAddTo(shown, viewerId)
                  ? {
                      on: next !== null,
                      onPress: () => {
                        if (next) return setAdding(null);
                        setAnswering(null);
                        setAdding({ key: 0 });
                        goToBox();
                      },
                    }
                  : undefined
              }
              renderTile={renderTile}
              onReport={shown.authorId === viewerId ? undefined : () => report(shown.id, shown.parentId ? "reply" : "topic")}
              onMessage={shown.parentId !== null || shown.authorId === viewerId || !shown.author?.handle ? undefined : { label: `Message @${shown.author.handle}`, onSelect: () => void messageAuthor(shown) }}
              onBlock={!viewerId || shown.authorId === viewerId || !shown.author?.handle ? undefined : { label: BLOCK_COPY.action(shown.author.handle), onSelect: () => setBlocking({ id: shown.authorId, handle: shown.author!.handle! }) }}
              tab={address.tab}
              onTab={(tab) => {
                setAttachOpen(false);
                move({ tab });
              }}
              replies={shown.replyCount}
              shared={shared.length}
              thread={{ items, filter }}
              replyBox={replyBox}
              sharedWork={
                <SharedWork
                  cards={shared}
                  rootId={shown.rootId}
                  onCompare={pieces.compare}
                  renderAddToDraft={(step) => <AddToDraftButton step={step} />}
                  onAttach={() => {
                    if (!viewerId) return signIn();
                    // The reply box at the foot of the replies, with Attach work's menu open, brought into view.
                    setReplyAt("foot");
                    setAttachOpen(true);
                    setParams(postSearch(params, { tab: "thread" }, defaultView), { replace: true });
                    window.requestAnimationFrame(() => document.getElementById(REPLY_BOX_ID)?.scrollIntoView({ block: "center" }));
                  }}
                />
              }
              actions={{
                onReply: (replyId) => {
                  setReplyAt(replyId);
                  setAdding(null);
                  setAnswering(null);
                  setAbout(null);
                },
                onLike: (replyId, on) => void like(replyId, on),
                onPin: (replyId) => void moderate(replyId, (entry) => ({ ...entry, pinnedBy: viewerId, pinnedAt: new Date().toISOString() }), () => pinPost(replyId)),
                onUnpin: (replyId) => void moderate(replyId, (entry) => ({ ...entry, pinnedBy: null, pinnedAt: null }), () => unpinPost(replyId)),
                onHide: (replyId, reason) => void moderate(replyId, (entry) => ({ ...entry, hiddenBy: viewerId, hiddenReason: reason || null }), () => hidePost(replyId, reason || undefined)),
                renderAddToDraft: (step) => <AddToDraftButton step={step} label={step.ownStep ? "Save to a draft" : undefined} />,
                onReport: (replyId) => report(replyId, "reply"),
                onBlock: viewerId
                  ? (replyId) => {
                      const found = findReply(items, replyId);
                      if (found?.author.handle) setBlocking({ id: found.author.id, handle: found.author.handle });
                    }
                  : undefined,
                blockedAuthors,
                branchHref: (replyId) => `?${postSearch(params, { reply: replyId, step: null }, defaultView).toString()}`,
              }}
              side={{ space, shared: sideShared, notifications }}
            />
          {comparing ? (
            <CompareWindow
              view={comparing}
              isBuilder={Boolean(viewerId && comparing.builderId === viewerId)}
              used={pieces.used.has(attachmentKey(comparing.postId, comparing.position))}
              onClose={() => move({ compare: null })}
            />
          ) : null}
          {workWindow ? <WorkReportWindow target={workWindow} onClose={() => setWorkWindow(null)} onReport={(reason, note) => void sendWork({ reason, note })} onHide={(reason) => void sendWork({ hide: reason })} /> : null}
          {marking && offersAnswer ? (
            <MarkAnsweredWindow
              kind={kindLine(shown) ?? KIND_NAMES.ask_for_help}
              space={shown.spaces[0]?.name ?? null}
              title={headingOf(shown)}
              starter={starterName(shown)}
              replies={answerChoices(shown, now)}
              initial={pieces.notes?.get(shown.id)}
              onClose={() => setMarking(false)}
              onMark={(what) => void markAnswered(what)}
            />
          ) : null}
          </HelpRequestsProvider>
          </PieceStateProvider>
        )}
      </PageArrival>
      <ReportDialog target={reporting} onClose={() => setReporting(null)} />
      <BlockDialog target={blocking} viewerId={viewerId} onClose={() => setBlocking(null)} />
    </>
  );
}

/** A reply anywhere in the drawn thread, by id. */
function findReply(items: readonly ReplyItem[], id: string): ReplyItem | null {
  for (const item of items) {
    if (item.id === id) return item;
    const inside = findReply(item.children, id);
    if (inside) return inside;
  }
  return null;
}
