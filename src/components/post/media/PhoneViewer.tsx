// PhoneViewer: the picture viewer below 768 (PV-02). The reference is design/reference/picture-viewer/ (phone film, pictures
// `phone-*.jpg`, README Phone section). X's media viewer on a phone is the model.
//
// The scrim, the round Close at 16, 16 and a vertical track of items, one screen each. The track follows the finger, snaps one item
// per swipe and settles in the composer's easing; Up and Down move it from the keyboard. A picture is contained and centred in the
// room between Close and its block, with its ALT badge. The block is the one block of every viewer (`ViewerBlock`, VW-01): the step
// the picture comes from, the build's title, the builder and the day, two lines of the caption, four pills, and the comment box at the
// foot; the build's comments open in a sheet. The Map fills the screen under Close, and its block stands over it on the shade. Past
// the last item the track gives a little and settles; a swipe down from any item closes, and focus goes back to the picture pressed.
// The scrim, the track and Close are `PhoneFrame`'s, shared with the step viewer.

import { useCallback, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { stillFor } from "@/components/gallery/cardMedia";
import type { ViewerBuildItem, ViewerPictureItem } from "@/lib/post/viewerItems";

import { AltSheet } from "./AltSheet";
import { ConversationSheet } from "./ConversationSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import type { ViewerBuildValue } from "./MediaViewer";
import { PhoneFrame } from "./PhoneFrame";
import { usePictureItems } from "./pictureItems";
import { buildPills, useViewerActions, type ViewerActions } from "./useViewerActions";
import { ViewerBlock } from "./ViewerBlock";
import { VIEWER_COPY } from "./viewerCopy";
import type { ViewerItemDescription } from "./viewerItem";
import { BLOCK, VIEWER_ALT_INSET, VIEWER_PHONE } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";

const P = VIEWER_PHONE;

/* ── The Map's touch ──────────────────────────────────────────────────────────────────────────────────────────────── */

interface MapView {
  s: number;
  x: number;
  y: number;
}
const REST: MapView = { s: 1, x: 0, y: 0 };

/**
 * The Map at the screen's width, which can be pinched and panned. At rest a vertical swipe belongs to the track, as on a
 * picture; a second finger zooms the Map (`claim` takes the first finger's swipe back from the track), and while it is zoomed
 * one finger pans it. Taps and double taps go through to the Map's own tiles.
 */
export function MapTouch({ children, onClaim }: { children: ReactNode; onClaim: () => void }) {
  const [view, setView] = useState<MapView>(REST);
  const root = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; at: MapView; cx: number; cy: number } | null>(null);

  const clamp = (next: MapView): MapView => {
    const box = root.current?.getBoundingClientRect();
    const height = content.current?.offsetHeight ?? 0;
    const width = box?.width ?? 0;
    const s = Math.max(1, Math.min(P.mapZoomMax, next.s));
    const minX = Math.min(0, width - width * s);
    const minY = Math.min(0, (box?.height ?? 0) - height * s);
    return { s, x: Math.max(minX, Math.min(0, next.x)), y: Math.max(minY, Math.min(0, next.y)) };
  };
  const two = () => {
    const [a, b] = [...pointers.current.values()];
    return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  };

  const down = (event: ReactPointerEvent) => {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      onClaim();
      const box = root.current?.getBoundingClientRect();
      const mid = two();
      pinch.current = { distance: mid.distance, at: view, cx: mid.cx - (box?.left ?? 0), cy: mid.cy - (box?.top ?? 0) };
      event.stopPropagation();
    } else if (view.s > 1) {
      onClaim();
      event.stopPropagation();
    }
  };
  const move = (event: ReactPointerEvent) => {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const from = pinch.current;
      const s = (from.at.s * two().distance) / from.distance;
      const ratio = Math.max(1, Math.min(P.mapZoomMax, s)) / from.at.s;
      setView(clamp({ s: from.at.s * ratio, x: from.cx - (from.cx - from.at.x) * ratio, y: from.cy - (from.cy - from.at.y) * ratio }));
      event.stopPropagation();
    } else if (view.s > 1) {
      setView((was) => clamp({ ...was, x: was.x + event.clientX - before.x, y: was.y + event.clientY - before.y }));
      event.stopPropagation();
    }
  };
  const up = (event: ReactPointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (view.s > 1) event.stopPropagation();
    if (pointers.current.size === 0 && view.s < P.mapRest) setView(REST);
  };

  return (
    <div
      ref={root}
      data-viewer-media=""
      data-viewer-map=""
      data-zoom={view.s}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", touchAction: "none" }}
    >
      <div ref={content} style={{ transformOrigin: "0 0", transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, width: "100%" }}>
        {children}
      </div>
    </div>
  );
}

/* ── One item ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The room of a picture, which its size is read from (`cqw`, `cqh`). */
const ROOM: CSSProperties = { flex: "1 1 0", minHeight: 0, containerType: "size", display: "flex", alignItems: "center", justifyContent: "center" };
const MAP_ROOM: CSSProperties = { position: "absolute", top: P.pictureRoom, bottom: 0, left: P.mapSide, right: P.mapSide };

