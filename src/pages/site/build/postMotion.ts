/* The build page's post, hidden whole and brought back: the motion, in the fold's own vocabulary.

   HIDE. The group rises `FOLD_RISE` (24) and fades over `FOLD`, as one piece, while everything below slides up into its place in the
   same time. As in the List (`foldMotion.tsx`) both happen at once because the space is already gone: `PostGroup` draws the group's
   place at no height in the same commit, its contents still painted.
   SHOW. The space is back in one commit, and what stood below slides down from where it was while the group drops in from 24 above.

   ONE LAYOUT CHANGE A PRESS. `PostMotion` stands in `ReaderSelectionProvider`, round everything a press changes. Before the DOM
   changes it reads where things are DRAWN, a running slide included; after, where they stand. Everything that moved is then
   carried from the one to the other with `transform`. Pressed again halfway, the running slides stop and the new ones start from where
   those had got to.

   SHOW POST fades in where it stands as the post hides, and out where it stood as the post comes back: the one the other way round. The
   button itself is out of the page from the first frame, so its room closes with the press; what fades is a copy held in its place in
   the build's head (`holdCopy`).

   WHAT MOVES. The boxes beside the group, and beside each box that holds it, up to the body: few, however long the build. In the
   build's head Show post makes room for itself, so its items, and what stands under it, move by their own part of the change.

   A LONG POST would throw the build across several screens. Nothing slides further than the height of the window (`travel`): coming up
   it starts one window away at most; going down it slides out of the window and is then where it stands. */

import { Component, type ReactNode, type RefObject } from "react";

import { FOLD, FOLD_RISE } from "@/lib/build/buildMotion";
import { space } from "@/lib/theme/space";

import { dropIn, fadeIn, liftOut } from "../compose/buildMotion";
import { allOf, animateOn, DONE, motionOn, runOf, type MotionRun } from "../compose/listMotion";

/** The panel that holds the group, when it has a ground of its own: its bottom edge slides with what is on it. */
export const POST_PANEL = "data-post-panel";

/** What of the page the motion moves and gives focus to. */
export interface PostParts {
  /** The group's place in the page: no height while the post is hidden. */
  place: RefObject<HTMLDivElement | null>;
  /** The group itself, which rises and fades. */
  group: RefObject<HTMLElement | null>;
  /** The group's header. */
  head: RefObject<HTMLButtonElement | null>;
  /** The build's head, which draws Show post. */
  bar: RefObject<HTMLDivElement | null>;
}

/** The slides' name in the animator: one that takes another's place on an element stops it. */
const SLIDE = "post-slide";

/* ── how far ── */

export interface Travel {
  from: number;
  to: number;
}

/**
 * Where a box that stood at `was` and now stands at `now` starts and ends its slide, measured from `now`, in a window `view` tall.
 * Within a window's height it goes the whole way. Further up, it starts one window below its place. Further down it leaves the window,
 * one window below where it was, or lands from one window above when its place is in view. `above` is how much of what slides down
 * stood above the window: that much further out of it; `late`, how far down it starts instead, when nearly all of it did.
 */
export function travel(was: number, now: number, view: number, { above = 0, late = 0 }: { above?: number; late?: number } = {}): Travel {
  const by = was - now;
  if (Math.abs(by) <= view) return { from: by, to: 0 };
  if (by > 0) return { from: view, to: 0 };
  if (now < view) return { from: -view, to: 0 };
  return { from: by + late, to: Math.min(0, by + late + view + (late > 0 ? 0 : above)) };
}

const viewHeight = (): number => window.innerHeight || 0;

/** The bottom edge of the bar fixed over the top of the page: the frame keeps `scroll-padding-top` equal to it. */
const viewTop = (): number => Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;

/* ── what moves ── */

/** The elements beside `element`, and beside each that holds it, outermost first, up to the body or the first one in `known`. */
function beside(element: HTMLElement, known: readonly HTMLElement[] = []): HTMLElement[] {
  const out: HTMLElement[][] = [];
  for (let at = element; at.parentElement && at !== document.body && !known.includes(at); at = at.parentElement) {
    out.unshift([...at.parentElement.children].filter((other): other is HTMLElement => other !== at && other instanceof HTMLElement));
  }
  return out.flat();
}

