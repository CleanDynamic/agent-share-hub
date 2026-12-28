// PhoneFrame: the full screen viewers' frame below 768 (PV-02; shared with the step viewer by ST-02).
//
// The scrim, the round Close at 16, 16 and a vertical track, one item per screen. The track follows the finger, snaps one item per
// swipe and settles in the composer's easing; Up and Down move it from the keyboard. Past the last item it gives a little and
// settles; a swipe down from any item closes. What an item draws is the viewer's own (`children`).
//
// AN ITEM THAT SCROLLS INSIDE says so with `data-viewer-scroll`. With no value the press is its own (an opened caption). With "edge"
// a finger scrolls it until its end, and a swipe that starts at its end goes on to the track, so a long step is read and then left.

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { STANDARD } from "@/lib/theme/motion";

import { VIEWER_SCRIM } from "./shade";
import { roundStyle } from "./viewerControls";
import { fadeRest, growFrom, ms, noMotion } from "./viewerMotion";
import { VIEWER_CLOSE_INSET, VIEWER_PHONE, VIEWER_ROUND_ICON, VIEWER_SWIPE, VIEWER_SWIPE_CLOSE, VIEWER_TIMING } from "./viewerRecipe";

const P = VIEWER_PHONE;

export interface PhoneFrameProps {
  count: number;
  index: number;
  /** A swipe or an arrow key: the item to show. */
  onIndex: (next: number) => void;
  onClose: () => void;
  /** What was pressed, which the current item's `data-viewer-media` grows from. */
  returnTo: HTMLElement | null;
  grow?: "scale" | "box";
  /** The dialog's title, read to a screen reader and not drawn. */
  title: string;
  closeLabel: string;
  /** What the item on screen is, on the track (`data-viewer-item`, `data-step-id`). */
  current: Readonly<Record<`data-${string}`, string | undefined>>;
  /** The items, each `100 / count`% tall. `claim` takes the finger back from the track (the Map's pinch). */
  children: (claim: () => void) => ReactNode;
  /** Drawn over the track. */
  over?: ReactNode;
}

/** Whether a scroller has further to go the way a finger moving by `dy` scrolls it. */
const canScroll = (el: HTMLElement, dy: number): boolean => (dy < 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0);

const scrollerOf = (target: EventTarget | null): HTMLElement | null => {
  const el = (target as HTMLElement | null)?.closest?.<HTMLElement>("[data-viewer-scroll]") ?? null;
  return el && el.scrollHeight > el.clientHeight ? el : null;
};

