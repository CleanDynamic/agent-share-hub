// MediaViewer: a post's pictures full screen (CA-07 P7).
//
// On the build page and in the composer's Preview (MediaViewerProvider), pressing a picture, or Enter on it, opens it
// over everything: the whole original picture, contained (never the crop), a round Close at the top left, "2 / 4" at
// the top centre when there are several, round previous and next at the middle of each side (hidden at the ends), and
// the ALT badge at the bottom left when the picture has a description. Esc closes; Left and Right move; on a phone a
// sideways swipe moves and a swipe down closes. A video plays with its controls. Focus stays inside and goes back to the
// picture. A Gallery card is a link to the build, so it has no provider and no viewer.
//
// PV-01: a press can open the build's items rather than its own grid's. Where a `ViewerBuildProvider` gives a post its
// build's items (`viewerItemsOf`: every picture the post shows, then the Map), a grid opens them on the picture pressed,
// through `open({ build, items, index, srcByPath, returnTo })`. The old grid request still works for every caller not
// yet moved (PV-06 moves the rest). A build's request draws the phone layout below 768 (PV-02, `PhoneViewer`) and the
// desktop layout from 768 (PV-04, `DesktopViewer`); a grid's own request still draws the body below.

import * as Dialog from "@radix-ui/react-dialog";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Glyph, type GlyphName } from "@/components/brand/Glyph";
import { stillFor, type MediaSrcMap } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import type { PostMediaAttrs } from "@/lib/build/thread";
import type { ViewerBuildItem } from "@/lib/post/viewerItems";
import type { RowEngagement } from "@/components/social/EngagementRow";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { FIGTREE } from "@/lib/theme/type";

import { AltSheet } from "./AltSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import { PICTURE_INK, PICTURE_SHADE, VIEWER_SCRIM } from "./shade";
import type { ViewerLayout } from "./viewerDev";
import { VIEWER_ROUND, VIEWER_SWIPE, VIEWER_SWIPE_CLOSE } from "./viewerRecipe";
import { DesktopViewer } from "./DesktopViewer";
import { PhoneViewer } from "./PhoneViewer";
import { drawnRequest, isBuildRequest, type BuildViewerRequest, type OpenViewerRequest, type ViewerBuild } from "./viewerRequest";

export const VIEWER_COPY = { close: "Close", previous: "Previous picture", next: "Next picture", title: "Pictures" } as const;

/** A swipe moves when it goes this far sideways; down this far, it closes. PV-00: the measures live in `viewerRecipe`. */
const SWIPE = VIEWER_SWIPE;
const ROUND = VIEWER_ROUND;

export interface ViewerItem {
  attrs: PostMediaAttrs;
  media: GalleryMedia | undefined;
}

export interface ViewerRequest {
  items: readonly ViewerItem[];
  index: number;
  srcByPath: MediaSrcMap;
  /** Where focus goes back to. */
  returnTo: HTMLElement | null;
  /** PV-00: the layout a development link asked for (`?viewer=`); absent, the window's width decides. */
  layout?: ViewerLayout;
}

export type { BuildViewerRequest, OpenViewerRequest, ViewerBuild } from "./viewerRequest";

const ViewerContext = createContext<((request: OpenViewerRequest) => void) | null>(null);

/** Opens the viewer, inside a MediaViewerProvider; null anywhere else. */
export function useMediaViewer(): ((request: OpenViewerRequest) => void) | null {
  return useContext(ViewerContext);
}

