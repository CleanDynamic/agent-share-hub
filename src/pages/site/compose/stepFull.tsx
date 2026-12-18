/* BP-04 (BP README Decisions 4 and 5): a step shown in full, in place, on the build page. The page holds which steps are shown in
   full (`StepsFullContext`), so Expand all can open every one and Collapse all close them, and a step keeps its state while its
   session folds and opens again. Each tile reads its own state (`useTileFull`), and so does every tile inside it: a grouped step in
   full shows each of its tiles in full. Without the page's context (the composer, the map) nothing here draws or changes. */

import { createContext, useContext, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { textStep } from "@/lib/theme/type";

import { SHOW_ALL, showAllStyle } from "./tileRecipes";

export const SHOW_ALL_COPY = { more: "Show all", less: "Show less" } as const;

export interface StepsFull {
  isFull: (id: string) => boolean;
  toggle: (id: string) => void;
  /** LC-04 (Decision 6): Expand all is on. Collapse all is the one control then, so a step shown in full draws no Show less. */
  all?: boolean;
}

/** The build page's steps shown in full. Null everywhere else. */
export const StepsFullContext = createContext<StepsFull | null>(null);

const TileFullContext = createContext(false);

/** Whether the tile this is drawn in is shown in full. */
export const useTileFull = (): boolean => useContext(TileFullContext);

/** A top-level tile's state, for the tile and everything inside it. */
export function TileFullScope({ id, children }: { id: string; children: ReactNode }) {
  const steps = useContext(StepsFullContext);
  if (!steps) return <>{children}</>;
  return <TileFullContext.Provider value={steps.isFull(id)}>{children}</TileFullContext.Provider>;
}

/** Show all, then Show less, at a step's foot. It neither selects the tile nor opens its window. */
export function ShowAll({ id, phone, label }: { id: string; phone: boolean; label: string }) {
  const steps = useContext(StepsFullContext);
  const full = useTileFull();
  if (!steps) return null;
  /* LC-04 (Decision 6): no Show less while Expand all is on. The mark keeps saying the step is shown in full (`shownInFull`), and
     takes no room: a hidden element is no flex item, so the gap it would have needed goes too (R6). */
  if (full && steps.all) return <span data-shown-full="" hidden />;
  return (
    <Button
      variant="secondary"
      size={phone ? SHOW_ALL.phone : SHOW_ALL.desktop}
      fontSize={textStep.meta}
      data-testid="show-all"
      aria-expanded={full}
      aria-label={`${full ? SHOW_ALL_COPY.less : SHOW_ALL_COPY.more}: ${label}`}
      onClick={(event) => {
        event.stopPropagation();
        steps.toggle(id);
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      style={showAllStyle(phone)}
    >
      {full ? SHOW_ALL_COPY.less : SHOW_ALL_COPY.more}
    </Button>
  );
}

/** Whether a step's card on the page is shown in full: an address to it then lands on its top, not its middle. */
export const shownInFull = (card: Element): boolean => Boolean(card.querySelector(':scope > [data-testid="show-all"][aria-expanded="true"], :scope > [data-shown-full]'));