/** What stands in the build's head, whatever rows hold it: its words, its chips, and List and Map. */
const itemsOf = (box: Element): HTMLElement[] =>
  [...box.children].flatMap((child) => (child.tagName === "DIV" && !child.hasAttribute("role") ? itemsOf(child) : child instanceof HTMLElement ? [child] : []));

/** Everything a press can move, a box before what it holds. */
function movers({ place, bar }: PostParts): HTMLElement[] {
  if (!place.current) return [];
  const outer = beside(place.current);
  if (!bar.current) return outer;
  return [...outer, ...beside(bar.current, outer), ...itemsOf(bar.current)];
}

/** Where things were drawn before the page changed: a box before what it holds. */
interface Before {
  boxes: Map<HTMLElement, DOMRect>;
  panel: { element: HTMLElement; bottom: number } | null;
  /** How far Show post, or the copy of it on its way out, had faded in. */
  shown: number;
  /** Show post on its way out: a copy, to fade where it stood. */
  copy: HTMLElement | null;
}

/** Nothing slides that is not in the window before or after: it cannot be seen to move. */
const seen = (box: DOMRect, view: number): boolean => box.bottom > 0 && box.top < view;

/** What the nearest box round `element` moved by. */
function nearest(element: HTMLElement, moved: ReadonlyMap<HTMLElement, { x: number; y: number }>): { x: number; y: number } | undefined {
  for (let at = element.parentElement; at; at = at.parentElement) if (moved.has(at)) return moved.get(at);
  return undefined;
}

/** How much of what is about to slide down out of the window stood above it (`travel`): a little under the bar, or nearly all of it. */
function leadOf(before: ReadonlyMap<HTMLElement, DOMRect>, after: ReadonlyMap<HTMLElement, DOMRect>, view: number): { above: number; late: number } {
  const tops = [...before].filter(([element, box]) => box.height > 0 && (after.get(element)?.top ?? 0) >= view && box.top < view).map(([, box]) => box.top);
  const above = Math.max(0, -Math.min(0, ...tops));
  return { above, late: above > viewTop() ? above : 0 };
}

/** The post is back: its header is brought to the top of the window when it is not all in view, in the same movement as the rest. */
function bringToView(place: HTMLElement, head: HTMLElement | null): void {
  const top = viewTop();
  const start = place.getBoundingClientRect().top;
  if (start >= top && start + (head ? head.offsetTop + head.offsetHeight : 0) <= viewHeight()) return;
  window.scrollTo({ top: Math.max(0, window.scrollY + start - top - space[2]), behavior: "instant" });
}

/* ── the panel's ground ── */

interface Ground {
  /** The piece with the bottom corners. */
  foot: HTMLElement;
  animations: (Animation | null)[];
  remove: () => void;
}

/**
 * The panel is already its new height. While what is on it slides, its ground is drawn in three pieces behind it, as `FramePieces` draws
 * a frame: the top corners stay, the middle (no corners, so nothing stretches) grows or shrinks, and the bottom corners slide. The
 * pieces lie under everything the page's `main` holds (it is a stacking context, and the panel is made none), so the breadcrumb that
 * stands over the panel stays in sight.
 */
