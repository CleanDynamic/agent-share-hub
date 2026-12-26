// RP-07 Part 3: a session's steps are drawn in the order they are wanted: the one asked for, then the ones either side of it, then the rest
// outwards. A step not drawn yet keeps some room, so the scroll is there from the start.

import { useCallback, useEffect, useRef, useState } from "react";

import { drawOrder } from "@/lib/build/readSession";

/** How many are drawn at a time once the reader has something to read. */
const BATCH = 4;
/** Between two of them, so the page answers a press meanwhile. */
const BETWEEN = 16;

export function useDrawOrder(count: number, first: number): { drawn: ReadonlySet<number>; ask: (at: number) => void } {
  const from = useRef(first);
  const [drawn, setDrawn] = useState<ReadonlySet<number>>(() => new Set([first]));
  useEffect(() => {
    const next = drawOrder(count, from.current).filter((at) => !drawn.has(at)).slice(0, drawn.size === 1 ? 2 : BATCH);
    if (next.length === 0) return;
    const wait = window.setTimeout(() => setDrawn((was) => new Set([...was, ...next])), BETWEEN);
    return () => window.clearTimeout(wait);
  }, [drawn, count]);
  /** A step the reader chose: it goes to the front. */
  const ask = useCallback((at: number) => {
    from.current = at;
    setDrawn((was) => (was.has(at) ? was : new Set([...was, at])));
  }, []);
  return { drawn, ask };
}
