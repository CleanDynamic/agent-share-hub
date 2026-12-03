/* MS-13 Part 1 — the canvas's width, from its right edge. A drag snaps with `snapWidth` (narrow, standard and wide within 24px,
   otherwise 12px grid steps, between the minimum and the maximum) and shows a guide where the edge would land, so the layout
   stays still until the pointer is let go (fifty tiles measured again at every pixel of a drag would not). A width that would
   make a box narrower than the minimum is refused at the handle, naming the box. The handle is a slider for the keyboard:
   the arrow keys move it one grid column, Home and End go to the minimum and the maximum.

   The readout (in the toolbar) says the width and its preset, and the refusal while there is one. */

import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { MAP_WIDTH, presetOf, stepWidth, widthChange, type MapWidthPreset } from "@/lib/build/mapGeometry";
import type { MapLayout, TreeResult } from "@/lib/build/mapLayout";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

export const MAP_SIZE_COPY = {
  handle: "Canvas width",
  narrow: "Narrow",
  standard: "Standard",
  wide: "Wide",
  readout: (width: number, preset: MapWidthPreset | null) => (preset ? `${width} px · ${MAP_SIZE_COPY[preset]}` : `${width} px`),
  changed: (width: number, preset: MapWidthPreset | null) => `Canvas width ${MAP_SIZE_COPY.readout(width, preset)}.`,
};

export interface WidthHandleProps {
  layout: MapLayout;
  /** The editor's `apply`: one undo step. */
  apply: (result: TreeResult, sentence: string) => boolean;
  announce: (text: string) => void;
  /** What a box is called in a refusal ("Refund rules"). */
  nameOf: (boxId: string) => string;
  zoom: number;
}

/** The handle's state and its two drawings: the readout for the toolbar, and the handle for the canvas's right edge. */
export function useWidthHandle({ layout, apply, announce, nameOf, zoom }: WidthHandleProps) {
  /** While dragging: the width the pointer asks for, snapped, and why it is refused, if it is. */
  const [drag, setDrag] = useState<{ width: number; reason: string | null } | null>(null);
  /** A keyboard step that was refused: said in the readout until the next change. */
  const [refused, setRefused] = useState<string | null>(null);
  const from = useRef<{ x: number; width: number } | null>(null);

  const commit = useCallback(
    (asked: number, snap: boolean) => {
      const change = widthChange(layout, asked, nameOf, snap);
      if (change.ok === false) {
        setRefused(change.reason);
        announce(change.reason);
        return false;
      }
      setRefused(null);
      if (change.width === layout.width) return true;
      return apply({ ok: true, layout: { ...layout, width: change.width }, changed: [] }, MAP_SIZE_COPY.changed(change.width, presetOf(change.width)));
    },
    [layout, apply, announce, nameOf],
  );

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    from.current = { x: event.clientX, width: layout.width };
    setRefused(null);
    setDrag({ width: layout.width, reason: null });
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const start = from.current;
    if (!start) return;
    const change = widthChange(layout, start.width + (event.clientX - start.x) / zoom, nameOf);
    setDrag({ width: change.width, reason: change.ok === false ? change.reason : null });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    const start = from.current;
    from.current = null;
    if (!start) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    const asked = start.width + (event.clientX - start.x) / zoom;
    setDrag(null);
    commit(asked, true);
  };
  const onPointerCancel = () => {
    from.current = null;
    setDrag(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next =
      event.key === "ArrowRight" || event.key === "ArrowUp" ? stepWidth(layout.width, 1) : event.key === "ArrowLeft" || event.key === "ArrowDown" ? stepWidth(layout.width, -1) : event.key === "Home" ? MAP_WIDTH.min : event.key === "End" ? MAP_WIDTH.max : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    commit(next, false);
  };

  const shown = drag?.width ?? layout.width;
  const reason = drag?.reason ?? (drag ? null : refused);
  const preset = presetOf(shown);

  const readout = (
    <span
      data-testid="map-width-readout"
      aria-hidden={reason ? undefined : "true"}
      style={{ fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: reason ? t.lit : t.text2, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", minWidth: 96 }}
    >
      {reason ?? MAP_SIZE_COPY.readout(shown, preset)}
    </span>
  );

  /** `height` and `width` are the canvas as drawn, at its zoom, in px: the handle sits on its right edge. */
  const handle = (width: number, height: number) => (
    <>
      <div
        role="slider"
        tabIndex={0}
        data-testid="map-width-handle"
        aria-label={MAP_SIZE_COPY.handle}
        aria-orientation="horizontal"
        aria-valuemin={MAP_WIDTH.min}
        aria-valuemax={MAP_WIDTH.max}
        aria-valuenow={layout.width}
        aria-valuetext={MAP_SIZE_COPY.readout(layout.width, presetOf(layout.width))}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
        style={{ position: "absolute", left: width - 6, top: 0, width: 12, height, cursor: "ew-resize", touchAction: "none", display: "flex", justifyContent: "center", alignItems: "center" }}
      >
        <span aria-hidden="true" style={{ width: 4, height: 40, borderRadius: 2, background: t.evidence, opacity: 0.8 }} />
      </div>
      {drag ? (
        <span
          aria-hidden="true"
          data-testid="map-width-guide"
          style={{ position: "absolute", left: shown * zoom - 1, top: 0, width: 0, height, borderLeft: `2px dashed ${drag.reason ? t.lit : t.evidence}`, pointerEvents: "none" }}
        />
      ) : null}
    </>
  );

  return { readout, handle, dragging: drag !== null };
}
