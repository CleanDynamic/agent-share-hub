// PhoneViewer: the picture viewer below 768 (PV-02). The reference is design/reference/picture-viewer/ (phone film, pictures
// `phone-*.jpg`, README Phone section). X's media viewer on a phone is the model.
//
// The scrim, the round Close at 16, 16 and a vertical track of items, one screen each. A picture is contained and centred on the
// whole screen with its ALT badge. The track follows the finger, snaps one item per swipe and settles in the composer's easing;
// Up and Down move it from the keyboard. From the bottom up each item draws, 20 in from each side: the site's comment box, the
// pill row (Comment, Rebuild, Like, Save, Share), the picture's step line and its caption, three lines until it is opened. There
// is no byline: one picture was opened, not the build. Past the last item the track gives a little and settles; a swipe down
// from any item closes, and focus goes back to the picture pressed. The scrim, the track and Close are `PhoneFrame`'s, shared with
// the step viewer.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { stillFor } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import { PostBody, StepLine } from "@/components/post/PostBody";
import { postType } from "@/components/post/postType";
import type { ViewerBuildItem, ViewerPictureItem } from "@/lib/post/viewerItems";
import { STANDARD } from "@/lib/theme/motion";

import { AltSheet } from "./AltSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import { PhoneFrame } from "./PhoneFrame";
import { PICTURE_INK, PICTURE_SHADE } from "./shade";
import { CommentBox, Pill, PillGroup } from "./viewerControls";
import { ms, noMotion } from "./viewerMotion";
import { VIEWER_ALT_INSET, VIEWER_PHONE, VIEWER_TIMING } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";
import type { ViewerBuildValue } from "./MediaViewer";
import { VIEWER_COPY } from "./viewerCopy";
import { useViewerActions, type ViewerActions } from "./useViewerActions";

export const PHONE_VIEWER_COPY = VIEWER_COPY;

const P = VIEWER_PHONE;

/** PV-04: the actions are shared with the desktop layout (`useViewerActions`). */
export type PhoneActions = ViewerActions;


/* ── The pill row ── */

function PillRow({ actions, onComment }: { actions: PhoneActions; onComment: () => void }) {
  return (
    <PillGroup>
      <Pill label={PHONE_VIEWER_COPY.comment} icon="reply" count={actions.commentCount} noun={VIEWER_COPY.nouns.comment} onPress={onComment} testId="viewer-comment" />
      <Pill label={PHONE_VIEWER_COPY.rebuild} icon="rebuild" count={actions.rebuildCount} noun={VIEWER_COPY.nouns.rebuild} onPress={actions.onRebuild} testId="viewer-rebuild" />
      <Pill label={actions.liked ? PHONE_VIEWER_COPY.unlike : PHONE_VIEWER_COPY.like} icon={actions.liked ? "heartf" : "heart"} count={actions.likes} noun={VIEWER_COPY.nouns.like} pressed={actions.liked} onPress={actions.onLike} testId="viewer-like" />
      <Pill round label={actions.saved ? PHONE_VIEWER_COPY.unsave : PHONE_VIEWER_COPY.save} icon={actions.saved ? "savef" : "save"} pressed={actions.saved} onPress={actions.onSave} testId="viewer-save" />
      <Pill round label={PHONE_VIEWER_COPY.share} icon="share" onPress={actions.onShare} testId="viewer-share" />
    </PillGroup>
  );
}

/* ── The caption ──────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The post's words in the caption's type: 16 on 22 at 600, in the picture ink. */
const CAPTION_SCALE = (() => {
  const base = postType(true);
  const caption: CSSProperties = { fontSize: P.captionSize, lineHeight: `${P.captionLine}px`, fontWeight: P.captionWeight, color: PICTURE_INK, letterSpacing: 0 };
  return { ...base, title: { ...base.title, ...caption }, heading: { ...base.heading, ...caption }, body: { ...base.body, ...caption }, small: { ...base.small, ...caption } };
})();

