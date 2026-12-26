// RP-03: how any Repost button, menu or viewer opens the one window. `RepostProvider` holds the window, so it opens over whatever is on the
// screen and gives the place back when it closes.

import { createContext, useContext } from "react";

import type { RepostTarget } from "@/lib/reposts/types";

/** What was pressed: a thing, and for a build's, a session's or a step's, the build's address. */
export interface RepostThing {
  target: RepostTarget;
  slug?: string | null;
}

export interface Reposts {
  /** Open the window on it. */
  open: (thing: RepostThing) => void;
  /** Take a plain repost of it back. */
  undo: (thing: RepostThing) => void;
}

export const RepostsContext = createContext<Reposts | null>(null);

/** Null where no provider stands: a page drawn on its own has no Repost button. */
export const useReposts = (): Reposts | null => useContext(RepostsContext);