function slideGround(panel: HTMLElement, { from, to }: Travel): Ground {
  const style = getComputedStyle(panel);
  const radius = Number.parseFloat(style.borderBottomLeftRadius) || 0;
  const height = panel.getBoundingClientRect().height;
  const ground = document.createElement("div");
  ground.setAttribute("aria-hidden", "true");
  Object.assign(ground.style, { position: "absolute", inset: "0", zIndex: "-1", pointerEvents: "none" });
  const piece = (css: Partial<CSSStyleDeclaration>): HTMLElement => {
    const element = document.createElement("div");
    Object.assign(element.style, { position: "absolute", left: "0", right: "0", background: style.backgroundColor, ...css });
    ground.appendChild(element);
    return element;
  };
  piece({ top: "0", height: `${radius}px`, borderRadius: `${radius}px ${radius}px 0 0` });
  // 1 under the bottom piece, so no line shows between the two on a fraction of a pixel.
  const length = Math.max(1, height - 2 * radius);
  const middle = piece({ top: `${radius}px`, height: `${length}px`, transformOrigin: "0 0" });
  const foot = piece({ bottom: "0", height: `${radius}px`, borderRadius: `0 0 ${radius}px ${radius}px` });
  const was = { background: panel.style.background, position: panel.style.position };
  Object.assign(panel.style, { background: "transparent", position: "relative" });
  panel.appendChild(ground);
  const scale = (by: number) => `scaleY(${Math.max(0, length + by + 1) / length})`;
  return {
    foot,
    animations: [
      animateOn(middle, "post-ground", [{ transform: scale(from) }, { transform: scale(to) }], { duration: FOLD, fill: "both" }),
      animateOn(foot, SLIDE, [{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: FOLD, fill: "both" }),
    ],
    remove: () => {
      ground.remove();
      Object.assign(panel.style, was);
    },
  };
}

/* ── Show post on its way out ── */

/** What a copy of a button must not keep: its name for others, and what makes it a control. */
const NOT_COPIED = ["id", "aria-controls", "aria-expanded", "data-testid"];

/**
 * A picture of Show post as it is drawn, for the place it has in the build's head: out of reach of the pointer, the keyboard and a
 * screen reader, and without the focus ring, which goes with the focus. It lies under what the head and the lines below it draw: at
 * 360 the row closes, and the line below slides up over it.
 */
function copyOf(button: HTMLElement, bar: HTMLElement): HTMLElement {
  const box = button.getBoundingClientRect();
  const from = bar.getBoundingClientRect();
  const copy = button.cloneNode(true) as HTMLElement;
  for (const name of NOT_COPIED) copy.removeAttribute(name);
  for (const [name, value] of [["data-show-post-copy", ""], ["aria-hidden", "true"], ["inert", ""], ["tabindex", "-1"]]) copy.setAttribute(name, value);
  Object.assign(copy.style, { position: "absolute", left: `${box.left - from.left}px`, top: `${box.top - from.top}px`, width: `${box.width}px`, margin: "0", outline: "none", pointerEvents: "none", zIndex: "-1" });
  return copy;
}

/** Puts the copy in the build's head, which is what it is placed by only while it is there. Answers with the way to take it out. */
function holdCopy(copy: HTMLElement, bar: HTMLElement): () => void {
  const was = bar.style.position;
  bar.style.position = "relative";
  bar.appendChild(copy);
  return () => {
    copy.remove();
    bar.style.position = was;
  };
}

const opacityOf = (element: Element | null): number => (element ? Number.parseFloat(getComputedStyle(element).opacity || "1") : 0);

/* ── the motion ── */

interface PostMotionProps {
  hidden: boolean;
  /** Hidden, and out of the page: the group has finished leaving. */
  gone: boolean;
  /** Show post is drawn on the page, so the post hides whole. Without it the group folds to its bar, and nothing here moves it. */
  whole: boolean;
  parts: PostParts;
  /** Show post's id. */
  showId: string;
  /** The group has risen away. */
  onGone: () => void;
  children: ReactNode;
}

/** Round the page a press changes. It draws nothing of its own. */
export class PostMotion extends Component<PostMotionProps> {
  private slides: MotionRun = DONE;
  private presence: MotionRun = DONE;
  private ground: Ground | null = null;
  /** The copy of Show post fading out, and the way to take it out of the page. */
  private copy: HTMLElement | null = null;
  private dropCopy: () => void = () => undefined;
  private freeScroll: () => void = () => undefined;
  /** Counts the presses: what an earlier one set going finds itself out of date. */
  private press = 0;

  getSnapshotBeforeUpdate(was: PostMotionProps): Before | null {
    if (was.hidden === this.props.hidden || !this.props.whole) return null;
    this.holdScroll();
    const { hidden, parts, showId } = this.props;
    const place = parts.place.current;
    const bar = parts.bar.current;
    const show = document.getElementById(showId);
    const panel = place?.closest<HTMLElement>(`[${POST_PANEL}]`) ?? null;
    // The group's own place counts while the group is on screen: the page can scroll under it.
    const moving = [...movers(parts), ...(place && !was.gone ? [place] : [])];
    return {
      boxes: new Map(moving.map((element) => [element, element.getBoundingClientRect()])),
      panel: panel ? { element: panel, bottom: (this.ground?.foot ?? panel).getBoundingClientRect().bottom } : null,
      shown: opacityOf(this.copy ?? show),
      copy: !hidden && show && bar && motionOn() ? copyOf(show, bar) : null,
    };
  }

  componentDidUpdate(was: PostMotionProps, _: unknown, before: Before | null): void {
    const { hidden, gone, parts, showId } = this.props;
    // Out of the page, or folded to its bar: nothing is left holding the group see-through.
    if (gone && !was.gone) this.presence.cancel();
    if (was.hidden === hidden) return;
    const button = hidden ? document.getElementById(showId) : parts.head.current;
    button?.focus({ preventScroll: true });
    if (before) this.play(before);
  }

  componentWillUnmount(): void {
    this.press += 1;
    this.slides.cancel();
    this.presence.cancel();
    this.ground?.remove();
    this.dropCopy();
    this.freeScroll();
  }

  private play(before: Before): void {
    const { hidden, parts, showId, onGone } = this.props;
    const press = (this.press += 1);
    // Where these had got to is in `before`: from here everything is measured where it stands.
    this.slides.cancel();
    this.ground?.remove();
    this.ground = null;
    this.dropCopy();

    const place = parts.place.current;
    const group = parts.group.current;
    if (!place || !group) return this.freeScroll();
    // A group on its way out is still painted, and would keep the page as tall as it was: taken away while the page is measured, so
    // a page now too short to stay scrolled where it is moves in this press and not when the group has gone.
    const display = group.style.display;
    if (hidden) group.style.display = "none";
    else bringToView(place, parts.head.current);
    const view = viewHeight();
    const after = new Map([...before.boxes.keys()].filter((element) => element.isConnected).map((element) => [element, element.getBoundingClientRect()]));
    const bottom = before.panel?.element.getBoundingClientRect().bottom ?? 0;
    if (hidden) group.style.display = display;

    if (!motionOn()) {
      window.requestAnimationFrame(() => {
        if (this.press === press) this.freeScroll();
      });
      return;
    }

    const lead = leadOf(before.boxes, after, view);
    const animations: (Animation | null)[] = [];
    const moved = new Map<HTMLElement, { x: number; y: number }>();
    for (const [element, box] of before.boxes) {
      const now = after.get(element);
      if (!now || (!seen(box, view) && !seen(now, view))) continue;
      const by = { x: box.left - now.left, y: box.top - now.top };
      moved.set(element, by);
      // A box inside one that slides is carried by it, and moves by its own part of the change alone.
      const carrier = nearest(element, moved);
      const x = by.x - (carrier?.x ?? 0);
      const y = carrier ? { from: by.y - carrier.y, to: 0 } : travel(box.top, now.top, view, lead);
      if (Math.abs(x) < 0.5 && Math.abs(y.from) < 0.5) continue;
      animations.push(animateOn(element, SLIDE, [{ transform: `translate(${x}px, ${y.from}px)` }, { transform: `translate(0px, ${y.to}px)` }], { duration: FOLD }));
    }
    if (before.panel && Math.abs(before.panel.bottom - bottom) >= 0.5 && (before.panel.bottom < view || bottom < view)) {
      this.ground = slideGround(before.panel.element, travel(before.panel.bottom, bottom, view, lead));
      animations.push(...this.ground.animations);
    }
    this.slides = runOf(animations);

    let fade: MotionRun = DONE;
    if (hidden) {
      this.presence = liftOut([group], { rise: FOLD_RISE, ms: FOLD });
      const show = document.getElementById(showId);
      if (show) fade = fadeIn([show], { ms: FOLD, from: before.shown });
    } else {
      this.presence = dropIn([group], { from: FOLD_RISE, ms: FOLD });
      if (before.copy && parts.bar.current) {
        this.copy = before.copy;
        const remove = holdCopy(before.copy, parts.bar.current);
        this.dropCopy = () => {
          remove();
          this.copy = null;
          this.dropCopy = () => undefined;
        };
        fade = runOf([animateOn(before.copy, "fade", [{ opacity: before.shown }, { opacity: 0 }], { duration: FOLD, fill: "both" })]);
      }
    }

    void allOf([this.slides, this.presence, fade]).finished.then(() => {
      if (this.press !== press) return;
      this.ground?.remove();
      this.ground = null;
      this.dropCopy();
      this.freeScroll();
      if (hidden) onGone();
    });
  }

  /** The browser would scroll by itself to keep what it was showing where it was, as the space above that opens or closes. */
  private holdScroll(): void {
    this.freeScroll();
    const root = document.documentElement;
    const kept = root.style.overflowAnchor;
    root.style.overflowAnchor = "none";
    this.freeScroll = () => {
      root.style.overflowAnchor = kept;
      this.freeScroll = () => undefined;
    };
  }

  render() {
    return this.props.children;
  }
}