function Caption({ item, open, onToggle, mounted }: { item: ViewerPictureItem | { caption: ViewerPictureItem["caption"] }; open: boolean; onToggle: () => void; mounted: boolean }) {
  const inner = useRef<HTMLDivElement | null>(null);
  const [natural, setNatural] = useState(0);
  const [clamped, setClamped] = useState(false);
  const [scrolls, setScrolls] = useState(false);
  const closedHeight = P.captionLines * P.captionLine;
  const limit = typeof window === "undefined" ? 400 : Math.round(window.innerHeight * P.captionOpenMax);

  // Measured once with nothing cut, then cut to its lines.
  useLayoutEffect(() => {
    if (inner.current) setNatural(inner.current.scrollHeight);
    setClamped(true);
  }, [item]);

  // Opening lifts the cut at once; closing cuts again when the height has settled.
  useEffect(() => {
    if (open) {
      setClamped(false);
      const wait = window.setTimeout(() => setScrolls(natural > limit), ms(VIEWER_TIMING.caption));
      return () => window.clearTimeout(wait);
    }
    setScrolls(false);
    const wait = window.setTimeout(() => setClamped(true), ms(VIEWER_TIMING.caption));
    return () => window.clearTimeout(wait);
  }, [open, natural, limit]);

  if (item.caption.length === 0) return null;
  const fits = natural > 0 && natural <= closedHeight;
  const height = natural === 0 ? undefined : open ? Math.min(natural, limit) : Math.min(natural, closedHeight);
  const toggle = (event: { target: EventTarget | null }) => {
    if ((event.target as HTMLElement | null)?.closest("a, [role='link'], button")) return;
    if (!fits) onToggle();
  };
  return (
    <div
      role="button"
      tabIndex={mounted ? 0 : -1}
      aria-expanded={open}
      aria-label={open ? PHONE_VIEWER_COPY.closeCaption : PHONE_VIEWER_COPY.openCaption}
      data-viewer-caption=""
      data-viewer-scroll={scrolls ? "" : undefined}
      onClick={toggle}
      onKeyDown={(event: ReactKeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (!fits) onToggle();
        }
      }}
      style={{ height, overflowY: scrolls ? "auto" : "hidden", transition: noMotion() ? "none" : `height ${VIEWER_TIMING.caption}ms ${STANDARD}`, cursor: fits ? "default" : "pointer", touchAction: scrolls ? "pan-y" : undefined, outline: "none" }}
    >
      <div ref={inner} style={clamped ? { display: "-webkit-box", WebkitLineClamp: P.captionLines, WebkitBoxOrient: "vertical", overflow: "hidden" } : undefined}>
        <PostBody post={{ content: item.caption }} mediaById={EMPTY_MEDIA} srcByPath={EMPTY_SRC} phone scale={CAPTION_SCALE} />
      </div>
    </div>
  );
}

const EMPTY_MEDIA: ReadonlyMap<string, GalleryMedia> = new Map();
const EMPTY_SRC = new Map<string, string>();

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

