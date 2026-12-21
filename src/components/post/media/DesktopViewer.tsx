// DesktopViewer: the picture viewer from 768 (PV-04). The reference is design/reference/picture-viewer/ (desktop film, pictures
// `desktop-*.jpg`, README Desktop section). X's media viewer on desktop is the model.
//
// THE STAGE is the screen less the 400 panel on the right, on the scrim. Each picture is centred in it and fitted to the stage less
// 88 at the sides and 64 at the top and the bottom, with its ALT badge 8 in from its top left. The round Close sits at 16, 16; the
// round previous and next at the middle of each side of the stage, each hidden at its end; "2 / 5" on the picture shade at the
// stage's top centre. Left and Right move (not while typing, and not inside the Map, which keeps its own keys). Moving, the picture
// slides out to the left and the next comes in from the right.
//
// THE PANEL is the page's card surface with a 1 px left rule in the page's divider colour, padding 24, scrolling as one column:
// the builder's byline, the item's caption (the post's own paragraphs, 17 on 24, in full), its "From step n" line, the action bar
// (Rebuild, Like, Save and Share spread evenly between two rules: no Comment, because the comments are right under it), and the
// build's comments section, its heading lined up with the caption.
//
// THE SMOOTH CHANGE. Moving between items, the old lines fade out over the first half of the move and the new ones in over the
// second, so they never overlap, while the block's height eases from the old to the new and the bar and the comments ride along.
// Under reduced motion everything changes at once.
//
// THE MAP (PV-05) is the last item: the build page's own Map card (`MomentMap`: Start, Expand all, the legend line and the Map) on
// the card surface, 48 in from the stage's sides, 72 from its top and 32 from its bottom, scrolling inside. A click picks a tile,
// which the Map rings; a double click opens the step's window above the viewer, and Escape closes that first. While focus is in
// the Map, the arrow keys are the Map's.
//
// OPEN AND CLOSE. The picture grows from its place on the page; Close or Escape fades the viewer, and focus goes back to the
// picture pressed (MediaViewer's `onCloseAutoFocus`). The stage, the rounds, the counter, the panel and the smooth change are
// `DesktopFrame`'s, shared with the step viewer.

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { stillFor } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import { PostBody, StepLine } from "@/components/post/PostBody";
import { postType } from "@/components/post/postType";
import type { PostBlock } from "@/lib/build/thread";
import type { ViewerBuildItem, ViewerPictureItem } from "@/lib/post/viewerItems";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { AltSheet } from "./AltSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import { DesktopFrame } from "./DesktopFrame";
import type { ViewerBuildValue } from "./MediaViewer";
import { BarButton, BarGroup } from "./viewerControls";
import { VIEWER_COPY, viewerCounter } from "./viewerCopy";
import { useViewerActions, type ViewerActions } from "./useViewerActions";
import { VIEWER_ALT_INSET, VIEWER_DESKTOP } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";

export const DESKTOP_VIEWER_COPY = VIEWER_COPY;

const D = VIEWER_DESKTOP;

/* ── The stage ───────────────────────────────────────────────────────────────────────────────────────────────────── */

/** One picture or video, the whole original, contained (never the crop), fitted to the stage less the recipe's room. */
function Picture({ item, request, index, count, onAlt }: { item: ViewerPictureItem; request: BuildViewerRequest; index: number; count: number; onAlt: (from: HTMLElement, alt: string) => void }) {
  const kind = tileKind(item.media);
  const label = tileLabel(item.attrs.alt, kind, index, count);
  const still = useMemo(() => (item.media && (kind !== "video" || item.media.poster_path) ? stillFor(request.srcByPath, item.media) : null), [item, kind, request.srcByPath]);
  const video = kind === "video" && item.media ? (request.srcByPath.get(item.media.path) ?? null) : null;
  /* The stage less the recipe's room: the screen less the panel and the sides, and less the top and the bottom. */
  const fit: CSSProperties = { maxWidth: `calc(100vw - ${D.panelWidth + 2 * D.stageSide}px)`, maxHeight: `calc(100dvh - ${2 * D.stageEnd}px)`, objectFit: "contain", display: "block" };
  const alt = item.attrs.alt;
  return (
    <div data-viewer-picture="" style={{ position: "relative", display: "flex", maxWidth: "100%", maxHeight: "100%" }}>
      {video ? (
        <video src={video} poster={still ?? undefined} controls playsInline aria-label={label} data-viewer-media="" style={fit} />
      ) : still ? (
        <img src={still} alt={label} draggable={false} data-viewer-media="" style={fit} />
      ) : (
        <span role="img" aria-label={label} data-viewer-media="" />
      )}
      {alt.trim() ? (
        <button
          type="button"
          aria-label={VIEWER_COPY.imageDescription}
          data-badge="alt"
          onClick={(event) => onAlt(event.currentTarget, alt)}
          style={{ ...badgeStyle, position: "absolute", left: VIEWER_ALT_INSET, top: VIEWER_ALT_INSET, cursor: "pointer", zIndex: 2 }}
        >
          ALT
        </button>
      ) : null}
    </div>
  );
}

/** Where a picture sits in the stage: centred, the recipe's room at the sides and at the top and the bottom. */
const PICTURE_ROOM: CSSProperties = { position: "absolute", inset: `${D.stageEnd}px ${D.stageSide}px`, display: "flex", alignItems: "center", justifyContent: "center" };

