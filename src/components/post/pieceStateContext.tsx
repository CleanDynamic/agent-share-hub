/* CS-10: what the post page knows about its pieces that the cards do not carry: whether the migration is applied (so a suggestion can
   be used) and which suggestions the builder already took. Absent (a list, a dev page): nothing is used and Use this is not offered. */

import { createContext, useContext } from "react";

import { NO_PIECE_STATE, type PieceState } from "@/lib/openbuilds/pieceState";

const Context = createContext<PieceState>(NO_PIECE_STATE);

export const PieceStateProvider = Context.Provider;
export const usePieceState = (): PieceState => useContext(Context);
