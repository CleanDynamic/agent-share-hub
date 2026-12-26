/* StepMenu: the `...` beside a step's title in the viewer (RP-08 Part 1). It is the piece menu, with what the row has no room for: Copy
   link, Discuss in a space, Add to a draft, Watch, Rebuild from here, in the piece menu's own order. What each does is the viewer's.

   The menu is drawn above the viewer and is still inside it for React, so what is pressed or typed there would reach the frame: a drag on it
   would move the step, and so would the arrow keys. */

import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

import { TileOptions } from "@/pages/site/compose/tileRecipes";

import { PieceActionsProvider, type PieceActions } from "../pieceActions";
import { PieceMenu } from "../PieceMenu";
import { PIECE_MENU_COPY, type PieceItem } from "../pieceMenuModel";

/** What the row beside it doesn't hold. */
export const STEP_MENU_ITEMS: readonly PieceItem[] = ["copyLink", "discuss", "addToDraft", "watch", "rebuild"];

const fromMenu = (event: KeyboardEvent | PointerEvent) => !event.currentTarget.contains(event.target as Node);
const keep = (event: PointerEvent) => {
  if (fromMenu(event)) event.stopPropagation();
};
const keepKeys = (event: KeyboardEvent) => {
  // Down opens the menu from its button, where a phone's frame would take it for the next step.
  if (fromMenu(event) || event.key === "ArrowDown" || event.key === "ArrowUp") event.stopPropagation();
};

export function StepMenu({ id, number, actions, phone, style }: { id: string; number: string; actions: PieceActions; phone: boolean; style?: CSSProperties }) {
  const name = `Step ${number}`;
  return (
    <span style={{ display: "contents" }} onKeyDown={keepKeys} onPointerDown={keep} onPointerMove={keep} onPointerUp={keep}>
      <PieceActionsProvider value={actions}>
        <PieceMenu size="step" piece={{ id, name }} phone={phone} trigger={<TileOptions label={PIECE_MENU_COPY.options(name)} phone={phone} data-testid="step-menu" style={style} />} />
      </PieceActionsProvider>
    </span>
  );
}
