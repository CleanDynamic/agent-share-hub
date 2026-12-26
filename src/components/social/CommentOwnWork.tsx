/* RP-08: the writer's own work on a build's comment. Attach work stands under every comment box, what is chosen shows as the tiles readers
   will see, and a posted comment has them under its words, each opening as it does on a post (RP-05). The menu and the tiles are fetched when
   a box or a comment has a use for them: most have none. */

import { Suspense, lazy, useState, type CSSProperties } from "react";

import { AboveFrame } from "@/components/post/media/AboveFrame";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { BuildComment } from "@/lib/social";
import { t } from "@/lib/theme/tokens";
import { body } from "@/lib/theme/type";

import { TextTrigger } from "./commentControls";
import type { OwnWorkInBox } from "./useOwnWorkInBox";

const Menu = lazy(() => import("./CommentOwnWorkBox"));
const Chosen = lazy(() => import("./CommentOwnWorkBox").then((module) => ({ default: module.ChosenWork })));
const Tiles = lazy(() => import("./CommentOwnWorkTiles"));

/** Its menu is asked for at the first press. */
export function AttachToComment({ box, phone, style }: { box: OwnWorkInBox; phone: boolean; /** On the shade, its colour. */ style?: CSSProperties }) {
  const [asked, setAsked] = useState(false);
  if (!box.offered) {
    // Offered again, it waits for a press.
    if (asked) setAsked(false);
    return null;
  }
  const button = (
    <TextTrigger phone={phone} data-testid="comment-attach" aria-haspopup="dialog" onClick={() => setAsked(true)} style={style}>
      {REPOST_COPY.attach}
    </TextTrigger>
  );
  if (!asked) return button;
  return (
    <AboveFrame>
      <Suspense fallback={button}>
        <Menu box={box} phone={phone} style={style} />
      </Suspense>
    </AboveFrame>
  );
}

/** A viewer's panel is the ground a tile has on a page, so there a tile stands one step up. */
const RAISED = { ["--module" as string]: t.control };

const Place = () => <div aria-busy="true" style={{ background: t.module, borderRadius: 14, minHeight: 120 }} />;

/** What is chosen, under Attach work, and what is said about it. */
export function ChosenForComment({ box, phone, raised = false }: { box: OwnWorkInBox; phone: boolean; raised?: boolean }) {
  return (
    <>
      {box.pieces.length > 0 ? (
        <Suspense fallback={<Place />}>
          <Chosen box={box} phone={phone} raised={raised} />
        </Suspense>
      ) : null}
      {box.said ? (
        <p role="alert" data-testid="comment-refused" style={{ ...body, color: t.text, margin: 0, whiteSpace: "pre-line" }}>
          {box.said}
        </p>
      ) : null}
    </>
  );
}

/** Under a posted comment's words. */
export function CommentOwnWork({ comment, phone, raised = false }: { comment: Pick<BuildComment, "id" | "createdAt" | "ownWork">; phone: boolean; raised?: boolean }) {
  if (!comment.ownWork?.length) return null;
  return (
    <AboveFrame>
      <div style={{ minWidth: 0, ...(raised ? RAISED : null) }}>
        <Suspense fallback={<Place />}>
          <Tiles comment={comment} phone={phone} />
        </Suspense>
      </div>
    </AboveFrame>
  );
}
