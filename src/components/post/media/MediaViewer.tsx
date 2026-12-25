// MediaViewer: a post's pictures full screen (CA-07 P7).
//
// On the build page and in the composer's Preview (MediaViewerProvider), pressing a picture, or Enter on it, opens it
// over everything: the whole original picture, contained (never the crop), a round Close at the top left, "2 / 4" at
// the top centre when there are several, round previous and next at the middle of each side (hidden at the ends), and
// the ALT badge at the bottom left when the picture has a description. Esc closes; Left and Right move; on a phone a
// sideways swipe moves and a swipe down closes. A video plays with its controls. Focus stays inside and goes back to the
// picture. A Gallery card is a link to the build, so it has no provider and no viewer.
//
// PV-01: a press opens the build's items rather than its own grid's. Where a `ViewerBuildProvider` gives a post its build's items
// (`viewerItemsOf`: every picture the post shows, then the Map), a grid opens them on the picture pressed, through
// `open({ build, items, index, srcByPath, returnTo })`. A grid with no build opens its own pictures as items with no Map and
// no actions (`requestOfPictures`). PV-06: every page opens it the same way. Below 768 the viewer draws the phone layout
// (`PhoneViewer`), from 768 the desktop layout (`DesktopViewer`).

import * as Dialog from "@radix-ui/react-dialog";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import type { MediaSrcMap } from "@/components/gallery/cardMedia";
import type { ViewerBuildItem } from "@/lib/post/viewerItems";
import type { RowEngagement } from "@/components/social/EngagementRow";
import { useIsPhone } from "@/components/shell/useMinWidth";

import { DesktopViewer } from "./DesktopViewer";
import { PhoneViewer } from "./PhoneViewer";
import type { BuildViewerRequest, OpenViewerRequest, ViewerBuild, ViewerItem } from "./viewerRequest";

export type { BuildViewerRequest, OpenViewerRequest, ViewerBuild, ViewerItem };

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
  /** PV-06: the items are pictures that belong to no build (a topic's) and only the build's Map joins them: a press opens them with no build. */
  joinsPictures?: boolean;
  /** PV-02: the build's counts and what this reader has done to it, live, for the viewer's actions. Absent: no action row. */
  engagement?: RowEngagement;
  /** PV-02: the build's rebuild count, for Rebuild's pill. */
  rebuildCount?: number;
  /** PV-03: draws the build's own Map, the last item. Absent: the Map's place stays empty. */
  renderMap?: (args: { phone: boolean }) => ReactNode;
  /** VW-01: who built it and the day it was posted ("2 Dec"), for the meta line. */
  maker?: { name: string; day: string | null };
  /** PV-04: the build's comments section, for the panel; `sheet`, for the phone's sheet (VW-01). */
  renderComments?: (how: { sheet: boolean }) => ReactNode;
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

export function MediaViewerProvider({ children, onOpened }: { children: ReactNode; /** PV-06: called as the viewer opens, so a card can start reading the rest of its build. */ onOpened?: () => void }) {
  const [request, setRequest] = useState<BuildViewerRequest | null>(null);
  const live = useViewerBuild();
  const open = useCallback(
    (next: OpenViewerRequest) => {
      setRequest(next);
      onOpened?.();
    },
    [onOpened],
  );
  const close = useCallback(() => setRequest(null), []);
  /* PV-06: a card opens the viewer at once from its own pictures; as its build's items arrive (later posts, the Map) they join the
     open request, which keeps its index (they only ever join at the end). */
  useEffect(() => {
    setRequest((was) => (was && live && (was.build ? live.build.id === was.build.id : live.joinsPictures) && live.items !== was.items && live.items.length >= was.items.length ? { ...was, items: live.items, srcByPath: live.srcByPath } : was));
  }, [live]);
  return (
    <ViewerContext.Provider value={open}>
      {children}
      <MediaViewer request={request} onClose={close} />
    </ViewerContext.Provider>
  );
}

export function MediaViewer({ request, onClose }: { request: BuildViewerRequest | null; onClose: () => void }) {
  const back = useRef<HTMLElement | null>(null);
  if (request) back.current = request.returnTo;
  const narrow = useIsPhone();
  const live = useViewerBuild();
  /* Below 768, or where a development link asked for it, the phone layout; from 768 the desktop layout, which fades out on Escape before it closes. */
  const phone = Boolean(request && (request.layout ? request.layout === "phone" : narrow));
  const desktop = Boolean(request) && !phone;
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
          style={{ position: "fixed", inset: 0, zIndex: 60, background: "transparent", outline: "none" }}
        >
          {request && phone ? (
            <PhoneViewer request={request} build={live} onClose={onClose} renderMap={live?.renderMap ? () => live.renderMap?.({ phone: true }) : undefined} />
          ) : request ? (
            <DesktopViewer request={request} build={live} onClose={onClose} registerClose={registerClose} renderMap={live?.renderMap ? () => live.renderMap?.({ phone: false }) : undefined} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default MediaViewer;