/** PV-01: the build a post belongs to and its items, for its grids to open on the picture pressed. */
export interface ViewerBuildValue {
  build: ViewerBuild;
  items: readonly ViewerBuildItem[];
  srcByPath: MediaSrcMap;
  /** PV-02: the build's counts and what this reader has done to it, live, for the viewer's actions. Absent: no action row. */
  engagement?: RowEngagement;
  /** PV-02: the build's rebuild count, for Rebuild's pill. */
  rebuildCount?: number;
  /** PV-03: draws the build's own Map, the last item. Absent: the Map's place stays empty. */
  renderMap?: (args: { phone: boolean }) => ReactNode;
  /** PV-04: the builder's byline, the first line of the desktop panel. */
  byline?: ReactNode;
  /** PV-04: the build's comments section, the foot of the desktop panel. */
  renderComments?: () => ReactNode;
}

const ViewerBuildContext = createContext<ViewerBuildValue | null>(null);

/** Gives the grids inside it their build's items. Absent, a grid opens its own pictures. */
export function ViewerBuildProvider({ value, children }: { value: ViewerBuildValue; children: ReactNode }) {
  return <ViewerBuildContext.Provider value={value}>{children}</ViewerBuildContext.Provider>;
}

/** The build's items, inside a ViewerBuildProvider; null anywhere else. */
export function useViewerBuild(): ViewerBuildValue | null {
  return useContext(ViewerBuildContext);
}

export function MediaViewerProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ViewerRequest | null>(null);
  /* PV-02: a build's own request, whole, for the layouts that draw its Map and actions (the phone's, PV-02). */
  const [build, setBuild] = useState<BuildViewerRequest | null>(null);
  const open = useCallback((next: OpenViewerRequest) => {
    setBuild(isBuildRequest(next) ? next : null);
    setRequest(drawnRequest(next));
  }, []);
  const close = useCallback(() => {
    setRequest(null);
    setBuild(null);
  }, []);
  return (
    <ViewerContext.Provider value={open}>
      {children}
      <MediaViewer request={request} build={build} onClose={close} />
    </ViewerContext.Provider>
  );
}

function RoundButton({ label, glyph, onPress, style }: { label: string; glyph: GlyphName; onPress: () => void; style: CSSProperties }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        onPress();
      }}
      style={{
        position: "absolute",
        width: ROUND,
        height: ROUND,
        padding: 0,
        boxSizing: "border-box",
        borderRadius: 999,
        border: 0,
        background: PICTURE_SHADE,
        color: PICTURE_INK,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        zIndex: 2,
        ...style,
      }}
    >
      <Glyph name={glyph} size={20} color="currentColor" />
    </button>
  );
}

