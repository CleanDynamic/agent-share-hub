/* MS-13 Part 2 — which boxes of the canvas are near the screen. The canvas draws those in full and the rest as empty rectangles
   of their computed size, and measures only the tiles of boxes it is about to draw (cached sizes are reused).

   "Near" is the visible part of the canvas and one screen above and below it. The visible part is the canvas's rectangle
   seen through the window and through every ancestor that clips it (the editor's scrolling area, the reader's column), at the
   zoom or fit scale the canvas is drawn at. A scroll recomputes it on the next frame, and the canvas draws again only when the
   set of near boxes changed, so most scroll frames cost nothing.

   When a box is measured as it comes near, the boxes above it may change height. The box at the top of the view is kept where
   it was by moving the scroll position by the difference, so what is being read does not jump. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import type { MapGeometry } from "@/lib/build/mapGeometry";
import { anchorLeaf, nearLeaves, nearRange, type View } from "@/lib/build/mapView";

interface Options {
  canvas: RefObject<HTMLElement | null>;
  geometry: MapGeometry;
  /** Off: everything is near (small maps, and a test that wants every tile). */
  enabled: boolean;
  /** Given: this is the view, and nothing is read from the page (tests, and a host that knows). */
  view?: View | null;
  /** Leaves that are always drawn: a selected box, what is lifted. */
  fixed: ReadonlySet<string>;
}

const CLIPS = new Set(["auto", "scroll", "hidden", "clip", "overlay"]);

/** The visible part of the canvas in canvas px, or null when it can't be read (not laid out). */
function readView(canvas: HTMLElement, geometry: MapGeometry): View | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || geometry.width <= 0) return null;
  const scale = rect.width / geometry.width;
  let top = 0;
  let bottom = window.innerHeight;
  for (let node = canvas.parentElement; node; node = node.parentElement) {
    if (!CLIPS.has(getComputedStyle(node).overflowY)) continue;
    const box = node.getBoundingClientRect();
    top = Math.max(top, box.top);
    bottom = Math.min(bottom, box.bottom);
  }
  if (bottom <= top) return { top: (top - rect.top) / scale, height: 0 };
  return { top: (top - rect.top) / scale, height: (bottom - top) / scale };
}

/** The nearest ancestor that scrolls up and down, or the window. */
function scrollerOf(canvas: HTMLElement): HTMLElement | null {
  for (let node = canvas.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return null;
}

const same = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((id) => b.has(id));

/** The set of near leaves, or null while everything is drawn. */
export function useMapNear({ canvas, geometry, enabled, view = null, fixed }: Options): ReadonlySet<string> | null {
  const latest = useRef({ geometry, fixed, view });
  latest.current = { geometry, fixed, view };
  /** The view when nothing can be read yet: the top of the canvas, two screens down. */
  const guess = useCallback((): View => ({ top: 0, height: typeof window === "undefined" ? 800 : window.innerHeight || 800 }), []);
  const compute = useCallback((): Set<string> => {
    const { geometry: now, fixed: keep, view: given } = latest.current;
    const seen = given ?? (canvas.current ? readView(canvas.current, now) : null) ?? guess();
    const set = nearLeaves(now, seen.height > 0 ? seen : guess());
    for (const id of keep) set.add(id);
    return set;
  }, [canvas, guess]);

  const [near, setNear] = useState<ReadonlySet<string> | null>(() => (enabled ? compute() : null));
  const anchor = useRef<{ id: string | null; y: number }>({ id: null, y: 0 });

  /** The range the set was last worked out for. The set is worked out again when the view gets within half a screen of its edge. */
  const covered = useRef<{ from: number; to: number } | null>(null);
  /** The view as last read, and the geometry it was read for: a change of the fixed set alone reads nothing from the page. */
  const lastRead = useRef<{ view: View | null; geometry: MapGeometry } | null>(null);
  const update = useCallback(
    (force = false) => {
      if (!enabled) return;
      const now = latest.current.geometry;
      const reuse = force && lastRead.current && lastRead.current.geometry === now && !latest.current.view;
      const seen = latest.current.view ?? (reuse ? (lastRead.current as { view: View | null }).view : canvas.current ? readView(canvas.current, now) : null);
      lastRead.current = { view: seen, geometry: now };
      const id = seen ? anchorLeaf(now, seen.top) : null;
      anchor.current = { id, y: id ? now.nodes[id].y : 0 };
      const range = covered.current;
      if (!force && seen && seen.height > 0 && range) {
        const half = seen.height / 2;
        const safe = (range.from <= 0 || seen.top - range.from >= half) && (range.to >= now.height || range.to - (seen.top + seen.height) >= half);
        if (safe) return;
      }
      const next = compute();
      covered.current = seen && seen.height > 0 ? nearRange(seen) : null;
      setNear((was) => (was && same(was, next) ? was : next));
    },
    [enabled, compute, canvas],
  );

  // Settle at once when the geometry, the view or the fixed set changes: before the browser paints.
  useLayoutEffect(() => {
    if (!enabled) {
      setNear(null);
      return;
    }
    const el = canvas.current;
    const kept = anchor.current;
    // Sizes above the view changed: move the scroll position by how far the anchored box moved.
    if (el && kept.id && geometry.nodes[kept.id]) {
      const delta = geometry.nodes[kept.id].y - kept.y;
      const scale = el.getBoundingClientRect().width / (geometry.width || 1) || 1;
      if (Math.abs(delta * scale) >= 1) {
        const scroller = scrollerOf(el);
        if (scroller) scroller.scrollTop += delta * scale;
        else window.scrollBy(0, delta * scale);
      }
    }
    update(true);
  }, [enabled, geometry, view, fixed, update, canvas]);

  useEffect(() => {
    if (!enabled || view) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update(false);
      });
    };
    // Scroll events do not bubble; capturing on the document hears every scroller, the window's too.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled, view, update]);

  return enabled ? near : null;
}
