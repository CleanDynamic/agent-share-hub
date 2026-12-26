// RP-06, RP-07: what is being read stays where it is while something above it changes height: a tile that arrives, a picture, a list that
// opens. The scroll is put right after the page is laid out and before it is painted, so nothing is seen to move. Every browser can observe a
// size; not every phone's browser holds a place by itself.

export interface KeepPlaceOptions {
  /** What scrolls. The page itself is `document.scrollingElement`. */
  scroller: HTMLElement;
  /** What is watched for a change of height. */
  content: HTMLElement;
  /** The things a place can be held by, in order: a step, a post, a reply. */
  marks: () => Iterable<HTMLElement>;
  /** How far down the window reading is, from 0 to 1: the thing held is the last that starts above it. */
  at?: number;
  /** RP-07: where the scroll has to be instead, for as long as the reader is somewhere they asked to be and haven't scrolled since. */
  asked?: () => number | null;
  /** RP-07: called when the scroll was put right, for a place that tells its reader's own scrolling from this. */
  onSettle?: () => void;
}

/** Start holding. Answers how to stop. */
export function keepPlace({ scroller, content, marks, at = 0.3, asked, onSettle }: KeepPlaceOptions): () => void {
  if (typeof ResizeObserver === "undefined") return () => undefined;
  const page = scroller === document.scrollingElement;
  /** From the top of what scrolls, so a scroll changes nothing and a change of height above does. */
  const placeOf = (element: HTMLElement) => element.getBoundingClientRect().top + scroller.scrollTop;
  let held: { element: HTMLElement; place: number } | null = null;
  const settle = () => {
    const wanted = asked?.() ?? null;
    if (wanted !== null) {
      if (held) held.place = placeOf(held.element);
      if (Math.abs(scroller.scrollTop - wanted) < 0.5) return;
      scroller.scrollTop = wanted;
      onSettle?.();
      return;
    }
    if (!held?.element.isConnected) return;
    const place = placeOf(held.element);
    const moved = place - held.place;
    held.place = place;
    if (Math.abs(moved) < 0.5) return;
    scroller.scrollTop += moved;
    onSettle?.();
  };
  const choose = () => {
    // Something may have moved since the last look and not been seen yet.
    settle();
    const box = page ? { top: 0, height: window.innerHeight } : scroller.getBoundingClientRect();
    const line = box.top + box.height * at;
    let last: HTMLElement | null = null;
    for (const mark of marks()) {
      if (mark.getBoundingClientRect().top > line) break;
      last = mark;
    }
    // At the very top there is nothing above to hold against.
    held = last && scroller.scrollTop > 0 ? { element: last, place: placeOf(last) } : null;
  };
  const kept = scroller.style.overflowAnchor;
  scroller.style.overflowAnchor = "none";
  const target: HTMLElement | Document = page ? document : scroller;
  target.addEventListener("scroll", choose, { passive: true });
  const watch = new ResizeObserver(settle);
  watch.observe(content);
  choose();
  return () => {
    watch.disconnect();
    target.removeEventListener("scroll", choose);
    scroller.style.overflowAnchor = kept;
  };
}