export function MediaViewer({ request, build = null, onClose }: { request: ViewerRequest | null; build?: BuildViewerRequest | null; onClose: () => void }) {
  const back = useRef<HTMLElement | null>(null);
  if (request) back.current = request.returnTo;
  const narrow = useIsPhone();
  const live = useViewerBuild();
  /* PV-02: below 768, or where a development link asked for it, a build's request draws the phone layout. */
  const phone = Boolean(request && build && (build.layout ? build.layout === "phone" : narrow));
  /* PV-04: from 768 a build's request draws the desktop layout, which fades out on Escape before it closes. */
  const desktop = Boolean(request && build && !phone);
  const fade = useRef<(() => void) | null>(null);
  const registerClose = useCallback((close: (() => void) | null) => {
    fade.current = close;
  }, []);
  return (
    <Dialog.Root open={Boolean(request)} onOpenChange={(open) => (open ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          data-testid="media-viewer"
          data-viewer-layout={request?.layout}
          onEscapeKeyDown={(event) => {
            if (!desktop || !fade.current) return;
            event.preventDefault();
            fade.current();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            back.current?.focus();
          }}
          data-viewer-shape={phone ? "phone" : desktop ? "desktop" : undefined}
          style={{ position: "fixed", inset: 0, zIndex: 60, background: phone || desktop ? "transparent" : VIEWER_SCRIM, outline: "none" }}
        >
          {request && build && phone ? (
            <PhoneViewer request={build} build={live} onClose={onClose} renderMap={live?.renderMap ? () => live.renderMap?.({ phone: true }) : undefined} />
          ) : request && build ? (
            <DesktopViewer request={build} build={live} onClose={onClose} registerClose={registerClose} renderMap={live?.renderMap ? () => live.renderMap?.({ phone: false }) : undefined} />
          ) : request ? (
            <Body key={request.index} request={request} onClose={onClose} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Body({ request, onClose }: { request: ViewerRequest; onClose: () => void }) {
  const [index, setIndex] = useState(request.index);
  const [altFrom, setAltFrom] = useState<HTMLElement | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const count = request.items.length;
  const item = request.items[index];
  const kind = tileKind(item.media);
  const label = tileLabel(item.attrs.alt, kind, index, count);
  const still = useMemo(() => (item.media && (kind !== "video" || item.media.poster_path) ? stillFor(request.srcByPath, item.media) : null), [item, kind, request.srcByPath]);
  const video = kind === "video" && item.media ? (request.srcByPath.get(item.media.path) ?? null) : null;

  const go = (by: -1 | 1) => setIndex((at) => Math.max(0, Math.min(count - 1, at + by)));

  return (
    <div
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          go(1);
        }
      }}
      onPointerDown={(event) => {
        start.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const dx = event.clientX - from.x;
        const dy = event.clientY - from.y;
        if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        else if (dy > VIEWER_SWIPE_CLOSE && dy > Math.abs(dx)) onClose();
      }}
      style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", touchAction: "pan-y" }}
    >
      <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{VIEWER_COPY.title}</Dialog.Title>
      {video ? (
        <video src={video} poster={still ?? undefined} controls autoPlay playsInline aria-label={label} data-viewer-media="" style={{ maxWidth: "100vw", maxHeight: "100dvh", objectFit: "contain", display: "block" }} />
      ) : still ? (
        // The whole original, contained: never the crop.
        <img src={still} alt={label} data-viewer-media="" style={{ maxWidth: "100vw", maxHeight: "100dvh", objectFit: "contain", display: "block" }} />
      ) : (
        <span role="img" aria-label={label} data-viewer-media="" />
      )}
      <Dialog.Close asChild>
        <button
          type="button"
          aria-label={VIEWER_COPY.close}
          title={VIEWER_COPY.close}
          style={{ position: "absolute", top: 16, left: 16, width: ROUND, height: ROUND, padding: 0, borderRadius: 999, border: 0, background: PICTURE_SHADE, color: PICTURE_INK, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 2 }}
        >
          <Glyph name="x" size={20} color="currentColor" />
        </button>
      </Dialog.Close>
      {count > 1 ? (
        <span data-viewer-count="" style={{ position: "absolute", top: 28, left: "50%", transform: "translateX(-50%)", fontFamily: FIGTREE, fontSize: 14, fontWeight: 500, color: PICTURE_INK, fontVariantNumeric: "tabular-nums" }}>
          {`${index + 1} / ${count}`}
        </span>
      ) : null}
      {index > 0 ? <RoundButton label={VIEWER_COPY.previous} glyph="chevl" onPress={() => go(-1)} style={{ left: 16, top: "50%", marginTop: -ROUND / 2 }} /> : null}
      {index < count - 1 ? <RoundButton label={VIEWER_COPY.next} glyph="chev" onPress={() => go(1)} style={{ right: 16, top: "50%", marginTop: -ROUND / 2 }} /> : null}
      {item.attrs.alt.trim() ? (
        <button
          type="button"
          aria-label="Image description"
          data-badge="alt"
          onClick={(event) => {
            event.stopPropagation();
            setAltFrom(event.currentTarget);
          }}
          style={{ ...badgeStyle, position: "absolute", left: 16, bottom: 24, cursor: "pointer", zIndex: 2 }}
        >
          ALT
        </button>
      ) : null}
      <AltSheet alt={altFrom ? item.attrs.alt : null} returnTo={altFrom} onClose={() => setAltFrom(null)} />
    </div>
  );
}

export default MediaViewer;
