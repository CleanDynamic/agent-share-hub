/* GrowingCommentBox: the one comment box (VW-01), in `Comments` (the build page, a viewer's panel, the phone's sheet) and pinned to a
   viewer's foot on the phone.

   At rest it is one line, with Post inside it at its bottom right: on the control fill while there is nothing to post, on the
   primary fill once there is. It grows a line at a time with what is typed, up to a limit given by where it sits: the view it scrolls
   in less 24 at each end, or, pinned to the foot, up to under Close. Past the limit it scrolls inside. The line being typed stays in
   view, in the box and in what the box scrolls in. It draws the box only: the form around it posts. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { COMMENT_BOX } from "@/components/post/media/viewerRecipe";
import { useReferenceField } from "@/components/references/useReferenceField";
import { COMMENT_MAX } from "@/lib/social";
import { fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { caretLineOf, scrollParentOf } from "@/pages/site/compose/growingArea";

const C = COMMENT_BOX;
/** Above and below the words: with it, one line is as tall as Post. */
const LINE_PAD = (C.post.height - C.textLine) / 2;

export const COMMENT_BOX_COPY = { post: "Post" } as const;

export interface GrowingCommentBoxProps {
  boxRef?: React.MutableRefObject<HTMLTextAreaElement | null>;
  /** The box's accessible name, and its placeholder unless one is given. */
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  /** CN-04: the build whose steps a reference completes first. */
  buildSlug: string | null;
  /** There is something to post. */
  ready: boolean;
  /** A post is on its way. */
  sending: boolean;
  /** Pinned to the phone's foot: it grows upwards, and stops under Close. */
  foot?: boolean;
  /** Told when it becomes taller than one line, and when it is one line again. */
  onGrown?: (grown: boolean) => void;
}

/** Its nearest scroller; null where that is the page, whose body says "auto" on a phone and does not scroll itself. */
function scrollerOf(shell: HTMLElement): HTMLElement | null {
  const own = scrollParentOf(shell);
  return own === document.body || own === document.documentElement ? null : own;
}

/** Pinned to the foot, how much of it is not the box: what is attached, and Attach work (RP-08). */
const besides = (shell: HTMLElement): number => (shell.closest("form")?.offsetHeight ?? shell.offsetHeight) - shell.offsetHeight;

/** What the box scrolls in: its nearest scroller, or the page under its header. */
function viewOf(shell: HTMLElement, keyboard: number): { scroller: Element | null; top: number; bottom: number } {
  const own = scrollerOf(shell);
  if (own) {
    const { top, bottom } = own.getBoundingClientRect();
    return { scroller: own, top, bottom };
  }
  return { scroller: document.scrollingElement, top: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, bottom: window.innerHeight - keyboard };
}

