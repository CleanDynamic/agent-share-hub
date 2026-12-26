/* UX-10: /profile/:handle (and /profile) in the site frame: the container.

   Loads through `src/lib/` functions only, maps the results to `ProfileView`'s props and renders it. No Supabase call here.

   THE FIRST SCREEN, ONE ROUND. With a handle in the address the profile, the side column's counts (get_profile_side) and the
   feed's first page (get_profile_feed) start together; the route's prefetch starts the same three on the same keys. The feed's
   cards are read inside getProfileFeed, one read per kind. At /profile (your own, no handle yet) the side and the feed wait for
   the profile's handle. The page is ready when the head and the feed's first page are in.

   WHAT A VISITOR SEES is decided in the database: drafts, hidden replies, notes the owner keeps to themselves
   and everything behind a private profile never arrive. Saves are never read.

   REPORT is not offered on a profile: content_reports takes a build, a comment or a topic, not a person (UX-10 report).

   WRITES: follow, a message, the track (as before), a picture or header (useProfilePictures), Customise profile's one Save, Pin
   and Unpin, and a build's own display. None notifies anyone. Nothing here awards anything. */

import { readOf } from "@/components/pagestate/pageStateModel";
import { useSessionPhase } from "@/components/pagestate/useSessionPhase";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { SeoHead } from "@/components/SeoHead";
import { Button } from "@/components/brand/Button";
import { CoverFallback } from "@/components/brand/CoverFallback";
import { feedMedia, useSignedMedia, type CardMedia } from "@/components/gallery/cardMedia";
import { MessageComposeModal } from "@/components/messages/MessageComposeModal";
import { PageArrival } from "@/components/shell/PageArrival";
import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import { listBuildMaps, type BuildMap } from "@/lib/build/buildsMaps";
import { copyToClipboard } from "@/lib/deepLink";
import { getCollections, type CollectionPreview } from "@/lib/library";
import { createDirectThread, sendTextMessage } from "@/lib/messaging";
import { listPins, pinToProfile, saveProfile, setBuildDisplay, unpinFromProfile, type ProfileDraft } from "@/lib/profile/customise";
import { followMaker, unfollowMaker } from "@/lib/profile/follow";
import { readNewBuildNotice, setNewBuildNotice } from "@/lib/profile/newBuildNotices";
import { getProfileFeed, PROFILE_FEED_PAGE, type ProfileFeedPage, type ProfileFilter } from "@/lib/profile/getProfileFeed";
import { getProfileSide } from "@/lib/profile/profileSide";
import { listUsedSuggestions, readMostReusedStep } from "@/lib/profile/whereItWent";
import { getProfileSummary } from "@/lib/profile/getProfileSummary";
import { DEFAULT_SETTINGS, PINS_MAX, type Pin } from "@/lib/profile/settings";
import { hasReposts } from "@/lib/reposts/profile";
import { usePieceReads } from "@/components/reposts/usePieceReads";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import type { RepostThing } from "@/components/reposts/repostsContext";
import { usePageReady } from "@/lib/routing/pageReady";

import { BlockDialog, type BlockTarget } from "@/components/block/BlockDialog";
import { BLOCK_COPY, blockKeys, blockStateOf, unblockUser } from "@/lib/settings/blocks";

import { CustomiseProfile } from "./CustomiseProfile";
import type { FeedEntry } from "./ProfileFeed";
import { ProfileView, ProfileViewSkeleton, ProfileViewState } from "./ProfileView";
import { entryOf } from "./profileEntries";
import { emptyFeed, feedOptions, joinedLabel, metaParts, oneLineOf, othersLines, privateLine, recordParts, shownFilter, usedOn, STANDING_LABEL, WHERE_COPY, type ShownFilter } from "./profileFeedModel";
import { useProfilePictures } from "./useProfilePictures";
import { screenError } from "@/lib/auth/authMessages";
import { FOLLOW_PERSON_FAILED, UNFOLLOW_PERSON_FAILED, COPY_LINK_FAILED, DONE, SAVE_FAILED } from "@/lib/copy/copy";

/** A profile does not change while somebody is looking at it. */
const STALE_MS = 60_000;
/** Collections drawn in the side column. */
const COLLECTIONS_SHOWN = 4;
/** The respec cooldown the database enforces. */

