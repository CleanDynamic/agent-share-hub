// viewerMotion: the two moves both full screen viewers make as they open (PV-02, PV-04, ST-02).

import { prefersReducedMotion, STANDARD } from "@/lib/theme/motion";

import { VIEWER_TIMING } from "./viewerRecipe";

export const noMotion = () => prefersReducedMotion();
/** A length of time, or none under reduced motion. */
export const ms = (n: number) => (noMotion() ? 0 : n);

/**
 * What was pressed grows from its place on the page to its place in the viewer. `scale` keeps its shape (a picture); `box` takes the
 * pressed card's own width and height, because a step's card on the page and in the viewer are not the same shape.
 */
export function growFrom(from: HTMLElement | null | undefined, to: HTMLElement | null | undefined, grow: "scale" | "box" = "scale"): void {
  const a = from?.getBoundingClientRect();
  const b = to?.getBoundingClientRect();
  if (!to || !a || !b || b.width === 0 || a.width === 0) return;
  const x = a.width / b.width;
  const y = grow === "box" && b.height > 0 ? a.height / b.height : x;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  to.animate?.([{ transform: `translate(${dx}px, ${dy}px) scale(${grow === "box" ? `${x}, ${y}` : x})` }, { transform: "none" }], { duration: VIEWER_TIMING.open, easing: STANDARD });
}

/** Everything round what grows (`data-viewer-rest`) fades in over the second half of the opening. */
export function fadeRest(root: HTMLElement | null): void {
  for (const el of root?.querySelectorAll<HTMLElement>("[data-viewer-rest]") ?? []) {
    el.animate?.([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: VIEWER_TIMING.open, easing: STANDARD });
  }
}
