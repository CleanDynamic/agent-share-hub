/* RP-08: the writer's own work in a comment box, chosen and not yet posted: which pieces, and what is said about them. What is kept is which
   piece, never what is in it. The words said are the box's own ("A comment holds 20 pieces of work.") or why the last try wasn't posted. */

import { useCallback, useState } from "react";

import { useAuth } from "@/contexts/AuthContext";
import { repostsKnown, useRepostsLive } from "@/lib/reposts/live";
import type { OwnPiece } from "@/lib/reposts/ownWork";
import { useRepostStates } from "@/lib/reposts/state";
import type { RepostTarget } from "@/lib/reposts/types";
import { commentOwnWorkThere } from "@/lib/social";
import { CommentRefusal } from "@/lib/social/postComment";

import { useKeptState } from "./keptWords";

const NONE: readonly OwnPiece[] = [];
const NOTHING: readonly RepostTarget[] = [];

export interface OwnWorkInBox {
  /** Attach work is offered, and what is attached is posted. */
  offered: boolean;
  pieces: readonly OwnPiece[];
  set: (pieces: readonly OwnPiece[]) => void;
  said: string | null;
  say: (words: string | null) => void;
  /** Whether a failed try has words of its own, which are now said. */
  refused: (error: unknown) => boolean;
  /** Posted, or let go. */
  clear: () => void;
}

/** Whether a comment box has Attach work under it, for this reader. */
export function useOffersOwnWork(): boolean {
  const { isLoggedIn } = useAuth();
  return useRepostsLive() && isLoggedIn && commentOwnWorkThere();
}

/** For a box on a page that may have read neither its comments nor a Repost button: the first to ask whether reposts are there. */
export function useAsksForReposts(buildId: string): void {
  const { isLoggedIn } = useAuth();
  const live = useRepostsLive();
  useRepostStates(isLoggedIn && !live && repostsKnown() === null ? [{ kind: "build", buildId }] : NOTHING);
}

/** `on` is off while the box holds a quote, a suggestion or an output, which carry their own piece; what was attached waits until that has gone. */
export function useOwnWorkInBox(name: string, on = true): OwnWorkInBox {
  const offers = useOffersOwnWork();
  const [pieces, setPieces, drop] = useKeptState<readonly OwnPiece[]>(`${name} work`, NONE);
  const [said, say] = useState<string | null>(null);
  const offered = on && offers;
  const set = useCallback(
    (next: readonly OwnPiece[]) => {
      say(null);
      setPieces(next);
    },
    [setPieces],
  );
  const clear = useCallback(() => {
    set(NONE);
    drop();
  }, [set, drop]);
  const refused = useCallback((error: unknown) => {
    if (!(error instanceof CommentRefusal)) return false;
    say(error.message);
    return true;
  }, []);
  return { offered, pieces: offered ? pieces : NONE, set, said, say, refused, clear };
}