export function PhoneFrame({ count, index, onIndex, onClose, returnTo, grow = "scale", title, closeLabel, current, children, over }: PhoneFrameProps) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const press = useRef<{ x: number; y: number; axis: "x" | "y" | null; scroller: HTMLElement | null } | null>(null);
  /** The press became a swipe: the item followed the pointer, so letting go is over the button it began on, and is no press of it. */
  const swiped = useRef(false);
  const root = useRef<HTMLDivElement | null>(null);
  const scrim = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);

  /* Opening: the scrim fades in, and what was pressed grows from its place on the page to its place here. */
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (noMotion()) return;
    scrim.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: VIEWER_TIMING.open, easing: STANDARD });
    if (grow === "box") fadeRest(root.current);
    growFrom(returnTo, track.current?.querySelector<HTMLElement>(`[data-viewer-index="${index}"] [data-viewer-media]`), grow);
    // Once, as the viewer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (by: -1 | 1) => onIndex(Math.max(0, Math.min(count - 1, index + by)));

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
    swiped.current = false;
    if (closing || (event.pointerType === "mouse" && event.button !== 0)) return;
    const own = (event.target as HTMLElement).closest<HTMLElement>("[data-viewer-scroll]");
    if (own && own.dataset.viewerScroll !== "edge") return;
    const scroller = scrollerOf(event.target);
    // A mouse does not scroll by dragging, so only a finger's swipe is shared with the scroller.
    press.current = { x: event.clientX, y: event.clientY, axis: null, scroller: event.pointerType === "mouse" ? null : scroller };
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const from = press.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (!from.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < P.dragStart) return;
      from.axis = Math.abs(dy) >= Math.abs(dx) ? "y" : "x";
      if (from.axis === "y" && from.scroller && canScroll(from.scroller, dy)) {
        press.current = null;
        return;
      }
      // VW-03: a page that runs in an item would take a mouse's drag that crosses it, so there the track holds it.
      if (from.axis === "y" && track.current?.querySelector("iframe")) track.current.setPointerCapture?.(event.pointerId);
    }
    if (from.axis !== "y") return;
    swiped.current = true;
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
  const claim = useCallback(() => {
    press.current = null;
    setDragging(false);
    setOffset(0);
  }, []);

  /* A finger on a scroller at its end: the browser would take the swipe for a scroll that goes nowhere, so its first move is kept
     from it and the swipe stays the track's. Listened for by hand, because React's touch handlers cannot refuse a scroll. */
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let from: { x: number; y: number; scroller: HTMLElement | null; scrolls: boolean | null } | null = null;
    const start = (event: TouchEvent) => {
      from = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY, scroller: scrollerOf(event.target), scrolls: null } : null;
    };
    const move = (event: TouchEvent) => {
      if (!from?.scroller || from.scroller.dataset.viewerScroll !== "edge") return;
      const dy = event.touches[0].clientY - from.y;
      // VW-07: a table is also moved sideways, and a finger moving sideways is never quite level.
      if (from.scrolls === null && dy !== 0) from.scrolls = Math.abs(event.touches[0].clientX - from.x) > Math.abs(dy) || canScroll(from.scroller, dy);
      if (from.scrolls === false && event.cancelable) event.preventDefault();
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
    };
  }, []);

  const scrimOpacity = closing ? 0 : offset > 0 ? Math.max(P.closeScrimLeast, 1 - offset / P.closeFade) : 1;
  const motion = dragging || noMotion() ? "none" : `transform ${VIEWER_TIMING.slide}ms ${STANDARD}`;

  return (
    <div
      ref={root}
      data-viewer-keys=""
      tabIndex={-1}
      onKeyDown={(event) => {
        if ((event.target as HTMLElement).closest("textarea, input")) return;
        if (event.key === "ArrowDown") {
          event.preventDefault();
          go(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          go(-1);
        }
      }}
      style={{ position: "absolute", inset: 0, overflow: "hidden", outline: "none" }}
    >
      <div ref={scrim} data-viewer-scrim="" style={{ position: "absolute", inset: 0, background: VIEWER_SCRIM, opacity: scrimOpacity, transition: dragging || noMotion() ? "none" : `opacity ${VIEWER_TIMING.slide}ms ${STANDARD}` }} />
      <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{title}</Dialog.Title>
      <div
        ref={track}
        data-viewer-track=""
        onClickCapture={(event) => {
          if (!swiped.current) return;
          swiped.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          press.current = null;
          settle();
        }}
        style={{ position: "absolute", inset: 0, overflow: "hidden", touchAction: "none" }}
      >
        <div
          data-viewer-current={index}
          {...current}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: `${count * 100}%`, transform: `translateY(calc(${(-index / count) * 100}% + ${offset}px))`, transition: motion }}
        >
          {children(claim)}
        </div>
      </div>
      <Dialog.Close asChild>
        <button type="button" aria-label={closeLabel} title={closeLabel} data-viewer-rest="" style={{ ...roundStyle, top: VIEWER_CLOSE_INSET, left: VIEWER_CLOSE_INSET, zIndex: 3 }}>
          <Glyph name="x" size={VIEWER_ROUND_ICON} color="currentColor" />
        </button>
      </Dialog.Close>
      {over}
    </div>
  );
}
