/**
 * VW-04: the build's live result: which result can be opened, the step that deployed it, and how its app stands on the stage. PURE.
 */

import type { ReaderResult } from "./readerSteps";
import type { ResultLink } from "./graph";

/** The address of a deployed app; null for every other kind of result, and for one with no address. */
export const liveLinkOf = (result: Pick<ReaderResult, "facts"> | null | undefined): ResultLink | null => (result?.facts.detail?.kind === "deployed" ? result.facts.link : null);

/** Whether a browser lets this page frame that address at all: not a plain http one on an https page. */
export const canBeFramed = (url: string, page: string = window.location.protocol): boolean => !(page === "https:" && url.startsWith("http:"));

export type AppWidth = "desktop" | "phone";

interface Sizes {
  desktop: { width: number; height: number; radius: number };
  phone: { width: number; height: number; radius: number; edge: number };
}

export interface AppFrame {
  /** The app's own size, before it is scaled. */
  width: number;
  height: number;
  scale: number;
  /** Where its left edge stands in the room. */
  left: number;
  radius: number;
}

/** The app at a width, as large as the room allows inside its edge (`side`: how much of that edge shows at its sides). Desktop fills the room's height; Phone is never larger than a phone. */
export function appFrameOf(at: AppWidth, room: { width: number; height: number }, sizes: Sizes, side: number = sizes.phone.edge): AppFrame {
  const { edge } = sizes.phone;
  const across = Math.max(0, room.width - 2 * side);
  const down = Math.max(0, room.height - 2 * edge);
  const { width, radius } = sizes[at];
  const scale = at === "desktop" ? Math.min(1, across / width, down / sizes.desktop.height) : Math.min(1, across / width);
  const height = scale > 0 ? (at === "desktop" ? down / scale : Math.min(sizes.phone.height, down / scale)) : 0;
  return { width, height, scale, left: (room.width - width * scale) / 2, radius };
}
