/* WD-04 Part 3: a row in a window and the tab on its tile agree. Pointing at or focusing one outlines the other with the site's
   focus ring (`focusRing`), where it is in view. No motion. A row says which step's window it is in (`data-edge-of`), a tile which
   step it draws (`data-edge-step`), so the same file used by two steps links the right two. */

import { focusRing } from "@/lib/theme/focus";

const RING = ["outlineColor", "outlineWidth", "outlineOffset", "outlineStyle"] as const;

function paint(element: Element | null, on: boolean): void {
  if (!(element instanceof HTMLElement)) return;
  for (const key of RING) element.style[key] = on ? String(focusRing[key]) : "";
  if (on) element.setAttribute("data-linked", "true");
  else element.removeAttribute("data-linked");
}

const esc = (value: string): string => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&"));

/** From a window's row to the matching tab on the tile behind it. */
export function linkTab(stepId: string, key: string, on: boolean): void {
  paint(document.querySelector(`[data-edge-step="${esc(stepId)}"] [data-edge-tab="${esc(key)}"], [data-tile-wrap="${esc(stepId)}"] [data-edge-tab="${esc(key)}"]`), on);
}

/** From a tab on a tile to the matching row in the open window. */
export function linkRow(stepId: string, key: string, on: boolean): void {
  paint(document.querySelector(`[data-edge-of="${esc(stepId)}"][data-edge-row="${esc(key)}"]`), on);
}

/** The step a tile draws, from a tab on it: the List's wrapper names it (`data-edge-step`), the Map's tile does (`data-tile-wrap`). */
export function stepOfTab(tab: Element): string | null {
  const wrap = tab.closest("[data-edge-step], [data-tile-wrap]");
  return wrap?.getAttribute("data-edge-step") ?? wrap?.getAttribute("data-tile-wrap") ?? null;
}
