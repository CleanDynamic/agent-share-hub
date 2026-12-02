/* UX-06 Part 1, CS-05: a step of the post's build, as the piece menu. PURE: callbacks in, nothing read.

   The tile's own content, then `2 replies` (11.5 `--text2`) under its title when the step has replies. Pressing it opens the piece
   menu (`PieceMenu`), the same items in the same order as on every piece; what they do is the page's (`PieceActionsProvider`). */

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

import { PieceMenu } from "@/components/build/PieceMenu";
import type { StripTileData } from "@/components/vision/StepStripTiles";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

/** The tile as a menu's trigger: padded as a pressable tile is, with the app's focus ring. */
const TileTrigger = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function TileTrigger({ children, ...rest }, ref) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({ onPointerDown: rest.onPointerDown as never, onFocus: rest.onFocus as never, onBlur: rest.onBlur as never });
  return (
    <button
      ref={ref}
      type="button"
      {...rest}
      {...handlers}
      style={{ display: "block", boxSizing: "border-box", width: "100%", padding: "10px 12px", background: "none", border: 0, borderRadius: r.control, textAlign: "left", color: "inherit", font: "inherit", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {children}
    </button>
  );
});

export interface StepMenuProps {
  tile: StripTileData;
  inner: ReactNode;
  replies: number;
  onReplyOn: () => void;
  onShowReplies: () => void;
}

/** CS-05: the tile opens the piece menu. In a post the third item is Reply on this step, and Show replies on this step follows a separator. */
export function PostStepMenu({ tile, inner, replies, onReplyOn, onShowReplies }: StepMenuProps) {
  const head = [tile.number, tile.kind].filter(Boolean).join(" · ");
  return (
    <PieceMenu
      size="step"
      piece={{ id: tile.id, name: head }}
      post={{ onReply: onReplyOn, onShowReplies }}
      trigger={
        <TileTrigger aria-label={`${head}, ${tile.title}${replies > 0 ? `, ${replies} ${replies === 1 ? "reply" : "replies"}` : ""}`}>
          {inner}
          {replies > 0 ? <div style={{ fontFamily: FIGTREE, fontSize: 13, color: t.text2, marginTop: 2 }}>{`${replies} ${replies === 1 ? "reply" : "replies"}`}</div> : null}
        </TileTrigger>
      }
    />
  );
}
