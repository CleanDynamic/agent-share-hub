/* CS-10, CS-13b: a step, a session or a part attached to a post or a reply, drawn in full by `PieceView` (the build page's own List: the
   tile, its number, the key text on the notepad layer) with its "Open in <build>" line and the piece menu (CS-05). A reader can quote it, suggest an
   edit to it, add it to a draft or rebuild from it from where it stands.

   A reply's suggested edit is drawn the same way, marked as CS-07 marks one (words out struck through, words in highlighted, the
   word "Suggestion" or "Used" after the kind). The builder of the step sees Use this under it, which opens CS-08's flow on their own
   build; the credit lands on that build. */

import { useMemo } from "react";

import { PieceMenu } from "@/components/build/PieceMenu";
import { HelpRequestLine } from "@/components/build/HelpRequestLine";
import { PostControl } from "@/components/post/postControls";
import { PieceView } from "@/components/build/PieceView";
import { useAuth } from "@/contexts/AuthContext";
import type { PieceRef } from "@/components/build/pieceActions";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import { replyUseId } from "@/lib/openbuilds/pieceState";
import { USE_THIS_COPY } from "@/lib/build/useThis";
import { markChanges, WORK_COPY } from "@/lib/social/work";
import { PostPieceActions } from "@/pages/site/openbuilds/PostPieceActions";

import type { CardAttachment } from "./postCardModel";
import { attachmentKey } from "@/lib/openbuilds/pieceState";
import { usePieceState } from "./pieceStateContext";

type StepAttachment = Extract<CardAttachment, { kind: "step" | "piece" }>;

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
  const size = piece.size ?? "step";
  const raw = (piece.raw ?? null) as { sessions?: { key?: string }[] } | null;
  const ref: PieceRef = size === "step" ? { id: piece.nodeId ?? undefined, name: piece.place } : { key: piece.pieceKey ?? undefined, name: piece.place, ...(size === "part" ? { keys: (raw?.sessions ?? []).flatMap((entry) => (entry.key ? [entry.key] : [])) } : null) };
  const offerUse = piece.suggestion && isBuilder && state.ready && !used && piece.buildId && piece.nodeId;

  return (
    <div data-testid="attached-step" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <PostPieceActions build={build}>
      <PieceView
        testId={piece.suggestion ? "attached-suggestion" : size === "step" ? "attached-step-tile" : `attached-${size}`}
        piece={size === "step" ? { kind: "step", id: piece.nodeId ?? "" } : { kind: size, key: piece.pieceKey ?? "" }}
        build={{ id: piece.buildId, slug: piece.slug, title: piece.buildTitle ?? null }}
        by={piece.builder ?? null}
        saved={size === "step" && (piece.suggestion || !piece.raw) ? piece.snapshot : piece.raw}
        prefer={piece.suggestion ? "saved" : "live"}
        badge={piece.badge}
        name={piece.place}
        mark={piece.suggestion ? (used ? WORK_COPY.used : WORK_COPY.suggestion) : undefined}
        marked={piece.suggestion ? (marked && marked.length > 0 ? marked : null) : undefined}
        phone={phone}
        /* A plain step keeps the menu of its own tile; the head's menu is for a session, a part and a suggestion. */
        menu={size === "step" && !piece.suggestion ? null : <PieceMenu size={size} piece={ref} viewerIsBuilder={isBuilder} phone={phone} />}
      />
      </PostPieceActions>
      {/* CM-04: the attached piece of a request for help says so, linked to the post with its state. */}
      {piece.suggestion ? null : <HelpRequestLine size={size} id={size === "step" ? piece.nodeId : piece.pieceKey} />}
      {offerUse ? (
        <div>
          <PostControl to={`/compose/${piece.buildId}?use=${encodeURIComponent(replyUseId(piece.postId, piece.position))}`}>{USE_THIS_COPY.button}</PostControl>
        </div>
      ) : null}
    </div>
  );
}

