// DesktopFrame: the full screen viewers' frame from 768 (PV-04; shared with the step viewer by ST-03).
//
// THE STAGE is the screen less the 400 panel on the right, on the scrim. The round Close sits at 16, 16; the round previous and next
// at the middle of each side of the stage, each hidden at its end; the counter on the picture shade at the stage's top centre. Left
// and Right move (not while typing, and not inside the Map, which keeps its own keys). Moving, the item slides out to the left and
// the next comes in from the right.
//
// THE PANEL is a card surface with a 1 px left rule, padding 24, scrolling as one column. What is in it is `ViewerPanel` (VW-01).

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { STANDARD } from "@/lib/theme/motion";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { PICTURE_INK, PICTURE_SHADE, VIEWER_SCRIM } from "./shade";
import { Round, roundStyle } from "./viewerControls";
import { fadeRest, growFrom, ms, noMotion } from "./viewerMotion";
import { PANEL_RULE } from "./ViewerPanel";
import { PANEL, VIEWER_CLOSE_INSET, VIEWER_DESKTOP, VIEWER_ROUND, VIEWER_ROUND_ICON, VIEWER_TIMING } from "./viewerRecipe";

const D = VIEWER_DESKTOP;
/** How far an item travels as it slides out or in: a third of the stage, as the reference film moves it. */
const SLIDE_SHARE = 0.35;

/** Whether a key press belongs to something else: a field being typed in, or the Map with its own arrow keys. */
export function keyIsElsewhere(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el?.closest) return false;
  return Boolean(el.closest("textarea, input, select, [contenteditable='true'], [data-viewer-map]"));
}

export interface DesktopFrameProps {
  count: number;
  index: number;
  /** An arrow, or Left and Right: the item to show. */
  onIndex: (next: number) => void;
  onClose: () => void;
  /** Hands up the close that fades first, for Escape. */
  registerClose?: (close: (() => void) | null) => void;
  /** What was pressed, which the current item's `data-viewer-media` grows from. */
  returnTo: HTMLElement | null;
  grow?: "scale" | "box";
  /** The dialog's title, read to a screen reader and not drawn. */
  title: string;
  labels: { previous: string; next: string; close: string; panel: string };
  /** "2 / 5"; null: no counter. */
  counter: string | null;
  /** What the item on screen is, on the stage (`data-viewer-item`, `data-step-id`). */
  current: Readonly<Record<`data-${string}`, string | undefined>>;
  renderSlide: (at: number) => ReactNode;
  panelRef?: RefObject<HTMLElement | null>;
  /** The panel: `ViewerPanel`. */
  children?: ReactNode;
  over?: ReactNode;
}

