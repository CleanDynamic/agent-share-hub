/* RP-08: the work on a posted comment, one RP-05 tile after another. A draft's is drawn from its copy and nothing else. Work that has gone, or
   that this reader can't open, says so in its place. */

import { COPY_PIECE_ACTIONS, PieceActionsProvider } from "@/components/build/pieceActions";
import { Gone } from "@/components/reposts/repostParts";
import { OwnWorkTile } from "@/components/reposts/OwnWork";
import { shownOwnWork } from "@/lib/reposts/commentWork";
import type { BuildComment } from "@/lib/social";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";

export default function CommentOwnWorkTiles({ comment, phone }: { comment: Pick<BuildComment, "id" | "createdAt" | "ownWork">; phone: boolean }) {
  return (
    <PieceActionsProvider value={COPY_PIECE_ACTIONS}>
      <div data-testid="comment-own" style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
        {shownOwnWork(comment).map((one) => ("gone" in one ? <Gone key={one.key}>{one.gone}</Gone> : <OwnWorkTile key={one.key} work={one} size={phone ? "phone" : "desktop"} />))}
      </div>
    </PieceActionsProvider>
  );
}
