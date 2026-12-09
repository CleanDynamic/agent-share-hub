/* MS-13 Part 4 — the map on a screen too narrow for a canvas: the same map, stacked. Boxes one above the next in reading order,
   full width, frames round the boxes they hold, no lines: each tile says in words what it uses and what happens at the same
   time as it (`MapCanvas`'s `stack`). Reading order always matches the build, so nothing is stored for it. Read only: a
   reader's, and the editor's below 1024 wide (`MAP_STACK_COPY.wider`). */

import { useLayoutEffect, useRef, useState } from "react";

import { STACK_MIN_WIDTH } from "@/lib/build/mapView";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";

import { MapCanvas, type MapCanvasProps } from "./MapCanvas";

export const MAP_STACK_COPY = {
  wider: "Open on a wider screen to arrange the map.",
};

type Props = Pick<MapCanvasProps, "layout" | "steps" | "groups" | "files" | "making" | "results" | "built" | "mode" | "onOpenTile">;

export function MapStack(props: Props) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(0);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const read = () => setRoom(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={wrap} data-testid="map-stack" style={{ minWidth: 0, width: "100%" }}>
      {room > 0 || typeof ResizeObserver === "undefined" ? <MapCanvas {...props} stack={Math.max(STACK_MIN_WIDTH, room || STACK_MIN_WIDTH)} cull={false} /> : null}
    </div>
  );
}

/** The editor's Map view below 1024 wide: the stack, and the one line that says why it can't be arranged. */
export function MapStackNote() {
  return (
    <p data-testid="map-wider" style={{ margin: 0, fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "18px", color: t.text2 }}>
      {MAP_STACK_COPY.wider}
    </p>
  );
}