/** PV-05: the Map item is the build page's Map card, on the card surface with the card radius, scrolling inside. */
const MAP_CARD: CSSProperties = { position: "absolute", top: D.mapTop, bottom: D.mapBottom, left: D.mapSide, right: D.mapSide, boxSizing: "border-box", padding: D.mapPadding, background: t.surface, borderRadius: r.card, overflow: "auto", overscrollBehavior: "contain" };

/* ── The panel ───────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The post's words in the panel's caption type: 17 on 24, in the page's text colour. */
const CAPTION_SCALE = (() => {
  const base = postType(false);
  const caption: CSSProperties = { fontSize: D.captionSize, lineHeight: `${D.captionLine}px`, color: t.text };
  return { ...base, body: { ...base.body, ...caption }, small: { ...base.small, ...caption } };
})();

const EMPTY_MEDIA: ReadonlyMap<string, GalleryMedia> = new Map();
const EMPTY_SRC = new Map<string, string>();

/** What an item says in the panel: its caption's blocks and its step. The Map's caption is the build's head line. */
function linesOf(item: ViewerBuildItem): { caption: PostBlock[]; step: string | null } {
  if (item.kind === "map") return { caption: item.head ? [{ type: "paragraph", content: [{ type: "text", text: item.head }] }] : [], step: null };
  return { caption: item.caption, step: item.step };
}

/** One item's lines: the byline, the caption and the step line. */
function Lines({ item, byline }: { item: ViewerBuildItem; byline: ReactNode }) {
  const { caption, step } = linesOf(item);
  return (
    <>
      {byline}
      {caption.length > 0 ? (
        <div data-viewer-caption="" style={{ marginTop: byline ? D.captionBelow : 0, minWidth: 0 }}>
          <PostBody post={{ content: caption }} mediaById={EMPTY_MEDIA} srcByPath={EMPTY_SRC} phone={false} scale={CAPTION_SCALE} />
        </div>
      ) : null}
      {step ? (
        <div data-viewer-step="" style={{ marginTop: D.stepBelow, display: "flex" }}>
          <StepLine step={step} phone={false} />
        </div>
      ) : null}
    </>
  );
}

/** The action bar: Rebuild, Like, Save and Share spread evenly across the panel between two rules. No Comment: the comments follow. */
function ActionBar({ actions }: { actions: ViewerActions }) {
  return (
    <BarGroup>
      <BarButton label={DESKTOP_VIEWER_COPY.rebuild} icon="rebuild" count={actions.rebuildCount} noun={VIEWER_COPY.nouns.rebuild} onPress={actions.onRebuild} testId="viewer-rebuild" />
      <BarButton label={actions.liked ? DESKTOP_VIEWER_COPY.unlike : DESKTOP_VIEWER_COPY.like} icon={actions.liked ? "heartf" : "heart"} count={actions.likes} noun={VIEWER_COPY.nouns.like} pressed={actions.liked} onPress={actions.onLike} testId="viewer-like" />
      <BarButton label={actions.saved ? DESKTOP_VIEWER_COPY.unsave : DESKTOP_VIEWER_COPY.save} icon={actions.saved ? "savef" : "save"} pressed={actions.saved} onPress={actions.onSave} testId="viewer-save" />
      <BarButton label={DESKTOP_VIEWER_COPY.share} icon="share" onPress={actions.onShare} testId="viewer-share" />
    </BarGroup>
  );
}

/* ── The viewer ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export function DesktopViewer({ request, build, onClose, renderMap, registerClose }: { request: BuildViewerRequest; build: ViewerBuildValue | null; onClose: () => void; renderMap?: () => ReactNode; registerClose?: (close: (() => void) | null) => void }) {
  const items = request.items;
  const count = items.length;
  const [index, setIndex] = useState(() => Math.max(0, Math.min(count - 1, request.index)));
  const [altFrom, setAltFrom] = useState<{ el: HTMLElement; alt: string } | null>(null);
  const actions = useViewerActions(request, build);

  return (
    <DesktopFrame
      count={count}
      index={index}
      onIndex={setIndex}
      onClose={onClose}
      registerClose={registerClose}
      returnTo={request.returnTo}
      title={DESKTOP_VIEWER_COPY.title}
      labels={DESKTOP_VIEWER_COPY}
      counter={count > 1 ? viewerCounter(index, count) : null}
      current={{ "data-viewer-item": items[index]?.kind === "map" ? "map" : "picture" }}
      renderSlide={(at) => {
        const item = items[at];
        return item.kind === "map" ? (
          <section aria-label={DESKTOP_VIEWER_COPY.mapLabel} data-viewer-map="" style={MAP_CARD}>
            {renderMap?.()}
          </section>
        ) : (
          <div style={PICTURE_ROOM}>
            <Picture item={item} request={request} index={at} count={count} onAlt={(el, alt) => setAltFrom({ el, alt })} />
          </div>
        );
      }}
      renderLines={(at) => <Lines item={items[at]} byline={build?.byline ?? null} />}
      over={<AltSheet alt={altFrom?.alt ?? null} returnTo={altFrom?.el ?? null} onClose={() => setAltFrom(null)} />}
    >
      {actions ? <ActionBar actions={actions} /> : null}
      {build?.renderComments ? (
        <div data-viewer-comments="" style={{ marginTop: D.commentsBelow }}>
          {build.renderComments()}
        </div>
      ) : null}
    </DesktopFrame>
  );
}

export default DesktopViewer;
