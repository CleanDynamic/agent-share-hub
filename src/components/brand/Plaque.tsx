// The plaque: the row under a card's title that carries what rides at its end (CS-14).
//
// It used to draw two trust signals, a reproduction count and a freshness claim with a lamp. CS-14 removed both: a build is
// shared work, not a claim to be verified, so the plaque now holds only what the surface hands it (a rebuild count, a
// rebuild link) and draws nothing when there is nothing to hold. Its name, its data attributes and its sizes stay, so the
// cards that place it keep their content-order contract (BG-P09).

import type { CSSProperties, ReactNode } from "react";

/** Where the plaque is standing: on a card, on the build page, or in a list row. */
export type PlaqueSize = "card" | "header" | "row";

/** What a plaque may read of a build: its rebuild count, which a surface draws itself through `trailing`. */
export interface PlaqueBuild {
  rebuild_count?: number | null;
}

export interface PlaqueProps {
  size?: PlaqueSize;
  /** Anything the surface wants in the row: the rebuild link, the rebuild count. */
  trailing?: ReactNode;
}

const FRAME: CSSProperties = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5, minWidth: 0 };

export function Plaque({ size = "card", trailing }: PlaqueProps) {
  if (!trailing) return null;
  return (
    <div
      /* The card's content-order contract names its four parts in the DOM, and the plaque is the third. */
      data-card-part={size === "card" ? "plaque" : undefined}
      data-visual-slot="plaque"
      data-ui="plaque"
      data-plaque-size={size}
      style={FRAME}
    >
      {trailing}
    </div>
  );
}

export default Plaque;
