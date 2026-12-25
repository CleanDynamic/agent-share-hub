/* CS-03 — the builder's post as a group of the List, above the parts.

   Drawn with the part group's recipe (`WORKSTREAM_GROUP`, `WORKSTREAM_FRAME`, the part's padding) so the two read as siblings: a 1px
   hairline frame, radius 14, the post's body starting at the same left edge as the tiles below. The head is built like
   `WorkstreamHead`'s: the label, the count in the data face, the fold chevron (32 square) at the right. Folded, the head reads
   "Post · <first heading or first line>" with the title in `t.text2`, cut with an ellipsis.

   The body is `PostThread` in `open` mode (every post shown: the group folds, the thread does not), inside `PostRefsProvider` with the
   build's reference lookup, so a reference keeps the colour of the part, session or step it names. The engagement row and Follow stay
   with the title block; "1 of n posts · Show more" is not drawn here.

   HIDE. A press on the head hides the group whole: the head, the frame, and the space round it. Show post, in the build's head
   (`BuildSteps.tsx`), brings it back; `ReaderSelectionProvider` holds which it is and `PostMotion` plays it. The group stays mounted, so
   its pictures are not asked for again. From the press it is `inert` and takes no room (`shut`), and is painted until it has risen away.

   FOLD. With no Show post on the page (another section stands in the build's place) the head folds the group to its bar instead, so
   there is always a way back. The body's one grid row goes from 0fr to 1fr over `FOLD`, in the standard easing; under reduced motion it
   changes at once.

   The head is one button with `aria-expanded` and `aria-controls`: Enter and Space press it. BP-01: the group opens by default at every
   width, and hiding it lasts for this visit only: nothing is stored. */

import { useEffect, useMemo, useState, type CSSProperties } from "react";

import { FramePieces } from "@/pages/site/compose/framePieces";
import { WORKSTREAM_FRAME, WORKSTREAM_GROUP } from "@/pages/site/compose/workstreamRecipes";
import { MediaViewerProvider, ViewerBuildProvider, useMediaViewer, type ViewerBuildValue } from "@/components/post/media/MediaViewer";
import { viewerDevOf } from "@/components/post/media/viewerDev";
import { PostThread } from "@/components/post/PostThread";
import { PostRefsProvider } from "@/components/post/RefLinks";
import { Glyph } from "@/components/brand/Glyph";
import { FOLD } from "@/lib/build/buildMotion";
import type { Post, ThreadInline } from "@/lib/build/thread";
import { postPlainText } from "@/lib/build/thread";
import { docOfPosts, viewerItemsOf } from "@/lib/post/viewerItems";
import { prefersReducedMotion, STANDARD } from "@/lib/theme/motion";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";

import type { BuildThreadView } from "./buildModel";
import { useReaderPost } from "./readerSelection";
import { ViewerMap } from "./ViewerMap";

export const POST_GROUP_COPY = {
  label: "Post",
  count: (n: number) => `${n} ${n === 1 ? "post" : "posts"}`,
  expand: "Expand post",
  collapse: "Collapse post",
} as const;

const inlineText = (content: readonly ThreadInline[] | undefined): string =>
  (content ?? []).map((node) => (node.type === "text" ? node.text : " ")).join("").replace(/\s+/g, " ").trim();

/** The post's title for the folded head: its first heading, else its first line of words. */
export function postTitleOf(posts: readonly Post[]): string {
  for (const post of posts) {
    for (const block of post.content) {
      if (block.type !== "heading") continue;
      const words = inlineText(block.content);
      if (words) return words;
    }
  }
  for (const post of posts) {
    const line = postPlainText(post)
      .split("\n")
      .map((words) => words.replace(/\s+/g, " ").trim())
      .find(Boolean);
    if (line) return line;
  }
  return "";
}