export function GrowingCommentBox({ boxRef, label, placeholder = label, value, onChange, buildSlug, ready, sending, foot = false, onGrown }: GrowingCommentBoxProps) {
  const { field, close, list } = useReferenceField({ value, onChange, buildSlug, maxLength: COMMENT_MAX, above: foot });
  const { state, handlers } = useInteractive<HTMLTextAreaElement>({ onBlur: close });
  const keyboard = useKeyboardInset();
  const shell = useRef<HTMLDivElement | null>(null);
  const words = useRef<HTMLTextAreaElement | null>(null);
  const [scrolls, setScrolls] = useState(false);
  const setWords = useCallback(
    (node: HTMLTextAreaElement | null) => {
      words.current = node;
      if (boxRef) boxRef.current = node;
    },
    [boxRef],
  );
  const grown = useRef(onGrown);
  grown.current = onGrown;

  const fit = useCallback(() => {
    const node = words.current;
    const box = shell.current;
    if (!node || !box) return;
    const view = viewOf(box, keyboard);
    const room = foot ? window.innerHeight - keyboard - C.phoneTop - C.foot.below - besides(box) : view.bottom - view.top - 2 * C.windowEnd;
    const most = Math.max(C.post.height, room - 2 * C.paddingY);
    // Measured at one line, which can shorten what the box scrolls in: both keep their place.
    const inside = node.scrollTop;
    const outside = view.scroller?.scrollTop ?? 0;
    node.style.height = "auto";
    const wanted = Math.max(C.post.height, node.scrollHeight);
    const height = Math.min(wanted, most);
    node.style.height = `${height}px`;
    node.style.overflowY = wanted > most ? "auto" : "hidden";
    node.scrollTop = inside;
    if (view.scroller && view.scroller.scrollTop !== outside) view.scroller.scrollTop = outside;
    setScrolls(wanted > most);
    grown.current?.(height > C.post.height);
    if (document.activeElement !== node) return;
    if (wanted > most) {
      const line = caretLineOf(node);
      if (line.top - LINE_PAD < node.scrollTop) node.scrollTop = line.top - LINE_PAD;
      else if (line.bottom + LINE_PAD > node.scrollTop + height) node.scrollTop = line.bottom + LINE_PAD - height;
    }
    if (foot || !view.scroller) return;
    const at = box.getBoundingClientRect();
    if (at.bottom > view.bottom - C.windowEnd) view.scroller.scrollTop += at.bottom - (view.bottom - C.windowEnd);
    else if (at.top < view.top + C.windowEnd) view.scroller.scrollTop -= view.top + C.windowEnd - at.top;
  }, [foot, keyboard]);

  // The words, or the room, changed.
  useLayoutEffect(fit, [value, fit]);
  useEffect(() => {
    window.addEventListener("resize", fit);
    const box = shell.current;
    if (!box || typeof ResizeObserver === "undefined") return () => window.removeEventListener("resize", fit);
    const own = scrollerOf(box);
    const form = foot ? box.closest("form") : null;
    const sizeOf = () => `${box.offsetWidth} ${own?.clientHeight ?? 0} ${foot ? besides(box) : 0}`;
    let size = sizeOf();
    const watch = new ResizeObserver(() => {
      // Its own height is what `fit` sets, so only its width and the room around it count.
      if (sizeOf() === size) return;
      size = sizeOf();
      fit();
    });
    watch.observe(box);
    if (own) watch.observe(own);
    if (form) watch.observe(form);
    return () => {
      window.removeEventListener("resize", fit);
      watch.disconnect();
    };
  }, [fit, foot]);

  return (
    <div
      ref={shell}
      data-comment-box=""
      // On the phone a finger in a box that scrolls is the box's, not the viewer's swipe.
      data-viewer-scroll={scrolls ? "" : undefined}
      style={{ ...fieldStyle(state), background: t.recess, position: "relative", display: "flex", alignItems: "flex-end", gap: C.post.gap, boxSizing: "border-box", minWidth: 0, borderRadius: C.radius, padding: `${C.paddingY}px ${C.paddingEnd}px ${C.paddingY}px ${C.paddingX}px` }}
    >
      <textarea
        ref={setWords}
        data-comment-words=""
        aria-label={label}
        placeholder={placeholder}
        rows={C.restRows}
        {...field}
        {...handlers}
        style={{ flex: 1, minWidth: 0, boxSizing: "border-box", minHeight: C.post.height, margin: 0, padding: `${LINE_PAD}px 0`, resize: "none", outline: "none", fontFamily: FIGTREE, fontSize: C.textSize, lineHeight: `${C.textLine}px`, color: t.text }}
      />
      <button
        type="submit"
        disabled={!ready || sending}
        data-hit=""
        style={{ appearance: "none", border: 0, margin: 0, flexShrink: 0, height: C.post.height, padding: `0 ${C.post.paddingX}px`, borderRadius: r.full, background: ready ? t.brandAccent : t.control, color: ready ? t.onBrandAccent : t.label, fontFamily: FIGTREE, fontSize: C.post.size, fontWeight: C.post.weight, cursor: ready ? "pointer" : "default" }}
      >
        {COMMENT_BOX_COPY.post}
      </button>
      {list}
    </div>
  );
}