function Item({ item, index, count, current, request, describe, actions, onSheet, onAlt, stage }: { item: ViewerBuildItem; index: number; count: number; current: boolean; request: BuildViewerRequest; describe: (at: number) => ViewerItemDescription; actions: ViewerActions | null; /** Opens the comments; absent until the viewer has them. */ onSheet: ((from: HTMLElement) => void) | null; onAlt: (from: HTMLElement, alt: string) => void; stage: ReactNode }) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const setBox = useCallback((el: HTMLTextAreaElement | null) => {
    box.current = el;
  }, []);
  const map = item.kind === "map";
  const onComment = onSheet ?? (() => (actions?.onComment() ? box.current?.focus() : undefined));
  return (
    <section
      aria-label={item.kind === "map" ? VIEWER_COPY.mapLabel : tileLabel(item.attrs.alt, tileKind(item.media), index, count)}
      data-viewer-item={map ? "map" : "picture"}
      data-viewer-index={index}
      inert={!current}
      style={{ position: "relative", height: `${100 / count}%`, boxSizing: "border-box", paddingTop: BLOCK.itemTop, display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <div data-viewer-stage="" style={map ? MAP_ROOM : ROOM}>
        <PictureArea onAlt={onAlt} item={item}>
          {stage}
        </PictureArea>
      </div>
      <ViewerBlock item={describe(index)} pills={buildPills(actions, onComment)} box={request.build ? { build: request.build, boxRef: setBox } : null} current={current} over={map} />
    </section>
  );
}

/** The item, with its ALT badge. */
function PictureArea({ onAlt, item, children }: { onAlt: (from: HTMLElement, alt: string) => void; item: ViewerBuildItem; children: ReactNode }) {
  const alt = item.kind === "map" ? "" : item.attrs.alt;
  return (
    <div data-viewer-picture="" style={item.kind === "map" ? { position: "relative", width: "100%", height: "100%" } : { position: "relative", display: "flex", maxWidth: "100%", maxHeight: "100%" }}>
      {children}
      {alt.trim() ? (
        <button
          type="button"
          aria-label={VIEWER_COPY.imageDescription}
          data-badge="alt"
          onClick={(event) => {
            event.stopPropagation();
            onAlt(event.currentTarget, alt);
          }}
          style={{ ...badgeStyle, position: "absolute", left: VIEWER_ALT_INSET, top: VIEWER_ALT_INSET, cursor: "pointer", zIndex: 2 }}
        >
          ALT
        </button>
      ) : null}
    </div>
  );
}

/* ── The viewer ───────────────────────────────────────────────────────────────────────────────────────────────────── */

export function PhoneViewer({ request, build, onClose, renderMap }: { request: BuildViewerRequest; build: ViewerBuildValue | null; onClose: () => void; renderMap?: (item: ViewerBuildItem) => ReactNode }) {
  const items = request.items;
  const count = items.length;
  const [index, setIndex] = useState(() => Math.max(0, Math.min(count - 1, request.index)));
  const [altFrom, setAltFrom] = useState<{ el: HTMLElement; alt: string } | null>(null);
  /* The build's actions, each through the hook the build page uses. */
  const actions = useViewerActions(request, build);
  const describe = usePictureItems(request, build, true);
  /** The comments' sheet, and the pill that opened it. */
  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const comments = build?.renderComments;

  return (
    <PhoneFrame
      count={count}
      index={index}
      onIndex={setIndex}
      onClose={onClose}
      returnTo={request.returnTo}
      title={VIEWER_COPY.title}
      closeLabel={VIEWER_COPY.close}
      current={{ "data-viewer-item": items[index]?.kind === "map" ? "map" : "picture" }}
      over={
        <>
          <AltSheet alt={altFrom?.alt ?? null} returnTo={altFrom?.el ?? null} onClose={() => setAltFrom(null)} />
          {sheet && comments ? (
            <ConversationSheet title={request.build?.title || VIEWER_COPY.title} focusBox onClose={() => setSheet(null)} returnTo={sheet}>
              {comments({ sheet: true })}
            </ConversationSheet>
          ) : null}
        </>
      }
    >
      {(claim) => (
        <>
          {items.map((item, at) => (
            <Item
              key={at}
              item={item}
              index={at}
              count={count}
              current={at === index}
              request={request}
              describe={describe}
              actions={actions}
              onSheet={comments ? setSheet : null}
              onAlt={(el, alt) => setAltFrom({ el, alt })}
              stage={item.kind === "map" ? <MapTouch onClaim={claim}>{renderMap?.(item)}</MapTouch> : <Media item={item} request={request} index={at} count={count} />}
            />
          ))}
        </>
      )}
    </PhoneFrame>
  );
}

/** One picture or video, the whole original, contained: never the crop. */
function Media({ item, request, index, count }: { item: ViewerPictureItem; request: BuildViewerRequest; index: number; count: number }) {
  const kind = tileKind(item.media);
  const label = tileLabel(item.attrs.alt, kind, index, count);
  const still = useMemo(() => (item.media && (kind !== "video" || item.media.poster_path) ? stillFor(request.srcByPath, item.media) : null), [item, kind, request.srcByPath]);
  const video = kind === "video" && item.media ? (request.srcByPath.get(item.media.path) ?? null) : null;
  const fit: CSSProperties = { maxWidth: "100cqw", maxHeight: "100cqh", objectFit: "contain", display: "block" };
  if (video) return <video src={video} poster={still ?? undefined} controls playsInline aria-label={label} data-viewer-media="" style={fit} />;
  if (still) return <img src={still} alt={label} draggable={false} data-viewer-media="" style={fit} />;
  return <span role="img" aria-label={label} data-viewer-media="" />;
}

export default PhoneViewer;