function Item({ item, index, count, current, request, build, actions, captionOpen, onCaption, onAlt, stage, mapStage }: { item: ViewerBuildItem; index: number; count: number; current: boolean; request: BuildViewerRequest; build: ViewerBuildValue | null; actions: PhoneActions | null; captionOpen: boolean; onCaption: () => void; onAlt: (from: HTMLElement, alt: string) => void; stage: ReactNode; mapStage: boolean }) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const setBox = useCallback((el: HTMLTextAreaElement | null) => {
    box.current = el;
  }, []);
  const block = useRef<HTMLDivElement | null>(null);
  const picture = useRef<HTMLElement | null>(null);
  const [shaded, setShaded] = useState(true);

  // Where the picture reaches under the block, the block sits on the shade to the screen's bottom.
  const measure = useCallback(() => {
    const under = block.current?.getBoundingClientRect();
    const over = picture.current?.getBoundingClientRect();
    if (!under || !over || (over.width === 0 && over.height === 0)) return;
    setShaded(over.bottom > under.top);
  }, []);
  useLayoutEffect(() => {
    measure();
    if (typeof ResizeObserver === "undefined" || !block.current) return;
    const watch = new ResizeObserver(measure);
    watch.observe(block.current);
    return () => watch.disconnect();
  }, [measure, captionOpen]);

  const head = item.kind === "map" ? item.head : null;
  const caption = item.kind === "map" ? (head ? [{ type: "paragraph" as const, content: [{ type: "text" as const, text: head }] }] : []) : item.caption;
  const step = item.kind === "map" ? null : item.step;
  const label = item.kind === "map" ? PHONE_VIEWER_COPY.mapLabel : tileLabel(item.attrs.alt, tileKind(item.media), index, count);

  return (
    <section
      aria-label={label}
      data-viewer-item={item.kind === "map" ? "map" : "picture"}
      data-viewer-index={index}
      inert={!current}
      style={{ position: "relative", height: `${100 / count}%`, overflow: "hidden" }}
    >
      <div
        data-viewer-stage=""
        onLoadCapture={measure}
        style={mapStage ? { position: "absolute", top: P.pictureRoom, bottom: 0, left: P.mapSide, right: P.mapSide } : { position: "absolute", inset: `${P.pictureRoom}px 0`, display: "flex", alignItems: "center", justifyContent: "center" }}
      >
        <PictureRef refTo={picture} render={stage} onAlt={onAlt} item={item} fill={mapStage} />
      </div>
      <div
        ref={block}
        data-viewer-block=""
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, boxSizing: "border-box", padding: `${P.captionAbove}px ${P.side}px ${P.commentBottom}px`, display: "flex", flexDirection: "column", background: shaded ? PICTURE_SHADE : "transparent", color: PICTURE_INK, zIndex: 1 }}
      >
        <Caption item={{ caption }} open={captionOpen && current} onToggle={onCaption} mounted={current} />
        {step ? (
          <div style={{ marginTop: caption.length > 0 ? P.captionAbove : 0 }} onClickCapture={(event) => event.stopPropagation()}>
            <StepLine step={step} phone={false} ink={PICTURE_INK} />
          </div>
        ) : null}
        {actions ? (
          <div style={{ marginTop: step ? P.stepAbove : caption.length > 0 ? P.captionAbove : 0 }}>
            <PillRow actions={actions} onComment={() => (actions.onComment() ? box.current?.focus() : undefined)} />
          </div>
        ) : null}
        {request.build ? (
          <div style={{ marginTop: P.actionsAbove }}>
            <CommentBox build={request.build} boxRef={setBox} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** The item's picture area: hands its element up for the shade's measure. */
function PictureRef({ refTo, render, onAlt, item, fill }: { refTo: React.MutableRefObject<HTMLElement | null>; render: ReactNode; onAlt: (from: HTMLElement, alt: string) => void; item: ViewerBuildItem; fill: boolean }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    refTo.current = (wrap.current?.querySelector("[data-viewer-media]") as HTMLElement | null) ?? wrap.current;
  });
  const alt = item.kind === "map" ? "" : item.attrs.alt;
  return (
    <div ref={wrap} data-viewer-picture="" style={fill ? { position: "relative", width: "100%", height: "100%" } : { position: "relative", display: "flex", maxWidth: "100%", maxHeight: "100%" }}>
      {render}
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
  const [captionOpen, setCaptionOpen] = useState(false);
  const [altFrom, setAltFrom] = useState<{ el: HTMLElement; alt: string } | null>(null);
  /* The build's actions, each through the hook the build page uses. */
  const actions = useViewerActions(request, build);

  return (
    <PhoneFrame
      count={count}
      index={index}
      onIndex={(next) => {
        setCaptionOpen(false);
        setIndex(next);
      }}
      onClose={onClose}
      returnTo={request.returnTo}
      title={PHONE_VIEWER_COPY.title}
      closeLabel={PHONE_VIEWER_COPY.close}
      current={{ "data-viewer-item": items[index]?.kind === "map" ? "map" : "picture" }}
      over={<AltSheet alt={altFrom?.alt ?? null} returnTo={altFrom?.el ?? null} onClose={() => setAltFrom(null)} />}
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
              build={build}
              actions={actions}
              captionOpen={captionOpen}
              onCaption={() => setCaptionOpen((was) => !was)}
              onAlt={(el, alt) => setAltFrom({ el, alt })}
              mapStage={item.kind === "map"}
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
  const fit: CSSProperties = { maxWidth: "100vw", maxHeight: `calc(100dvh - ${2 * P.pictureRoom}px)`, objectFit: "contain", display: "block" };
  if (video) return <video src={video} poster={still ?? undefined} controls playsInline aria-label={label} data-viewer-media="" style={fit} />;
  if (still) return <img src={still} alt={label} draggable={false} data-viewer-media="" style={fit} />;
  return <span role="img" aria-label={label} data-viewer-media="" />;
}

export default PhoneViewer;
