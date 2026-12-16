// PhoneViewer: the picture viewer below 768 (PV-02). The reference is design/reference/picture-viewer/ (phone film, pictures
// `phone-*.jpg`, README Phone section). X's media viewer on a phone is the model.
//
// The scrim, the round Close at 16, 16 and a vertical track of items, one screen each. A picture is contained and centred on the
// whole screen with its ALT badge. The track follows the finger, snaps one item per swipe and settles in the composer's easing;
// Up and Down move it from the keyboard. From the bottom up each item draws, 20 in from each side: the site's comment box, the
// pill row (Comment, Rebuild, Like, Save, Share), the picture's step line and its caption, three lines until it is opened. There
// is no byline: one picture was opened, not the build. Past the last item the track gives a little and settles; a swipe down
// from any item closes, and focus goes back to the picture pressed.

import * as Dialog from "@radix-ui/react-dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Glyph } from "@/components/brand/Glyph";
import { MobileIcon } from "@/components/brand/MobileIcon";
import type { MobileIconName } from "@/components/brand/mobileIcons";
import { stillFor } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import { PostBody, StepLine } from "@/components/post/PostBody";
import { postType } from "@/components/post/postType";
import { TextBox } from "@/components/social/commentControls";
import { useBuildLike } from "@/components/social/useBuildLike";
import { useSaveAndShare } from "@/components/social/useSaveAndShare";
import { useAuth } from "@/contexts/AuthContext";
import { appendComment, bumpPartCount } from "@/hooks/useBuildComments";
import { updateEngagement } from "@/hooks/useEngagement";
import { signInButton } from "@/lib/copy/copy";
import { isPermissionError } from "@/lib/errors/permission";
import type { ViewerBuildItem, ViewerPictureItem } from "@/lib/post/viewerItems";
import { addComment } from "@/lib/social";
import { buttonStyle } from "@/lib/theme/controls";
import { prefersReducedMotion, STANDARD } from "@/lib/theme/motion";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { AltSheet } from "./AltSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import { PICTURE_INK, PICTURE_SHADE, VIEWER_SCRIM } from "./shade";
import { VIEWER_ALT_INSET, VIEWER_CLOSE_INSET, VIEWER_PHONE, VIEWER_ROUND, VIEWER_SWIPE, VIEWER_SWIPE_CLOSE, VIEWER_TIMING } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";
import type { ViewerBuildValue } from "./MediaViewer";

export const PHONE_VIEWER_COPY = {
  title: "Pictures",
  close: "Close",
  comment: "Comment",
  rebuild: "Rebuild",
  like: "Like",
  unlike: "Unlike",
  save: "Save",
  unsave: "Unsave",
  share: "Share",
  commentBox: "Add a comment",
  post: "Post",
  openCaption: "Show the whole caption",
  closeCaption: "Show less of the caption",
  mapLabel: "The build's Map",
} as const;

const P = VIEWER_PHONE;

/** What each item needs of the build's actions: one set for the whole viewer, so a press is the same on every item. */
export interface PhoneActions {
  commentCount: number | null;
  rebuildCount: number;
  likes: number | null;
  liked: boolean;
  saved: boolean;
  onComment: () => boolean;
  onRebuild: () => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
}

const noMotion = () => prefersReducedMotion();
const ms = (n: number) => (noMotion() ? 0 : n);

/* ── The comment box ──────────────────────────────────────────────────────────────────────────────────────────────── */

/** The site's own comment box (`Comments`' text box, its Post button and its refusals), posting to the build's comments. */
function CommentBox({ build, boxRef }: { build: { id: string; slug: string }; boxRef: (el: HTMLTextAreaElement | null) => void }) {
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const own = useRef<HTMLTextAreaElement | null>(null);
  if (!isLoggedIn) {
    return (
      <Link
        to={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}#comments`)}`}
        data-viewer-comment-box=""
        style={{ ...buttonStyle("link"), color: PICTURE_INK, display: "inline-flex", alignItems: "center", minHeight: 44, fontFamily: FIGTREE, fontSize: 15 }}
      >
        {signInButton("comment")}
      </Link>
    );
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const comment = await addComment({ buildId: build.id, body: text });
      appendComment(queryClient, build.id, comment);
      if (!comment.isHidden) updateEngagement(queryClient, build.id, { comments: 1 });
      bumpPartCount(queryClient, build.id, comment, 1);
      setText("");
    } catch (error) {
      toast(isPermissionError(error) ? "You don't have access to this." : "Couldn't post that. Try again.");
    } finally {
      setSending(false);
    }
  };
  return (
    <form onSubmit={submit} data-viewer-comment-box="" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
      <TextBox
        boxRef={own}
        label={PHONE_VIEWER_COPY.commentBox}
        value={text}
        onChange={setText}
        placeholder={PHONE_VIEWER_COPY.commentBox}
        rows={1}
      />
      <RefHook box={own} to={boxRef} />
      <button type="submit" disabled={!text.trim() || sending} style={{ ...buttonStyle("secondary"), minHeight: 44, flexShrink: 0 }}>
        {PHONE_VIEWER_COPY.post}
      </button>
    </form>
  );
}

