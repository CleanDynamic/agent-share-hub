// useRoom: how much room an element has, kept as it changes. 0 by 0 until it is measured.

import { useLayoutEffect, useRef, useState } from "react";

export function useRoom<E extends HTMLElement>() {
  const el = useRef<E | null>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    const read = () => setRoom((was) => (was.width === box.clientWidth && was.height === box.clientHeight ? was : { width: box.clientWidth, height: box.clientHeight }));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(read);
    seen.observe(box);
    return () => seen.disconnect();
  }, []);
  return { el, ...room };
}
