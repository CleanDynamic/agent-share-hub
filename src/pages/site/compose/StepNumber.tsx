/* A step's number in its tile's head. RP-08: where a session is read whole, a step's number opens that step on its own; everywhere else
   it is the plain badge. The place says so (`StepNumberContext`); the tile doesn't know. */

import { createContext, useContext, type ReactNode } from "react";

import { PIECE_MENU_COPY } from "@/components/build/pieceMenuModel";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";

import { NumberBadge } from "./tileRecipes";

export interface StepNumberPress {
  /** Whether this one opens: a step of the session, not a piece inside one. */
  opens: (id: string) => boolean;
  onOpen: (id: string, from: HTMLElement) => void;
}

export const StepNumberContext = createContext<StepNumberPress | null>(null);

export function StepNumber({ id, number, selected, children }: { id: string; number: string; selected: boolean; children: ReactNode }) {
  const press = useContext(StepNumberContext);
  const badge = <NumberBadge selected={selected}>{children}</NumberBadge>;
  return press?.opens(id) ? <OpenNumber number={number} onOpen={(from) => press.onOpen(id, from)}>{badge}</OpenNumber> : badge;
}

function OpenNumber({ number, onOpen, children }: { number: string; onOpen: (from: HTMLElement) => void; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-hit=""
      data-testid="open-step"
      aria-label={PIECE_MENU_COPY.openStep(number)}
      title={PIECE_MENU_COPY.openStep(number)}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(event.currentTarget);
      }}
      {...handlers}
      style={{ appearance: "none", border: 0, margin: 0, padding: 0, background: "none", flexShrink: 0, display: "inline-flex", borderRadius: r.chip, cursor: "pointer", outline: "none", filter: state.hovered ? "brightness(1.08)" : undefined, ...ring(state.focusVisible) }}
    >
      {children}
    </button>
  );
}