/** Hands the box's element up, so the item's Comment pill can focus it. */
function RefHook({ box, to }: { box: React.MutableRefObject<HTMLTextAreaElement | null>; to: (el: HTMLTextAreaElement | null) => void }) {
  useEffect(() => {
    to(box.current);
    return () => to(null);
  }, [box, to]);
  return null;
}

/* ── The pill row ─────────────────────────────────────────────────────────────────────────────────────────────────── */

const pillBase: CSSProperties = {
  appearance: "none",
  border: 0,
  margin: 0,
  padding: 0,
  height: P.pillHeight,
  borderRadius: 999,
  background: t.control,
  color: t.text,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  cursor: "pointer",
  fontFamily: FIGTREE,
  fontSize: P.countSize,
  fontWeight: P.countWeight,
};

function Pill({ label, icon, count, noun, pressed, onPress, round = false, testId }: { label: string; icon: MobileIconName; count?: number | null; noun?: readonly [string, string]; pressed?: boolean; onPress: () => void; round?: boolean; testId: string }) {
  const shown = typeof count === "number" && count > 0 ? count : null;
  const name = shown !== null && noun ? `${label}, ${shown} ${shown === 1 ? noun[0] : noun[1]}` : label;
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={pressed}
      data-testid={testId}
      onClick={onPress}
      style={{ ...pillBase, ...(round ? { width: P.pillHeight, flex: "none" } : { flex: "1 1 0", minWidth: 0 }), color: pressed ? t.action : t.text }}
    >
      <MobileIcon name={icon} size={P.icon} />
      {shown !== null ? <span style={{ fontVariantNumeric: "tabular-nums" }}>{shown}</span> : null}
    </button>
  );
}

