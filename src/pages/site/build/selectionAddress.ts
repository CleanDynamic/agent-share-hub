/* CN-11 H33: one selection across a build's List, its Map and its address.

   The step selected is the address's piece (`#node-<id>`, CS-06), written over the entry the reader is on, without the router
   hearing of it: nothing scrolls and Back still leaves the page. So a reload, and a copied address, come back to the step. */

import { useEffect, useRef } from "react";

import { shownInFull } from "@/pages/site/compose/stepFull";
import { scrollBehavior } from "@/lib/theme/motion";

import { parseAddress, pieceHash } from "@/lib/build/addresses";

/** The step the address names now, or null. */
export function addressedStep(): string | null {
  const at = parseAddress(window.location.hash);
  return at?.kind === "node" ? at.id : null;
}

/** Writes the step selected to the address. Letting go of it takes it off again; an address that names anything else is left alone. */
export function writeSelection(id: string | null): void {
  if (id === addressedStep()) return;
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, "", `${pathname}${search}${id ? pieceHash({ kind: "node", id }) : ""}`);
}

/** Keeps the address on the step selected. A page that opens with nothing selected leaves its address as it was. */
export function useSelectionAddress(selectedId: string | null, enabled = true): void {
  const before = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || before.current === selectedId) return;
    before.current = selectedId;
    writeSelection(selectedId);
  }, [selectedId, enabled]);
}

/** A tile comes to the middle, on the List and on a map alike; one shown in full, taller than the window, lands on its top (BP-04). */
export function landOnTile(tile: HTMLElement): void {
  tile.scrollIntoView?.({ behavior: scrollBehavior(), block: shownInFull(tile) ? "start" : "center" });
}

/** A step's tile on a map: the moments Map, or the canvas and the phone's stack. */
export const mapTileOf = (id: string): HTMLElement | null => {
  const key = CSS.escape(id);
  return document.querySelector<HTMLElement>(`[data-tile-wrap="${key}"], [data-testid="map-tile"][data-tile-id="${key}"]`);
};

/** Land on a tile once it is drawn and still: a map is loaded when it is first chosen, and a phone's is then shrunk to fit. Gives up after `forMs`; returns the stop. */
export function landWhenDrawn(find: () => HTMLElement | null, forMs = 5000): () => void {
  let frame = 0;
  let before: number | null = null;
  const until = Date.now() + forMs;
  const look = () => {
    const tile = find();
    const at = tile ? Math.round(tile.getBoundingClientRect().top + window.scrollY) : null;
    if (tile && at === before) return landOnTile(tile);
    before = at;
    if (Date.now() < until) frame = window.requestAnimationFrame(look);
  };
  frame = window.requestAnimationFrame(look);
  return () => window.cancelAnimationFrame(frame);
}