export function DesktopFrame({ count, index, onIndex, onClose, registerClose, returnTo, grow = "scale", title, labels, counter, current, renderSlide, panelRef, children, over }: DesktopFrameProps) {
  const [shown, setShown] = useState(index);
  const [leaving, setLeaving] = useState<{ at: number; dir: 1 | -1 } | null>(null);
  const [closing, setClosing] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const own = useRef<HTMLElement | null>(null);
  const panel = panelRef ?? own;
  const slides = useRef(new Map<number, HTMLDivElement>());

  // A move: the old item stays for the length of the slide (none under reduced motion).
  if (shown !== index) {
    setShown(index);
    setLeaving(noMotion() ? null : { at: shown, dir: index > shown ? 1 : -1 });
  }
  const go = (by: -1 | 1) => {
    const next = Math.max(0, Math.min(count - 1, index + by));
    if (next !== index) onIndex(next);
  };

  /* The slide: the old item out to the left, the next in from the right (the other way going back). */
  useLayoutEffect(() => {
    if (!leaving) return;
    const width = stage.current?.clientWidth ?? 0;
    const travel = width * SLIDE_SHARE * leaving.dir;
    const timing = { duration: VIEWER_TIMING.slide, easing: STANDARD, fill: "forwards" as const };
    slides.current.get(leaving.at)?.animate?.([{ transform: "none", opacity: 1 }, { transform: `translateX(${-travel}px)`, opacity: 0 }], timing);
    slides.current.get(index)?.animate?.([{ transform: `translateX(${travel}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], timing);
    const wait = window.setTimeout(() => setLeaving(null), VIEWER_TIMING.slide);
    return () => window.clearTimeout(wait);
  }, [leaving, index]);

  /* Opening: the scrim and the panel fade in, and what was pressed grows from its place on the page to its place here. */
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (noMotion()) return;
    const timing = { duration: VIEWER_TIMING.open, easing: STANDARD };
    root.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], timing);
    panel.current?.animate?.([{ transform: "translateX(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], timing);
    if (grow === "box") fadeRest(root.current);
    growFrom(returnTo, slides.current.get(index)?.querySelector<HTMLElement>("[data-viewer-media]"), grow);
    // Once, as the viewer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Closing: the viewer fades, then closes; focus goes back to what was pressed. */
  const fadeClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    if (noMotion()) return onClose();
    root.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: VIEWER_TIMING.open, easing: STANDARD, fill: "forwards" });
    window.setTimeout(onClose, ms(VIEWER_TIMING.open));
  }, [closing, onClose]);
  useEffect(() => {
    registerClose?.(fadeClose);
    return () => registerClose?.(null);
  }, [registerClose, fadeClose]);

  const drawn = leaving && leaving.at !== index && leaving.at < count ? [leaving.at, index] : [index];

  return (
    <div
      ref={root}
      data-viewer-layout-desktop=""
      data-viewer-keys=""
      tabIndex={-1}
      onKeyDown={(event) => {
        if (keyIsElsewhere(event.target)) return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          go(1);
        }
      }}
      style={{ position: "absolute", inset: 0, outline: "none", background: VIEWER_SCRIM, pointerEvents: closing ? "none" : undefined }}
    >
      <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{title}</Dialog.Title>
      <div ref={stage} data-viewer-stage="" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: D.panelWidth, overflow: "hidden" }}>
        <div data-viewer-current={index} {...current} style={{ position: "absolute", inset: 0 }}>
          {drawn.map((at) => {
            const live = at === index;
            return (
              <div
                key={at}
                ref={(el) => {
                  if (el) slides.current.set(at, el);
                  else slides.current.delete(at);
                }}
                data-viewer-slide={at}
                aria-hidden={live ? undefined : true}
                inert={!live}
                style={{ position: "absolute", inset: 0, pointerEvents: live ? undefined : "none" }}
              >
                {renderSlide(at)}
              </div>
            );
          })}
        </div>
        {counter !== null ? (
          <span
            data-viewer-count=""
            data-viewer-rest=""
            style={{ position: "absolute", top: D.counterTop, left: "50%", transform: "translateX(-50%)", padding: "6px 12px", borderRadius: 999, background: PICTURE_SHADE, color: PICTURE_INK, fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", fontVariantNumeric: "tabular-nums", zIndex: 2 }}
          >
            {counter}
          </span>
        ) : null}
        {index > 0 ? <Round data-viewer-previous="" label={labels.previous} glyph="chevl" onPress={() => go(-1)} style={{ left: VIEWER_CLOSE_INSET, top: "50%", marginTop: -VIEWER_ROUND / 2 }} /> : null}
        {index < count - 1 ? <Round data-viewer-next="" label={labels.next} glyph="chev" onPress={() => go(1)} style={{ right: VIEWER_CLOSE_INSET, top: "50%", marginTop: -VIEWER_ROUND / 2 }} /> : null}
      </div>
      <button type="button" aria-label={labels.close} title={labels.close} onClick={fadeClose} style={{ ...roundStyle, top: VIEWER_CLOSE_INSET, left: VIEWER_CLOSE_INSET, zIndex: 3 }}>
        <Glyph name="x" size={VIEWER_ROUND_ICON} color="currentColor" />
      </button>
      <aside
        ref={panel}
        aria-label={labels.panel}
        data-viewer-panel=""
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: D.panelWidth, boxSizing: "border-box", padding: PANEL.side, background: t.module, borderLeft: PANEL_RULE, overflowY: "auto", overscrollBehavior: "contain" }}
      >
        {children}
      </aside>
      {over}
    </div>
  );
}