function PillRow({ actions, onComment }: { actions: PhoneActions; onComment: () => void }) {
  return (
    <div role="group" aria-label="Actions" data-viewer-actions="" style={{ display: "flex", alignItems: "center", gap: P.pillGap }}>
      <Pill label={PHONE_VIEWER_COPY.comment} icon="reply" count={actions.commentCount} noun={["comment", "comments"]} onPress={onComment} testId="viewer-comment" />
      <Pill label={PHONE_VIEWER_COPY.rebuild} icon="rebuild" count={actions.rebuildCount} noun={["rebuild", "rebuilds"]} onPress={actions.onRebuild} testId="viewer-rebuild" />
      <Pill label={actions.liked ? PHONE_VIEWER_COPY.unlike : PHONE_VIEWER_COPY.like} icon={actions.liked ? "heartf" : "heart"} count={actions.likes} noun={["like", "likes"]} pressed={actions.liked} onPress={actions.onLike} testId="viewer-like" />
      <Pill round label={actions.saved ? PHONE_VIEWER_COPY.unsave : PHONE_VIEWER_COPY.save} icon={actions.saved ? "savef" : "save"} pressed={actions.saved} onPress={actions.onSave} testId="viewer-save" />
      <Pill round label={PHONE_VIEWER_COPY.share} icon="share" onPress={actions.onShare} testId="viewer-share" />
    </div>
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
        <div style={{ marginTop: P.actionsAbove }}>
          <CommentBox build={request.build} boxRef={setBox} />
        </div>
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
          aria-label="Image description"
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
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const items = request.items;
  const count = items.length;
  const [index, setIndex] = useState(() => Math.max(0, Math.min(count - 1, request.index)));
  const [captionOpen, setCaptionOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const [altFrom, setAltFrom] = useState<{ el: HTMLElement; alt: string } | null>(null);
  const press = useRef<{ x: number; y: number; axis: "x" | "y" | null } | null>(null);
  const scrim = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);

  /* The build's actions, each through the hook the build page uses. */
  const live = build?.engagement ?? null;
  const own = { id: request.build.id, slug: request.build.slug, title: request.build.title };
  const saveShare = useSaveAndShare(own, live?.saved ?? false);
  const like = useBuildLike(own, live?.counts ?? null, live?.liked ?? false, saveShare.signIn, saveShare.refused);
  const actions = useMemo<PhoneActions | null>(
    () =>
      live
        ? {
            commentCount: live.counts?.comments ?? null,
            rebuildCount: build?.rebuildCount ?? 0,
            likes: like.likes,
            liked: like.liked,
            saved: saveShare.saved,
            onComment: () => {
              if (!isLoggedIn) {
                saveShare.signIn();
                return false;
              }
              return true;
            },
            onRebuild: () => navigate(isLoggedIn ? `/rebuild/${request.build.slug}` : `/login?redirect=${encodeURIComponent(`/rebuild/${request.build.slug}`)}`),
            onLike: () => void like.toggleLike(),
            onSave: () => void saveShare.toggleSave(),
            onShare: () => void saveShare.share(),
          }
        : null,
    // The hooks' own functions change each render; what they show is what this depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live, build?.rebuildCount, like.likes, like.liked, saveShare.saved, isLoggedIn, request.build.slug, location.key],
  );

  /* Opening: the scrim fades in, and the picture grows from its place on the page to its place here. */
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (noMotion()) return;
    const root = track.current?.querySelector<HTMLElement>(`[data-viewer-index="${index}"] [data-viewer-media]`);
    scrim.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: VIEWER_TIMING.open, easing: STANDARD });
    const from = request.returnTo?.getBoundingClientRect();
    const to = root?.getBoundingClientRect();
    if (!root || !from || !to || to.width === 0 || from.width === 0) return;
    const scale = from.width / to.width;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    root.animate?.([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: "none" }], { duration: VIEWER_TIMING.open, easing: STANDARD });
    // Once, as the viewer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = useCallback(
    (by: -1 | 1) => {
      setCaptionOpen(false);
      setIndex((at) => Math.max(0, Math.min(count - 1, at + by)));
    },
    [count],
  );

  const settle = () => {
    setDragging(false);
    setOffset(0);
  };

  const finishClose = useCallback(() => {
    setClosing(true);
    setDragging(false);
    setOffset(typeof window === "undefined" ? 800 : window.innerHeight);
    window.setTimeout(onClose, ms(VIEWER_TIMING.slide));
  }, [onClose]);

  const onPointerDown = (event: ReactPointerEvent) => {
    if (closing || (event.pointerType === "mouse" && event.button !== 0)) return;
    const scroller = (event.target as HTMLElement).closest<HTMLElement>("[data-viewer-scroll]");
    if (scroller && scroller.scrollHeight > scroller.clientHeight) return;
    press.current = { x: event.clientX, y: event.clientY, axis: null };
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const from = press.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (!from.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < P.dragStart) return;
      from.axis = Math.abs(dy) >= Math.abs(dx) ? "y" : "x";
    }
    if (from.axis !== "y") return;
    setDragging(true);
    const last = index === count - 1;
    setOffset(dy < 0 && last ? -Math.min(P.endGive, -dy * 0.4) : dy);
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    const from = press.current;
    press.current = null;
    if (!from || from.axis !== "y") return;
    const dy = event.clientY - from.y;
    if (dy > VIEWER_SWIPE_CLOSE) return finishClose();
    if (dy < -VIEWER_SWIPE && index < count - 1) go(1);
    settle();
  };
  /** The Map has taken the finger: a pinch or a pan is the Map's, so the track lets go. */
  const claim = useCallback(() => {
    press.current = null;
    setDragging(false);
    setOffset(0);
  }, []);
  const onPointerCancel = () => {
    press.current = null;
    settle();
  };

  const scrimOpacity = closing ? 0 : offset > 0 ? Math.max(P.closeScrimLeast, 1 - offset / P.closeFade) : 1;
  const motion = dragging || noMotion() ? "none" : `transform ${VIEWER_TIMING.slide}ms ${STANDARD}`;

  return (
    <div
      onKeyDown={(event) => {
        const field = (event.target as HTMLElement).closest("textarea, input");
        if (field) return;
        if (event.key === "ArrowDown") {
          event.preventDefault();
          go(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          go(-1);
        }
      }}
      style={{ position: "absolute", inset: 0, overflow: "hidden" }}
    >
      <div ref={scrim} data-viewer-scrim="" style={{ position: "absolute", inset: 0, background: VIEWER_SCRIM, opacity: scrimOpacity, transition: dragging || noMotion() ? "none" : `opacity ${VIEWER_TIMING.slide}ms ${STANDARD}` }} />
      <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{PHONE_VIEWER_COPY.title}</Dialog.Title>
      <div
        ref={track}
        data-viewer-track=""
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        style={{ position: "absolute", inset: 0, overflow: "hidden", touchAction: "none" }}
      >
        <div
          data-viewer-current={index}
          data-viewer-item={items[index]?.kind === "map" ? "map" : "picture"}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: `${count * 100}%`, transform: `translateY(calc(${(-index / count) * 100}% + ${offset}px))`, transition: motion }}
        >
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
        </div>
      </div>
      <Dialog.Close asChild>
        <button
          type="button"
          aria-label={PHONE_VIEWER_COPY.close}
          title={PHONE_VIEWER_COPY.close}
          style={{ position: "absolute", top: VIEWER_CLOSE_INSET, left: VIEWER_CLOSE_INSET, width: VIEWER_ROUND, height: VIEWER_ROUND, padding: 0, borderRadius: 999, border: 0, background: PICTURE_SHADE, color: PICTURE_INK, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 3 }}
        >
          <Glyph name="x" size={20} color="currentColor" />
        </button>
      </Dialog.Close>
      <AltSheet alt={altFrom?.alt ?? null} returnTo={altFrom?.el ?? null} onClose={() => setAltFrom(null)} />
    </div>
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
