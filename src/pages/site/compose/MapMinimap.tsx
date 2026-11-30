/* MS-13 Part 2 — the minimap: the whole canvas drawn small as box outlines, with the visible area as a frame. It sits at the
   bottom-right of the canvas column over a big build (more than 20 tiles, or a canvas taller than two screens). A click or a
   drag in it scrolls the canvas there. It is `aria-hidden`: the keyboard's way round a big map is Sources.

   It reads the scrolling well itself and draws itself again on its own, a frame at a time, so a scroll never draws the canvas
   again for it. */

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";

import type { MapGeometry } from "@/lib/build/mapGeometry";
import { MAP_VIEW, minimapFrame, minimapOf, needsMinimap, scrollForMinimap, type View } from "@/lib/build/mapView";
import { t } from "@/lib/theme/tokens";

import { CANVAS_TOP } from "./MapCanvas";

interface Props {
  geometry: MapGeometry;
  tiles: number;
  /** The scrolling well, and the zoom the canvas is drawn at inside it. */
  scroller: RefObject<HTMLElement | null>;
  zoom: number;
}

const MINIMAP: React.CSSProperties = { position: "absolute", right: 20, bottom: 12, borderRadius: 8, background: t.window, border: `1px solid ${t.hairline}`, padding: 4, boxSizing: "content-box", touchAction: "none", cursor: "pointer", boxShadow: "none" };

export function MapMinimap({ geometry, tiles, scroller, zoom }: Props) {
  const [view, setView] = useState<View>({ top: 0, height: 0 });
  const dragging = useRef(false);
  const read = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setView((was) => {
      const next = { top: Math.max(0, el.scrollTop / zoom - CANVAS_TOP), height: el.clientHeight / zoom };
      return Math.abs(was.top - next.top) < 0.5 && Math.abs(was.height - next.height) < 0.5 ? was : next;
    });
  }, [scroller, zoom]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        read();
      });
    };
    read();
    el.addEventListener("scroll", onScroll, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onScroll);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [scroller, read]);

  const map = useMemo(() => minimapOf(geometry, MAP_VIEW.minimapWidth), [geometry]);
  const shown = needsMinimap(tiles, geometry.height, view.height);
  const frame = minimapFrame(map, view);

  const scrollTo = (event: PointerEvent<HTMLElement>) => {
    const el = scroller.current;
    if (!el) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const y = event.clientY - rect.top - 4;
    el.scrollTop = (scrollForMinimap(y, map, view, geometry.height) + CANVAS_TOP) * zoom;
  };

  if (!shown) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="map-minimap"
      style={{ ...MINIMAP, width: map.width, height: map.height }}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragging.current = true;
        scrollTo(event);
      }}
      onPointerMove={(event) => {
        if (dragging.current) scrollTo(event);
      }}
      onPointerUp={(event) => {
        dragging.current = false;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
    >
      <svg width={map.width} height={map.height} style={{ display: "block", overflow: "visible" }}>
        {map.boxes.map((box) => (
          <rect key={box.id} data-testid="map-minimap-box" x={box.x} y={box.y} width={Math.max(1, box.width)} height={Math.max(1, box.height)} fill="none" stroke={t.text2} strokeWidth={1} opacity={0.6} />
        ))}
        <rect data-testid="map-minimap-frame" x={frame.x} y={frame.y} width={frame.width} height={frame.height} fill={t.evidence} fillOpacity={0.18} stroke={t.evidence} strokeWidth={1.5} />
      </svg>
    </div>
  );
}
