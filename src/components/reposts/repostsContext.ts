// RP-03: how any Repost button, menu or viewer opens the one window. `RepostProvider` holds the window, so it opens over whatever is on the
// screen and gives the place back when it closes.

import { createContext, useContext } from "react";

import type { RepostTarget } from "@/lib/reposts/types";
import type { NewPostDraft } from "@/pages/site/openbuilds/sendPost";

/** What was pressed: a thing, and for a build's, a session's or a step's, the build's address. */
export interface RepostThing {
  target: RepostTarget;
  slug?: string | null;
}

/** RP-06: a post of the reader's own, to delete. */
export interface OwnPost {
  id: string;
  /** It is the first of a thread, which goes with it. */
  thread: boolean;
  /** What a repost with words is about: one fewer has reposted it. */
  about: RepostTarget | null;
}

/** RP-09: the reader's own work in a post, by its places there. */
export interface WorkInPost {
  id: string;
  positions: readonly number[];
}

export interface Reposts {
  /** The reader, or null signed out. */
  me: string | null;
  /** Open the window on it. */
  open: (thing: RepostThing) => void;
  /** Take a plain repost of it back. */
  undo: (thing: RepostThing) => void;
  /** RP-06: ask once, then delete it. */
  remove: (post: OwnPost) => void;
  /** RP-09: ask once, then take the reader's work out of it. The words stay. */
  removeWork: (work: WorkInPost) => void;
  /** RP-08: Start a post, with this in it, over whatever is on the screen. */
  startPost: (draft: NewPostDraft) => void;
}

export const RepostsContext = createContext<Reposts | null>(null);

/** Null where no provider stands: a page drawn on its own has no Repost button. */
export const useReposts = (): Reposts | null => useContext(RepostsContext);
