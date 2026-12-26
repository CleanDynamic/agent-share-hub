/* StepMenu: the `...` beside a step's title in the viewer (RP-08 Part 1). It is the piece menu, with what the row has no room for: Copy
   link, Discuss in a space, Add to a draft, Watch, Rebuild from here, in the piece menu's own order. What each does is the viewer's. */

import type { CSSProperties } from "react";

import { AboveFrame } from "@/components/post/media/AboveFrame";
import { TileOptions } from "@/pages/site/compose/tileRecipes";

import { PieceActionsProvider, type PieceActions } from "../pieceActions";
import { PieceMenu } from "../PieceMenu";
import { PIECE_MENU_COPY, type PieceItem } from "../pieceMenuModel";

/** What the row beside it doesn't hold. */
export const STEP_MENU_ITEMS: readonly PieceItem[] = ["copyLink", "discuss", "addToDraft", "watch", "rebuild"];

/** Down opens the menu from its button, where a phone's frame would take it for the next step. */
const OWN_KEYS = ["ArrowDown", "ArrowUp"];

export function StepMenu({ id, number, actions, phone, style }: { id: string; number: string; actions: PieceActions; phone: boolean; style?: CSSProperties }) {
  const name = `Step ${number}`;
  return (
    <AboveFrame keys={OWN_KEYS}>
      <PieceActionsProvider value={actions}>
        <PieceMenu size="step" piece={{ id, name }} phone={phone} trigger={<TileOptions label={PIECE_MENU_COPY.options(name)} phone={phone} data-testid="step-menu" style={style} />} />
      </PieceActionsProvider>
    </AboveFrame>
  );
}
