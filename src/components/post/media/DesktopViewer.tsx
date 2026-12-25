// DesktopViewer: the picture viewer from 768 (PV-04). The reference is design/reference/picture-viewer/ (desktop film, pictures
// `desktop-*.jpg`, README Desktop section). X's media viewer on desktop is the model.
//
// THE STAGE is the screen less the 400 panel on the right, on the scrim. Each picture is centred in it and fitted to the stage less
// 88 at the sides and 64 at the top and the bottom, with its ALT badge 8 in from its top left. The round Close sits at 16, 16; the
// round previous and next at the middle of each side of the stage, each hidden at its end; "2 / 5" on the picture shade at the
// stage's top centre. Left and Right move (not while typing, and not inside the Map, which keeps its own keys). Moving, the picture
// slides out to the left and the next comes in from the right.
//
// THE PANEL is the one panel of every viewer (`ViewerPanel`, VW-01), and `usePictureItems` says what is in it.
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
import type { ViewerPictureItem } from "@/lib/post/viewerItems";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { AltSheet } from "./AltSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import { DesktopFrame } from "./DesktopFrame";
import type { ViewerBuildValue } from "./MediaViewer";
import { usePictureItems } from "./pictureItems";
import { VIEWER_COPY, viewerCounter } from "./viewerCopy";
import { buildPanelActions, useViewerActions } from "./useViewerActions";
import { ViewerPanel } from "./ViewerPanel";
import { VIEWER_ALT_INSET, VIEWER_DESKTOP } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";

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

/* ── The viewer ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export function DesktopViewer({ request, build, onClose, renderMap, registerClose }: { request: BuildViewerRequest; build: ViewerBuildValue | null; onClose: () => void; renderMap?: () => ReactNode; registerClose?: (close: (() => void) | null) => void }) {
  const items = request.items;
  const count = items.length;
  const [index, setIndex] = useState(() => Math.max(0, Math.min(count - 1, request.index)));
  const [altFrom, setAltFrom] = useState<{ el: HTMLElement; alt: string } | null>(null);
  const actions = useViewerActions(request, build);
  const describe = usePictureItems(request, build, false);

  return (
    <DesktopFrame
      count={count}
      index={index}
      onIndex={setIndex}
      onClose={onClose}
      registerClose={registerClose}
      returnTo={request.returnTo}
      title={VIEWER_COPY.title}
      labels={VIEWER_COPY}
      counter={count > 1 ? viewerCounter(index, count) : null}
      current={{ "data-viewer-item": items[index]?.kind === "map" ? "map" : "picture" }}
      renderSlide={(at) => {
        const item = items[at];
        return item.kind === "map" ? (
          <section aria-label={VIEWER_COPY.mapLabel} data-viewer-map="" style={MAP_CARD}>
            {renderMap?.()}
          </section>
        ) : (
          <div style={PICTURE_ROOM}>
            <Picture item={item} request={request} index={at} count={count} onAlt={(el, alt) => setAltFrom({ el, alt })} />
          </div>
        );
      }}
      over={<AltSheet alt={altFrom?.alt ?? null} returnTo={altFrom?.el ?? null} onClose={() => setAltFrom(null)} />}
    >
      <ViewerPanel index={index} count={count} describe={describe} actions={buildPanelActions(actions)} conversation={build?.renderComments?.({ sheet: false })} />
    </DesktopFrame>
  );
}

export default DesktopViewer;
