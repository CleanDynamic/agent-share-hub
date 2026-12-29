/* CS-07: what the comment box needs to know about the pieces of a build. The build page builds one `PieceDirectory` (from the steps the
   reader sees, the sessions and the parts) and hands it to `Comments`; the comment box asks it what a piece is called and what it
   looks like now. */

import type { PieceRef } from "@/components/build/pieceActions";
import type { WorkSize } from "@/lib/openbuilds/types";
import type { PieceKey, PieceSnapshot } from "@/lib/social";

export interface PieceView {
  key: PieceKey;
  size: WorkSize;
  /** "Step 4", "Session 2", "Part 1 · Design": how a comment's label and a tile's name say it. */
  name: string;
  /** TR-03: for a piece inside a step, where it is: "4.2 · Code · Step 4". Absent for a step, a session and a part, whose name says it. */
  place?: string;
  /** "4", "S2", "P1": the number badge's text. */
  badge: string;
  /** The step's title, for "from Step 6 · Deploy"; null for a session or part. */
  title: string | null;
  /** The piece as it is now. */
  snapshot: PieceSnapshot;
  /** What its piece menu acts on. */
  ref: PieceRef;
  /** SW-03a P1: for a step, the tiles of its group another step also holds, by tile id, with those steps' numbers. */
  reach?: Readonly<Record<string, readonly string[]>>;
}

/** What a chip and a line say a piece is "on": where it is inside its step, else its name. */
export const placeOf = (view: PieceView | null | undefined): string | null => view?.place ?? view?.name ?? null;

export interface PieceDirectory {
  get: (key: PieceKey) => PieceView | null;
  /** Every step, in order, for the output's "from step" choice. */
  steps: readonly PieceView[];
}

/** What a press of Comment or Suggest an edit asks the box to do: `at` makes a repeat press new. */
export interface CommentRequest {
  at: number;
  piece: PieceKey;
  /** `quote`: Comment on this piece, with the piece quoted; `suggest`: Suggest an edit; `output`: CN-12, an output from the step attached. */
  mode: "quote" | "suggest" | "output";
  /** A session's first step: where a comment on the session is attached until the migration lets sessions hold their own. */
  firstStep?: string | null;
  /** RE-15: with `output`, what the box opens holding. It is theirs to change, and nothing is posted until they press it. */
  text?: string;
}
