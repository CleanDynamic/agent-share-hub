// BuildViewerScope: a card's pictures open the build's viewer (PV-06).
//
// A card (a Home post, a profile post, a rebuild) holds the first post's pictures and little else of its build. Pressing a picture
// opens the viewer at once on the pictures the card already has, in the build's order; the scope then reads what the build page
// reads (`getBuildBySlug`, `getThreadMedia`, `getMediaForBuild`, with the same query keys, so a visit to the page finds them cached)
// and joins the rest to the open viewer as it arrives: the later posts' pictures, the build's Map, its counts and its comments.
// A read that fails leaves the pictures there are and no Map, with no error text in the viewer. Nothing is read before a press.
//
// One build only: the items are this build's pictures, then its Map. Nothing follows the Map.

import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { CARD_THREAD_WIDTH, useSignedMedia, type CardMedia, type MediaSrcMap } from "@/components/gallery/cardMedia";
import type { RowEngagement } from "@/components/social/EngagementRow";
import { Comments } from "@/components/social/Comments";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import { getBuildBySlug, getMediaForBuild, getThreadMedia, type GalleryMedia } from "@/lib/build";
import { BUILD_PAGE_STEPS_ENABLED } from "@/lib/build/flags";
import type { ReaderMedia } from "@/lib/build/readerSteps";
import { splitThread, threadOf, type Post } from "@/lib/build/thread";
import { docOfPosts, viewerItemsOf, viewerMapOf } from "@/lib/post/viewerItems";
import { shortDate, type BuildStepsView } from "@/pages/site/build/buildModel";
import { readerViewOf } from "@/pages/site/build/readerView";
import { ViewerMap } from "@/pages/site/build/ViewerMap";

import { MediaViewerProvider, ViewerBuildProvider, type ViewerBuildValue } from "./MediaViewer";

const STALE_TIME = 60_000;

const LazyByline = lazy(() => import("@/pages/site/build/BuildView").then((module) => ({ default: module.BuildByline })));

/** The builder as the panel's byline draws them. */
export interface ViewerMaker {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  userId: string;
}

export interface BuildViewerScopeProps {
  /** `id` is null where only the slug is known (a topic that attaches a build): it comes with the build's record. */
  build: { id: string | null; slug: string; title: string; rebuild_count?: number | null; published_at?: string | null };
  /**
   * A topic's own pictures that attach this build: the items stay the topic's pictures and only the build's Map joins them, last. The
   * viewer has no actions, no comments and no byline then, because the pictures are not the build's.
   */
  mapOnly?: boolean;
  /** The posts the card holds, with their media and signed sources: what opens the viewer at once. */
  posts: readonly Post[];
  mediaById: ReadonlyMap<string, GalleryMedia>;
  srcByPath: MediaSrcMap;
  /** The card's own counts, live. Absent: the scope reads them when the viewer opens. */
  engagement?: RowEngagement | null;
  maker?: ViewerMaker | null;
  children: ReactNode;
}

