/* RP-08: RP-05's Attach work menu and its tiles, in a comment box. A piece is chosen once; a draft's is the copy readers will get, and the box
   says the rest of the draft stays private. */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { DraftStaysPrivate, OwnWorkInBox as WorkInBox } from "@/components/reposts/OwnWork";
import { useOwnWork } from "@/components/reposts/useOwnWork";
import { useAuth } from "@/contexts/AuthContext";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { isWork } from "@/lib/reposts/ownWork";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { AttachWorkMenu } from "@/pages/site/openbuilds/AttachWorkMenu";
import { REPLY_PIECES_MAX, pieceKey, type ReplyPiece } from "@/pages/site/openbuilds/sendReply";

import { TextTrigger } from "./commentControls";
import type { OwnWorkInBox } from "./useOwnWorkInBox";

/** Drawn at the first press, so it opens as it arrives, from a button that has the focus to give back. */
export default function CommentAttachMenu({ box, phone, style }: { box: OwnWorkInBox; phone: boolean; style?: CSSProperties }) {
  const { user } = useAuth();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    setOpen(true);
  }, []);

  const { pieces, set, say } = box;
  const chosen = useMemo(() => new Set(pieces.map((piece) => pieceKey(piece.input))), [pieces]);
  const attach = ({ input, tag }: ReplyPiece) => {
    if (!isWork(input) || chosen.has(pieceKey(input))) return;
    // `build_comment_work` holds a build, a session or a step.
    if (input.kind === "part") return say(REPOST_COPY.comment.noPart);
    if (pieces.length >= REPLY_PIECES_MAX) return say(REPOST_COPY.comment.tooMany(REPLY_PIECES_MAX));
    set([...pieces, { input, name: tag ?? null }]);
  };
  const toggle = (piece: ReplyPiece) => {
    const key = pieceKey(piece.input);
    if (chosen.has(key)) set(pieces.filter((one) => pieceKey(one.input) !== key));
    else attach(piece);
  };
  return (
    <AttachWorkMenu
      userId={user?.id ?? ""}
      chosen={chosen}
      onToggle={toggle}
      onAdd={attach}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <TextTrigger ref={button} phone={phone} data-testid="comment-attach" style={style}>
          {REPOST_COPY.attach}
        </TextTrigger>
      }
    />
  );
}

/** Each piece as readers will see it, with a button that takes it out. */
export function ChosenWork({ box, phone, raised }: { box: OwnWorkInBox; phone: boolean; raised: boolean }) {
  const { pieces, set } = box;
  const reads = useOwnWork(pieces);
  return (
    <div data-testid="comment-chosen" style={{ display: "flex", flexDirection: "column", gap: SPACE.sm, minWidth: 0 }}>
      {reads.map((read) => (
        <WorkInBox key={pieceKey(read.piece.input)} read={read} size={phone ? "phone" : "desktop"} raised={raised} onRemove={() => set(pieces.filter((piece) => piece !== read.piece))} />
      ))}
      {reads.some((read) => read.work?.copy) ? <DraftStaysPrivate /> : null}
    </div>
  );
}
