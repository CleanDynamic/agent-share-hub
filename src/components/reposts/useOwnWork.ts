// RP-05: the pieces in a box, each read the way it will be posted. A piece from a draft is the copy readers will get.

import { useQueries } from "@tanstack/react-query";

import { cantCopyLine } from "@/lib/openbuilds/copyKept";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { refOf, type OwnPiece, type OwnWork } from "@/lib/reposts/ownWork";
import { readOwnWork } from "@/lib/reposts/readOwnWork";

export interface OwnWorkRead {
  piece: OwnPiece;
  /** Null while it is read, when it isn't there any more, and when it can't be copied. */
  work: OwnWork | null;
  waiting: boolean;
  /** Why there is no tile, when there is more to say than that it has gone. */
  words: string | null;
}

export function useOwnWork(pieces: readonly OwnPiece[]): OwnWorkRead[] {
  return useQueries({
    queries: pieces.map(({ input }) => ({
      queryKey: ["reposts", "ownWork", input.kind, input.buildId, refOf(input)],
      queryFn: () => readOwnWork(input),
      // Read again whenever the box is opened or come back to: the draft may have been edited since.
      staleTime: 0,
      retry: (count: number, error: unknown) => !cantCopyLine(error) && count < 2,
    })),
    combine: (answers) => answers.map((answer, i) => ({ piece: pieces[i], work: answer.data ?? null, waiting: answer.isPending, words: answer.isError && !answer.data ? (cantCopyLine(answer.error) ?? REPOST_COPY.own.unread) : null })),
  });
}