export const profileKeys = {
  summary: (lookup: string | null, viewerId: string | null) => ["profile", "getProfileSummary", lookup, viewerId] as const,
  side: (handle: string | null, viewerId: string | null) => ["profile", "getProfileSide", handle, viewerId] as const,
  feed: (handle: string | null, filter: ProfileFilter, viewerId: string | null) => ["profile", "getProfileFeed", handle, filter, viewerId] as const,
};

/** The feed's first page, as the page and the route's prefetch read it. */
export const feedQuery = (handle: string, filter: ProfileFilter) => ({
  queryFn: ({ pageParam }: { pageParam: string | null }) => getProfileFeed(handle, { filter, cursor: pageParam }),
  initialPageParam: null as string | null,
  getNextPageParam: (last: ProfileFeedPage) => last.next ?? undefined,
});

export function ProfilePage() {
  const { handle: handleParam } = useParams<{ handle?: string }>();
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();

  // UX-15 P5: Settings › Privacy links to /profile?customise=1; Customise profile opens on arrival at one's own profile.
  const [editOpen, setEditOpen] = useState(() => params.get("customise") === "1");
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeBusy, setComposeBusy] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  /* Who we are looking at. No handle is your own profile, which needs a session. */
  const lookup = handleParam ?? user?.id ?? null;
  const viewerId = user?.id ?? null;

  /* G16 (page states): not when the server ended the session; the page stays under the sign-in dialog. */
  const sessionEnded = useSessionPhase() === "ended";
  useEffect(() => {
    if (!authLoading && !handleParam && !isLoggedIn && !sessionEnded) navigate("/login", { replace: true });
  }, [authLoading, handleParam, isLoggedIn, sessionEnded, navigate]);

  /* ── round one: the profile, its side column and the feed's first page, together ── */

  const summaryKey = profileKeys.summary(lookup, viewerId);
  const summaryQuery = useQuery({
    queryKey: summaryKey,
    enabled: Boolean(lookup),
    queryFn: () => getProfileSummary(lookup as string, viewerId),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
  });
  const summary = summaryQuery.data ?? null;
  const handle = handleParam ?? summary?.handle ?? null;
  const isOwn = Boolean(summary?.isOwnProfile);
  const settings = summary?.settings ?? DEFAULT_SETTINGS;
  /* UX-15 P5: where this pair stands. A signed-in reader of someone else's profile asks once the profile has said who it is; a blocked
     pair reads like a private profile: the head and one sentence, and no feed. */
  const blockQuery = useQuery({
    queryKey: blockKeys.state(viewerId, summary?.id ?? null),
    enabled: Boolean(viewerId && summary?.id && !isOwn),
    queryFn: () => blockStateOf(viewerId as string, summary?.id as string),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
  });
  const blocked = blockQuery.data === "by_me" || blockQuery.data === "by_them" ? blockQuery.data : null;
  const [blocking, setBlocking] = useState<BlockTarget | null>(null);
  const locked = Boolean((summary?.isPrivate && !isOwn && !summary?.isFollowing) || blocked);

  /* G7, G27: someone else's profile is missing when the server answered that the row is absent; the reader's own absent row
     is a failed read. Never decided by an error's words. */
  const someoneMissing = Boolean(handleParam) && summaryQuery.isSuccess && summaryQuery.data === null;
  useCrumbTitle(summary ? summary.displayName : summaryQuery.isPending ? null : someoneMissing ? "Not found" : "Profile");

  const sideKey = profileKeys.side(handle, viewerId);
  const sideQuery = useQuery({
    queryKey: sideKey,
    enabled: Boolean(handle) && !authLoading,
    queryFn: () => getProfileSide(handle as string),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
  });
  const side = sideQuery.data ?? null;

  /* CN-10: where their work went: the suggestions a builder used (their count, and their feed), and the most reused step. */
  const usedQuery = useQuery({
    queryKey: ["profile", "listUsedSuggestions", summary?.id ?? null, viewerId],
    enabled: Boolean(summary?.id) && !locked && !authLoading,
    queryFn: () => listUsedSuggestions(summary?.id as string),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const reusedQuery = useQuery({
    queryKey: ["profile", "readMostReusedStep", handle, viewerId],
    enabled: Boolean(handle) && !authLoading,
    queryFn: () => readMostReusedStep(handle as string),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const used = usedQuery.data ?? [];
  /* RP-03: whether they have reposted anything. Their Reposts are offered then, and only while reposts are live. */
  const repostsQuery = useQuery({
    queryKey: ["profile", "hasReposts", summary?.id ?? null, viewerId],
    enabled: Boolean(summary?.id) && !locked && !authLoading,
    queryFn: () => hasReposts(summary?.id as string),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const counts = side ? { ...side.counts, suggestions: used.length, reposts: repostsQuery.data === true } : null;

  /* `?show=suggestions` before their count is known is Suggestions still, so its feed never flashes All. */
  const asked = params.get("show");
  const shown: ShownFilter = asked === "suggestions" && usedQuery.isPending ? "suggestions" : asked === "reposts" && (repostsQuery.isPending || !side) ? "reposts" : shownFilter(asked, settings.feedFilter, counts);
  const filter: ProfileFilter = shown === "suggestions" ? settings.feedFilter : shown;
  const feedKey = profileKeys.feed(handle, filter, viewerId);
  const feed = useInfiniteQuery({
    queryKey: feedKey,
    enabled: Boolean(handle) && !authLoading && shown !== "suggestions",
    ...feedQuery(handle ?? "", filter),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
    // A new filter keeps the old cards until the new ones arrive; nothing fades.
    placeholderData: keepPreviousData,
  });
  const items = useMemo(() => (feed.data?.pages ?? []).flatMap((page) => page.items), [feed.data]);
  const extras = feed.data?.pages[0]?.extras;

  /* ── what the cards need beyond the feed: pictures signed once, the engagement row, the Maps ── */

  const builds = items.flatMap((item) => (item.kind === "build" ? [item.build] : item.kind === "repost" && item.repost.of === "build" ? [item.repost.build] : []));
  const media = (() => {
    const rows: CardMedia[] = [];
    const seen = new Set<string>();
    for (const build of builds) {
      for (const row of feedMedia(build)) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        rows.push(row);
      }
    }
    return rows;
  })();
  const srcByPath = useSignedMedia(media);
  const engagement = useEngagement(builds.map((build) => build.id));
  const repostThings = useMemo<RepostThing[]>(
    () =>
      items.flatMap((item): RepostThing[] => {
        if (item.kind === "build") return [{ target: { kind: "build", buildId: item.build.id }, slug: item.build.slug }];
        if (item.kind !== "repost") return [];
        const { repost } = item;
        if (repost.of === "build") return [{ target: { kind: "build", buildId: repost.build.id }, slug: repost.build.slug }];
        return repost.of === "post" ? [{ target: { kind: "post", postId: repost.postId } }] : [{ target: repost.piece.target, slug: repost.piece.build.slug }];
      }),
    [items],
  );
  const repost = useRepostActions(repostThings);
  usePieceReads(useMemo(() => items.flatMap((item) => (item.kind === "repost" && item.repost.of === "piece" ? [item.repost.piece] : [])), [items]));
  // A reposted build is always its first post: the Map card is the owner's own choice for their own.
  const mapIds = items.flatMap((item) => (item.kind === "build" ? [item.build.id] : [])).sort().join(",");
  const mapsQuery = useQuery({
    queryKey: ["build", "listBuildMaps", mapIds],
    enabled: mapIds.length > 0,
    queryFn: () => listBuildMaps(mapIds.split(",")),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
  });
  const maps = new Map<string, BuildMap>((mapsQuery.data ?? []).map((map) => [map.buildId, map]));

  /* ── your own profile: pins ── */

  const makerId = summary?.id ?? null;
  const collectionsQuery = useQuery({
    queryKey: ["library", "getCollections", makerId, viewerId, COLLECTIONS_SHOWN],
    enabled: Boolean(makerId) && !locked,
    queryFn: () => getCollections({ userId: makerId as string, viewerId, limit: COLLECTIONS_SHOWN + 1 }),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
  });
  const pinsQuery = useQuery({
    queryKey: ["profile", "listPins", makerId],
    enabled: Boolean(makerId) && isOwn,
    queryFn: () => listPins(makerId as string),
    staleTime: STALE_MS,
    refetchOnWindowFocus: false,
  });

  const refreshProfile = () => {
    void qc.invalidateQueries({ queryKey: ["profile"] });
  };
  const pictures = useProfilePictures({ onSaved: refreshProfile });

  /* ── follow: true when it was written ── */

  const writeFollow = async (following: boolean) => {
    if (!summary || !viewerId) {
      navigate("/login");
      return false;
    }
    setFollowBusy(true);
    qc.setQueryData(summaryKey, (prev: typeof summary) =>
      prev ? { ...prev, isFollowing: following, counts: { ...prev.counts, followers: Math.max(0, prev.counts.followers + (following ? 1 : -1)) } } : prev,
    );
    try {
      await (following ? followMaker(viewerId, summary.id) : unfollowMaker(viewerId, summary.id));
      // CN-09: unfollowing takes the bell with it, in the database and here.
      if (!following) qc.setQueryData(["profile", "readNewBuildNotice", summary.id, viewerId], (on: boolean | null | undefined) => (on ? false : on));
      // A private profile opens once followed.
      if (summary.isPrivate) refreshProfile();
      return true;
    } catch {
      void qc.invalidateQueries({ queryKey: summaryKey });
      toast({ title: following ? FOLLOW_PERSON_FAILED : UNFOLLOW_PERSON_FAILED, variant: "destructive" });
      return false;
    } finally {
      setFollowBusy(false);
    }
  };

  /* CN-09 H13: the bell. New builds are told only to a follower who asked; pressing it on someone not followed yet follows them too. */
  const noticeKey = ["profile", "readNewBuildNotice", makerId, viewerId] as const;
  const noticeQuery = useQuery({ queryKey: noticeKey, enabled: Boolean(makerId) && Boolean(viewerId) && !isOwn, queryFn: () => readNewBuildNotice(makerId as string), staleTime: STALE_MS, refetchOnWindowFocus: false, retry: false });
  const [noticeBusy, setNoticeBusy] = useState(false);
  const writeNotice = async (on: boolean) => {
    if (!summary || !viewerId) return;
    setNoticeBusy(true);
    qc.setQueryData(noticeKey, on);
    try {
      if (on && !summary.isFollowing && !(await writeFollow(true))) {
        qc.setQueryData(noticeKey, false);
        return;
      }
      await setNewBuildNotice(summary.id, on);
    } catch (error) {
      qc.setQueryData(noticeKey, !on);
      toast({ title: screenError(error, SAVE_FAILED, { source: "profile", context: "setNewBuildNotice" }), variant: "destructive" });
    } finally {
      setNoticeBusy(false);
    }
  };

  /* ── message ── */

  const onComposeSubmit = async (firstMessage: string) => {
    if (!summary) return;
    setComposeBusy(true);
    try {
      const threadId = await createDirectThread(summary.id);
      if (firstMessage.trim()) await sendTextMessage(threadId, firstMessage.trim());
      setComposeOpen(false);
      navigate(`/messages/${threadId}`);
    } catch (err) {
      toast({ title: screenError(err, "Couldn't start the conversation. Try again.", { source: "profile", context: "startConversation" }), variant: "destructive" });
    } finally {
      setComposeBusy(false);
    }
  };

  /* ── pins and a build's display ── */

  // CN-10: a suggestion has no menu, so it is never pinned.
  const pinOf = (entry: FeedEntry): Pin => ({ kind: entry.kind as Pin["kind"], id: entry.id });
  const pinWrite = async (write: () => Promise<void>, failed: string) => {
    try {
      await write();
      refreshProfile();
    } catch (error) {
      toast({ title: screenError(error, failed, { source: "profile", context: "pinWrite" }), variant: "destructive" });
    }
  };

  /* ── usePageReady: the head and the first feed page ── */

  const waiting = authLoading || !lookup || summaryQuery.isPending;
  usePageReady("profile", !waiting && (locked || !summary || (shown === "suggestions" ? !usedQuery.isPending : !feed.isPending)));

  const arrive = (node: ReactNode) => (
    <PageArrival loading={waiting} placeholder={<ProfileViewSkeleton />}>
      {node}
    </PageArrival>
  );
  /* G16 (page states): your own profile under the sign-in dialog keeps its skeleton, and its title for assistive tech. */
  if (!lookup && sessionEnded) {
    return arrive(<ProfileViewSkeleton />);
  }
  if (waiting) return arrive(<ProfileViewSkeleton />);

  if (!summary || !handle) {
    /* G27: the reader's own row missing is drawn as the failed read it is, with Try again. */
    const read = summaryQuery.isSuccess && !someoneMissing ? readOf("error", undefined, () => void summaryQuery.refetch(), { message: "the reader's own profile row is missing" }) : summaryQuery;
    return arrive(<ProfileViewState read={read} missing={Boolean(handleParam)} />);
  }

  /* ── mapped for the view ── */

  const now = Date.now();
  const maker = { id: summary.id, handle: summary.handle, name: summary.displayName, avatarUrl: summary.avatarUrl };
  const entries = extras
    ? items.map((item) =>
        entryOf(item, {
          maker,
          ownerDisplay: settings.buildDisplay,
          extras,
          srcByPath,
          engagement: (id) => engagementFor(engagement, id),
          repost,
          maps,
          mapsFailed: mapsQuery.isError,
          now,
        }),
      )
    : [];
  const pinnedCount = pinsQuery.data?.length ?? entries.filter((entry) => entry.pinned).length;
  const links = (summary.links ?? []).length > 0 ? (summary.links ?? []) : summary.website?.startsWith("https://") ? [summary.website] : [];

  const head = {
    userId: summary.id,
    name: summary.displayName,
    handle: summary.handle,
    avatarUrl: summary.avatarUrl,
    avatarAlt: summary.avatarAlt ?? null,
    header: summary.coverUrl ? { url: summary.coverUrl, crop: summary.bannerCrop ?? null, alt: summary.bannerAlt ?? null } : null,
    meta: metaParts({ handle: summary.handle, place: summary.location, joined: joinedLabel(summary.joinedAt), followers: summary.counts.followers, following: summary.counts.following }),
    oneLine: oneLineOf(summary.customBio),
    links,
    /* CN-13: "What others did with it" says how often; the head says it only where the owner hides that section (F6). */
    record: side && settings.sideSections.some((section) => section.key === "others" && section.hidden)
      ? recordParts(summary.handle, {
          builds: side.counts.builds,
          rebuiltFrom: side.rebuiltFrom,
          firstRebuildSlug: side.firstRebuildSlug,
          topicsAndReplies: side.counts.topics + side.counts.replies,
        })
      : [],
    isOwn,
    privateLine: blocked === "by_me" ? BLOCK_COPY.youBlocked(summary.handle) : blocked === "by_them" ? BLOCK_COPY.cannotSee(summary.handle) : locked ? privateLine(summary.handle) : null,
    blocked,
    onBlock: viewerId ? () => setBlocking({ id: summary.id, handle: summary.handle }) : undefined,
    onUnblock: () => {
      if (!viewerId) return;
      void unblockUser(viewerId, summary.id)
        .then(() => qc.invalidateQueries({ predicate: (query) => ["settings", "feed", "profile", "openbuilds", "posts", "post", "notifications", "messages"].includes(String(query.queryKey[0])) }))
        .catch(() => toast({ title: "Couldn't unblock them. Try again." }));
    },
    following: Boolean(summary.isFollowing),
    followBusy,
    onFollow: () => void writeFollow(true),
    onUnfollow: () => void writeFollow(false),
    notices: !isOwn && !blocked && typeof noticeQuery.data === "boolean" ? { on: noticeQuery.data, busy: noticeBusy, onChange: (on: boolean) => void writeNotice(on) } : undefined,
    onMessage: () => (isLoggedIn ? setComposeOpen(true) : navigate("/login")),
    onEdit: () => setEditOpen(true),
    onCopyLink: () => {
      void copyToClipboard(`${window.location.origin}/profile/${summary.handle}`).then((ok) => toast({ title: ok ? DONE.linkCopied : COPY_LINK_FAILED }));
    },
    onChangeHeader: (from: HTMLElement | null) => pictures.change("banner", from),
    onChangePicture: (from: HTMLElement | null) => pictures.change("avatar", from),
    uploading: pictures.uploading,
  };

  const suggestionEntries: FeedEntry[] = used.map((one) => ({ kind: "suggestion", key: `suggestion:${one.id}`, id: one.id, heading: one.step, pinned: false, to: one.to, line: WHERE_COPY.suggestionLine(one.build, one.builder, usedOn(one.at)) }));

  const onFilter = (next: ShownFilter) => {
    const nextParams = new URLSearchParams(params);
    if (next === settings.feedFilter) nextParams.delete("show");
    else nextParams.set("show", next);
    setParams(nextParams, { replace: false });
  };

  const collections = (collectionsQuery.data?.collections ?? []).filter((collection) => !collection.isDefault).slice(0, COLLECTIONS_SHOWN);

  const viewProps = {
    head,
    feed: locked
      ? null
      : {
          filter: shown,
          options: feedOptions(counts),
          onFilter,
          entries,
          status: (feed.isError && entries.length === 0 ? "error" : feed.isPending ? "loading" : "ready") as "error" | "loading" | "ready",
          onRetry: () => void feed.refetch(),
          read: feed,
          empty: emptyFeed(shown, isOwn),
          hasMore: Boolean(feed.hasNextPage),
          loadingMore: feed.isFetchingNextPage,
          onMore: () => void feed.fetchNextPage(),
          isOwn,
          canPin: pinnedCount < PINS_MAX,
          onPin: (entry: FeedEntry) => void pinWrite(() => pinToProfile(summary.id, pinOf(entry)), "Couldn't pin that. Try again."),
          onUnpin: (entry: FeedEntry) => void pinWrite(() => unpinFromProfile(summary.id, pinOf(entry)), "Couldn't unpin that. Try again."),
          onDisplay: (buildId: string, display: "first_post" | "map") => void pinWrite(() => setBuildDisplay(buildId, display), "Couldn't change how it shows. Try again."),
          now,
          ...(shown === "suggestions"
            ? {
                entries: suggestionEntries,
                status: (usedQuery.isError ? "error" : usedQuery.isPending ? "loading" : "ready") as "error" | "loading" | "ready",
                onRetry: () => void usedQuery.refetch(),
                read: usedQuery,
                hasMore: false,
                loadingMore: false,
              }
            : null),
        },
    side: locked
      ? null
      : {
          order: settings.sideSections,
          about: summary.about ?? null,
          worksIn: side?.worksIn ?? [],
          spaces: (side?.spaces ?? []).map((space) => ({ slug: space.slug, name: space.name, standing: STANDING_LABEL[space.standing] })),
          others: side ? othersLines(summary.handle, { ...side, reusedStep: reusedQuery.data ?? null, suggestionsUsed: used.length }) : [],
          collections: collections.map((collection: CollectionPreview) => ({
            key: collection.id,
            to: isOwn ? `/library/collections/${collection.id}` : `/library/${summary.handle}/collections/${collection.id}`,
            title: collection.name,
            count: `${collection.itemCount.toLocaleString("en-GB")} ${collection.itemCount === 1 ? "build" : "builds"}`,
            covers: collection.coverItems.slice(0, 4).map((item) =>
              item.cover_image_url ? (
                <img key={item.id} src={item.cover_image_url} alt="" loading="lazy" decoding="async" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <CoverFallback key={item.id} seed={item.id} radius={0} />
              ),
            ),
          })),
        },
  };

  const draft: ProfileDraft = {
    displayName: summary.displayName,
    oneLine: summary.customBio ?? "",
    location: summary.location ?? "",
    links: summary.links ?? [],
    about: summary.about ?? "",
    settings,
    pins: pinsQuery.data ?? entries.filter((entry) => entry.pinned).map(pinOf),
  };
  const pinLabels = new Map(entries.map((entry) => [`${pinOf(entry).kind}:${entry.id}`, entry.heading]));

  return arrive(
    <>
      <SeoHead
        title={`${summary.displayName} (@${summary.handle})`}
        description={summary.customBio ?? summary.derivedBio ?? `Profile of ${summary.displayName}`}
        path={handleParam ? `/profile/${handleParam}` : "/profile"}
        noIndex={locked}
      />
      <ProfileView {...viewProps} />
      <BlockDialog target={blocking} viewerId={viewerId} onClose={() => setBlocking(null)} />

      {isOwn ? pictures.element : null}
      {isOwn && editOpen ? (
        <CustomiseProfile
          open
          onClose={() => setEditOpen(false)}
          initial={draft}
          pinLabels={pinLabels}
          pictures={{ avatar: { url: summary.avatarUrl }, header: { url: summary.coverUrl } }}
          onPicture={(action, which, from) => {
            if (action === "change") pictures.change(which, from);
            else if (action === "remove") pictures.remove(which);
            else {
              const url = which === "avatar" ? summary.avatarUrl : summary.coverUrl;
              if (url) pictures.recrop(which, { url, crop: which === "avatar" ? (summary.avatarCrop ?? null) : (summary.bannerCrop ?? null), alt: which === "avatar" ? (summary.avatarAlt ?? null) : (summary.bannerAlt ?? null) }, from);
            }
          }}
          onSave={async (next) => {
            await saveProfile(next);
            refreshProfile();
          }}
        />
      ) : null}

      {!isOwn ? (
        <MessageComposeModal open={composeOpen} onOpenChange={setComposeOpen} recipientLabel={summary.displayName ?? `@${summary.handle}`} onSubmit={onComposeSubmit} submitting={composeBusy} />
      ) : null}
    </>,
  );
}

export { PROFILE_FEED_PAGE };
export default ProfilePage;