/** PV-00 Part 3: `?viewer=phone|desktop&at=<index>`, development builds only, opens the viewer on that item as the page loads. */
function ViewerDevOpen({ value }: { value: ViewerBuildValue }) {
  const open = useMediaViewer();
  useEffect(() => {
    if (!import.meta.env.DEV || !open) return;
    const asked = viewerDevOf(window.location.search);
    if (!asked || value.items.length === 0) return;
    open({ ...value, index: Math.min(asked.at, value.items.length - 1), returnTo: null, layout: asked.layout });
    // Once, as the page loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return null;
}

/** The part group's recipe with its padding as four sides (the part's: its own 13 above and below, `space[4]` at the sides), so a phone's zero replaces each one. */
const { padding: PART_PAD, ...PART_GROUP } = WORKSTREAM_GROUP;
const GROUP: CSSProperties = { ...PART_GROUP, gap: 0, paddingTop: PART_PAD, paddingBottom: PART_PAD, paddingLeft: space[4], paddingRight: space[4] };

/**
 * The group's place once it is hidden: no height, and the gap it stood in taken back, while what it holds is still painted. The gap is
 * taken from below, so the group leaves from where it stands.
 */
const shut = (gap: number): CSSProperties => ({ height: 0, overflow: "visible", marginBottom: -gap });

export interface PostGroupProps {
  thread: BuildThreadView;
  phone: boolean;
  /** VW-01: the builder's name, for the picture viewer's meta line. */
  maker?: string | null;
  /** The gap of the column the group stands in: one of the two beside it goes when it hides. */
  gap?: number;
  /** The margin each side of the group (a phone's). */
  side?: number;
}

export function PostGroup({ thread, phone, maker, gap = space[6], side = 0 }: PostGroupProps) {
  const buildId = thread.build.id;
  const mapView = thread.map ? thread.mapView : undefined;
  /* BP-01: the post opens with the page at every width; hiding it lasts for this visit and nothing is stored. */
  const shared = useReaderPost();
  const [own, setOwn] = useState(false);
  const hidden = shared ? shared.hidden : own;
  const setHidden = shared ? shared.setHidden : setOwn;
  const whole = hidden && Boolean(shared?.whole);
  const folded = hidden && !whole;
  const leaving = whole && !shared?.gone;
  const { state, handlers } = useInteractive<HTMLButtonElement>();

  /* PV-01: a press on any picture opens every picture the build's post shows, then its Map, on the one pressed. */
  const viewerBuild = useMemo<ViewerBuildValue>(
    () => ({ build: { id: thread.build.id, slug: thread.build.slug, title: thread.build.title }, items: viewerItemsOf(docOfPosts(thread.posts), thread.mediaById, { map: thread.map ?? null }), srcByPath: thread.srcByPath, engagement: thread.engagement, rebuildCount: thread.build.rebuild_count ?? 0, renderMap: mapView ? ({ phone: onPhone }) => <ViewerMap view={mapView} phone={onPhone} /> : undefined, maker: maker ? { name: maker, day: thread.published ?? null } : undefined, renderComments: thread.comments }),
    [maker, thread.published, thread.comments, mapView, thread.build.id, thread.build.slug, thread.build.title, thread.build.rebuild_count, thread.posts, thread.mediaById, thread.map, thread.srcByPath, thread.engagement],
  );

  /* Drawn once for what it shows: a press moves the group, and never draws its posts again. */
  const posts = useMemo(() => {
    const drawn = (
      <ViewerBuildProvider value={viewerBuild}>
        <MediaViewerProvider>
          <PostThread posts={thread.posts} mediaById={thread.mediaById} srcByPath={thread.srcByPath} mode="open" phone={phone} resetKey={buildId} noToggle />
          {import.meta.env.DEV ? <ViewerDevOpen value={viewerBuild} /> : null}
        </MediaViewerProvider>
      </ViewerBuildProvider>
    );
    return thread.refs ? <PostRefsProvider value={thread.refs}>{drawn}</PostRefsProvider> : drawn;
  }, [viewerBuild, thread.posts, thread.mediaById, thread.srcByPath, thread.refs, phone, buildId]);

  if (thread.posts.length === 0) return null;
  const bodyId = `post-group-body-${buildId}`;
  const title = postTitleOf(thread.posts);
  const motion = prefersReducedMotion() ? "none" : `grid-template-rows ${FOLD}ms ${STANDARD}`;
  const hide = prefersReducedMotion() ? "none" : `visibility 0s linear ${folded ? FOLD : 0}ms`;

  return (
    <div ref={shared?.parts.place} data-testid="post-place" style={{ position: "relative", minWidth: 0, paddingLeft: side, paddingRight: side, ...(whole ? shut(gap) : null) }}>
    <section
      ref={shared?.parts.group}
      id={shared?.groupId}
      inert={leaving}
      data-testid="build-thread"
      data-post-group=""
      data-collapsed={folded ? "true" : undefined}
      aria-label={POST_GROUP_COPY.label}
      style={{
        ...GROUP,
        /* A phone's group is a full-width row, as a part is: the frame stays, the padding goes. */
        ...(phone ? { paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 } : null),
        ...(whole && !leaving ? { display: "none" } : null),
      }}
    >
      <FramePieces radius={WORKSTREAM_FRAME.radius} colour={WORKSTREAM_FRAME.colour} />
      <button
        ref={shared?.parts.head}
        type="button"
        data-testid="post-group-head"
        aria-expanded={!hidden}
        aria-controls={bodyId}
        onClick={() => setHidden(!hidden)}
        {...handlers}
        style={{
          display: "flex",
          alignItems: "center",
          columnGap: phone ? space[1] : space[2],
          minHeight: size.touch,
          minWidth: 0,
          width: "100%",
          boxSizing: "border-box",
          margin: 0,
          padding: phone ? `0 0 0 ${space[2]}px` : 0,
          border: 0,
          background: phone ? t.surface : "transparent",
          borderRadius: phone ? 12 : 6,
          cursor: "pointer",
          textAlign: "left",
          font: "inherit",
          color: t.text,
          ...ring(state.focusVisible),
        }}
      >
        <span data-testid="post-group-label" style={{ fontSize: textStep.body, fontWeight: 500, color: t.text, whiteSpace: "nowrap", flexShrink: 0 }}>
          {POST_GROUP_COPY.label}
          {folded && title ? " ·" : ""}
        </span>
        {folded && title ? (
          <span data-testid="post-group-title" title={title} style={{ flex: "1 1 0", minWidth: 0, fontSize: textStep.body, fontWeight: 500, color: t.text2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </span>
        ) : (
          <span style={{ flex: "1 1 0", minWidth: 0 }} />
        )}
        <span data-testid="post-group-count" style={{ fontFamily: DM_MONO, fontSize: textStep.meta, fontWeight: 400, color: t.label, whiteSpace: "nowrap", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
          {POST_GROUP_COPY.count(thread.posts.length)}
        </span>
        <span aria-hidden="true" data-testid="post-group-chevron" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: phone ? size.touch : size.control, height: phone ? size.touch : size.control, flexShrink: 0, color: t.text2 }}>
          <Glyph name={folded ? "chev" : "chevd"} size={size.icon} />
        </span>
      </button>
      <div id={bodyId} data-testid="post-group-body" style={{ display: "grid", gridTemplateRows: folded ? "0fr" : "1fr", transition: motion, minWidth: 0 }}>
        <div style={{ overflow: "hidden", minHeight: 0, minWidth: 0, visibility: folded ? "hidden" : "visible", transition: hide }}>
          <div style={phone ? { paddingTop: space[2], paddingRight: space[3], paddingBottom: space[3], paddingLeft: space[3], minWidth: 0 } : { paddingTop: space[2], minWidth: 0 }}>
            {posts}
          </div>
        </div>
      </div>
    </section>
    {/* A second quick press on the head's own spot is a press again: it brings the post back, and never lands on what slides in there. */}
    {leaving ? <span aria-hidden="true" data-testid="post-press-again" onClick={() => setHidden(false)} style={{ position: "absolute", zIndex: 1, top: phone ? 0 : PART_PAD, left: side, right: side, height: size.touch, cursor: "pointer" }} /> : null}
    </div>
  );
}

export default PostGroup;
