/* CS-10: a step attached to a post or a reply, drawn as the composer's tile (`PieceTile`: the tile, its number, the key text on the
   notepad layer) with its origin line ("from Café homepage by @ana") and the piece menu (CS-05). A reader can quote it, suggest an
   edit to it, add it to a draft or rebuild from it from where it stands.

   A reply's suggested edit is drawn the same way, marked as CS-07 marks one (words out struck through, words in highlighted, the
   word "Suggestion" or "Used" after the kind). The builder of the step sees Use this under it, which opens CS-08's flow on their own
   build; the credit lands on that build. */

import { useMemo } from "react";

import { PieceMenu } from "@/components/build/PieceMenu";
import { PostControl } from "@/components/post/postControls";
import { PieceTile } from "@/components/social/PieceTile";
import { useAuth } from "@/contexts/AuthContext";
import { pieceAddress } from "@/lib/build/addresses";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import { replyUseId } from "@/lib/openbuilds/pieceState";
import { PageLink } from "@/lib/routing/PageLink";
import { USE_THIS_COPY } from "@/lib/build/useThis";
import { markChanges, WORK_COPY } from "@/lib/social/work";
import { t } from "@/lib/theme/tokens";
import { QUIET_LINE } from "@/pages/site/compose/tileRecipes";
import { PostPieceActions } from "@/pages/site/openbuilds/PostPieceActions";

import type { CardAttachment } from "./postCardModel";
import { attachmentKey } from "@/lib/openbuilds/pieceState";
import { usePieceState } from "./pieceStateContext";

type StepAttachment = Extract<CardAttachment, { kind: "step" }>;

export function AttachedStep({ attachment, phone = false }: { attachment: StepAttachment; phone?: boolean }) {
  const { piece } = attachment;
  const { user } = useAuth();
  const state = usePieceState();
  const isBuilder = Boolean(user?.id && piece.builderId && piece.builderId === user.id);
  const used = state.used.has(attachmentKey(piece.postId, piece.position));

  const build = useMemo(() => {
    const nodes: CardNode[] = piece.nodeId ? [{ id: piece.nodeId, build_id: piece.buildId ?? "", parent_id: null, type: piece.snapshot.type, title: piece.snapshot.title, position: null, is_gap: false, tested: null, setup: null, step: null, text: piece.snapshot.payload.text ?? "", session: null }] : [];
    return {
      buildId: piece.slug ? piece.buildId : null,
      slug: piece.slug,
      nodes,
      // A published step is read again as it is now; a draft's copy goes as it was copied. A suggestion is not the builder's work: the step it edits is.
      toCopy: (nodeId: string) => (piece.buildId && piece.slug ? { kind: "published" as const, buildId: piece.buildId, nodeId } : { kind: "copy" as const, snapshot: { ...piece.snapshot } }),
    };
  }, [piece]);

  const marked = piece.suggestion ? markChanges(piece.snapshot.was?.payload.text ?? "", piece.snapshot.payload.text ?? "") : null;
  const to = piece.slug && piece.nodeId ? pieceAddress(piece.slug, { kind: "node", id: piece.nodeId }) : null;
  const offerUse = piece.suggestion && isBuilder && state.ready && !used && piece.buildId && piece.nodeId;

  return (
    <div data-testid="attached-step" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <PieceTile
        testId={piece.suggestion ? "attached-suggestion" : "attached-step-tile"}
        badge={piece.badge}
        name={piece.place}
        snapshot={piece.snapshot}
        mark={piece.suggestion ? (used ? WORK_COPY.used : WORK_COPY.suggestion) : null}
        marked={marked && marked.length > 0 ? marked : null}
        phone={phone}
        menu={
          <PostPieceActions build={build}>
            <PieceMenu size="step" piece={{ id: piece.nodeId ?? undefined, name: piece.place }} viewerIsBuilder={isBuilder} phone={phone} />
          </PostPieceActions>
        }
        note={
          piece.origin ? (
            <p data-testid="piece-origin" style={{ ...QUIET_LINE, margin: 0 }}>
              {to ? (
                <PageLink to={to} style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>
                  {piece.origin}
                </PageLink>
              ) : (
                piece.origin
              )}
            </p>
          ) : null
        }
      />
      {offerUse ? (
        <div>
          <PostControl to={`/compose/${piece.buildId}?use=${encodeURIComponent(replyUseId(piece.postId, piece.position))}`}>{USE_THIS_COPY.button}</PostControl>
        </div>
      ) : null}
    </div>
  );
}