/** Reads the build and gives the scope what it learned. Mounted only once the viewer has been opened, so a card reads nothing before a press. */
function ScopeLoader({ build, posts, mediaById, srcByPath, engagement, maker, mapOnly, onValue }: Omit<BuildViewerScopeProps, "children"> & { mapOnly: boolean; onValue: (value: ViewerBuildValue) => void }) {
  const wanted = true;

  const record = useQuery({ queryKey: ["build", "getBuildBySlug", build.slug], queryFn: () => getBuildBySlug(build.slug), enabled: wanted, staleTime: STALE_TIME, refetchOnWindowFocus: false });
  const buildId = build.id ?? record.data?.build.id ?? null;
  const thread = useQuery({ queryKey: ["build", "getThreadMedia", buildId], queryFn: () => getThreadMedia(buildId as string), enabled: wanted && !mapOnly && Boolean(buildId), staleTime: STALE_TIME, refetchOnWindowFocus: false });
  const files = useQuery({ queryKey: ["build", "getMediaForBuild", buildId], queryFn: () => getMediaForBuild(buildId as string), enabled: wanted && Boolean(buildId), staleTime: STALE_TIME, refetchOnWindowFocus: false });

  const threadRows = useMemo(() => (thread.data ?? []) as unknown as GalleryMedia[], [thread.data]);
  const signed = useSignedMedia(useMemo(() => threadRows.map((row): CardMedia => ({ ...row, slotWidth: CARD_THREAD_WIDTH })), [threadRows]));
  const loaded = record.data?.build ?? null;

  const fullPosts = useMemo(() => {
    const doc = !mapOnly && loaded && thread.data ? threadOf(loaded, thread.data) : null;
    return doc ? splitThread(doc) : [];
  }, [loaded, thread.data, mapOnly]);
  const allMedia = useMemo(() => new Map<string, GalleryMedia>([...mediaById, ...threadRows.map((row) => [row.id, row] as const)]), [mediaById, threadRows]);
  const allSrc = useMemo<MediaSrcMap>(() => (signed.size > 0 ? new Map([...srcByPath, ...signed]) : srcByPath), [srcByPath, signed]);

  /* The Map: the page's own reader view, from the tree and the build's files. */
  const stepsView = useMemo<BuildStepsView | undefined>(() => {
    if (!BUILD_PAGE_STEPS_ENABLED || !record.data || !files.data) return undefined;
    const rows = new Map<string, ReaderMedia>(files.data.map((row) => [row.id, row]));
    const reader = readerViewOf(record.data.build, record.data.tree, rows);
    return reader ? { ...reader, onCopy: async () => false, resolveMedia: (id) => (id ? (rows.get(id) as ReturnType<BuildStepsView["resolveMedia"]>) ?? null : null), otherBody: () => null, focus: null } : undefined;
  }, [record.data, files.data]);

  const read = useEngagement(wanted && !engagement && !mapOnly && build.id ? [build.id] : []);
  const readCounts = build.id ? engagementFor(read, build.id) : null;
  /* Compared by what it says: the read hands back a new object on every render, which would make the value new every time. */
  const countsKey = JSON.stringify(readCounts);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const counts = useMemo(() => (mapOnly ? null : (engagement ?? (wanted && readCounts ? readCounts : null))), [mapOnly, engagement, wanted, countsKey]);

  const items = useMemo(() => {
    const own = fullPosts.length > 0 ? fullPosts : posts;
    return viewerItemsOf(docOfPosts(own), allMedia, { map: viewerMapOf(stepsView) });
  }, [fullPosts, posts, allMedia, stepsView]);

  const byline = useMemo<ReactNode>(
    () =>
      maker && !mapOnly ? (
        <Suspense fallback={null}>
          <LazyByline maker={{ ...maker, contributors: [] }} thread={{ published: shortDate(build.published_at) }} phone={false} flush />
        </Suspense>
      ) : undefined,
    [maker, mapOnly, build.published_at],
  );

  const value = useMemo<ViewerBuildValue>(
    () => ({
      build: { id: buildId ?? "", slug: build.slug, title: build.title },
      joinsPictures: mapOnly,
      items,
      srcByPath: allSrc,
      engagement: counts ?? undefined,
      rebuildCount: build.rebuild_count ?? 0,
      renderMap: stepsView ? ({ phone }) => <ViewerMap view={stepsView} phone={phone} /> : undefined,
      byline,
      renderComments: !mapOnly && loaded && loaded.status !== "draft" ? () => <Comments id="viewer-comments" build={{ id: loaded.id, slug: loaded.slug }} builderId={loaded.creator_id} pieces={null} request={null} /> : undefined,
    }),
    [buildId, mapOnly, build.slug, build.title, build.rebuild_count, items, allSrc, counts, stepsView, byline, loaded],
  );

  useEffect(() => onValue(value), [value, onValue]);
  return null;
}

export function BuildViewerScope({ build, posts, mediaById, srcByPath, engagement, maker, mapOnly = false, children }: BuildViewerScopeProps) {
  const [wanted, setWanted] = useState(false);
  const [loaded, setLoaded] = useState<ViewerBuildValue | null>(null);
  const onOpened = useCallback(() => setWanted(true), []);
  /* Until the build has been read: the card's own pictures, in the build's order. */
  const own = useMemo<ViewerBuildValue>(
    () => ({ build: { id: build.id ?? "", slug: build.slug, title: build.title }, joinsPictures: mapOnly, items: viewerItemsOf(docOfPosts(posts), mediaById), srcByPath, engagement: mapOnly ? undefined : (engagement ?? undefined), rebuildCount: build.rebuild_count ?? 0 }),
    [build.id, build.slug, build.title, build.rebuild_count, mapOnly, posts, mediaById, srcByPath, engagement],
  );
  return (
    <ViewerBuildProvider value={loaded ?? own}>
      <MediaViewerProvider onOpened={onOpened}>{children}</MediaViewerProvider>
      {wanted ? <ScopeLoader build={build} posts={posts} mediaById={mediaById} srcByPath={srcByPath} engagement={engagement} maker={maker} mapOnly={mapOnly} onValue={setLoaded} /> : null}
    </ViewerBuildProvider>
  );
}
