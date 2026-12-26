/* CS-10, CS-13b: a step, a session or a part attached to a post or a reply, drawn in full by `PieceView` (the build page's own List: the
   tile, its number, the key text on the notepad layer) with its "Open in <build>" line and the piece menu (CS-05). A reader can quote it, suggest an
   edit to it, add it to a draft or rebuild from it from where it stands.

   A reply's suggested edit is drawn the same way, marked as CS-07 marks one (words out struck through, words in highlighted, the
   word "Suggestion" or "Used" after the kind). The builder of the step sees Use this under it, which opens CS-08's flow on their own
   build; the credit lands on that build.

   RP-05: a piece of a draft is the copy that was made of it, drawn as a repost's own work is (`OwnWorkTile`): its draft's title and day,
   and a press opens the copy. It never turns into the live piece once the draft is posted. */

import { Suspense, lazy, useMemo, type ReactNode } from "react";

import { PieceMenu } from "@/components/build/PieceMenu";
import { PostControl } from "@/components/post/postControls";
import { PieceView } from "@/components/build/PieceView";
import { ChangedSince } from "@/components/build/pieceParts";
import { useAuth } from "@/contexts/AuthContext";
import type { PieceRef } from "@/components/build/pieceActions";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import { replyUseId } from "@/lib/openbuilds/pieceState";
import { USE_THIS_COPY } from "@/lib/build/useThis";
import { markChanges, WORK_COPY } from "@/lib/social/work";
import { PostPieceActions } from "@/pages/site/openbuilds/PostPieceActions";

import type { AttachedPiece, CardAttachment } from "./postCardModel";
import type { OwnWork } from "@/lib/reposts/ownWork";
import { attachmentKey } from "@/lib/openbuilds/pieceState";
import { hiddenWorkLine } from "@/lib/openbuilds/spaceRoles";
import { usePieceState } from "./pieceStateContext";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { pieceAddress } from "@/lib/build/addresses";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { QUIET_LINE } from "@/pages/site/compose/tileRecipes";

/** CM-06 Part 5: the words around a reply's suggested edit. */
export const SUGGESTED_EDIT_COPY = {
  label: "Suggested edit",
  to: (step: string, build: string | null) => (build ? `to Step ${step} of ${build}` : `to Step ${step}`),
  compare: "Compare with the original",
  open: "Open the original step",
  usedIn: (build: string) => `Used in ${build}`,
} as const;

const line13 = (color: string, weight = 400) => ({ margin: 0, fontFamily: FIGTREE, fontSize: 13, fontWeight: weight, lineHeight: "20px", color });

function UnderLink({ children, to, onClick }: { children: string; to?: string; onClick?: () => void }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement & HTMLButtonElement>();
  const style = { ...line13(state.hovered ? t.text : t.text2), padding: 0, background: "none", border: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.control, ...ring(state.focusVisible) };
  return to ? (
    <PageLink to={to} {...handlers} style={style}>
      {children}
    </PageLink>
  ) : (
    <button type="button" onClick={onClick} {...handlers} style={style}>
      {children}
    </button>
  );
}

type StepAttachment = Extract<CardAttachment, { kind: "step" | "piece" }>;

export const HIDDEN_WORK_COPY = { review: "Ask for a review", reviewAsked: "Review asked for", unhide: "Unhide" } as const;

/** CM-10: a hidden piece, to its author and the space's moderators: "Hidden by a moderator. Reason: <reason>." Nobody else gets the row. */
function HiddenWorkNotice({ postId, position, hidden }: { postId: string; position: number; hidden: { reason: string; reviewAsked: boolean } }) {
  const work = usePieceState().work;
  const author = work?.isAuthor(postId) ?? false;
  return (
    <div data-testid="hidden-work" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "12px 16px", borderRadius: r.control, background: t.control }}>
      <p style={line13(t.text2)}>{hiddenWorkLine(hidden.reason)}</p>
      <div style={{ display: "flex", gap: 16 }}>
        {author ? hidden.reviewAsked ? <span style={line13(t.label)}>{HIDDEN_WORK_COPY.reviewAsked}</span> : work?.askReview ? <UnderLink onClick={() => work.askReview?.(postId, position)}>{HIDDEN_WORK_COPY.review}</UnderLink> : null : null}
        {work?.unhide ? <UnderLink onClick={() => work.unhide?.(postId, position)}>{HIDDEN_WORK_COPY.unhide}</UnderLink> : null}
      </div>
    </div>
  );
}

const OwnWorkTile = lazy(() => import("@/components/reposts/OwnWork"));

/** RP-05: a draft's piece, from its copy. It has no address, so its menu has nothing that needs one: Copy, Add to a draft, Report and Hide. */
function AttachedCopy({ piece, after, report, hide }: { piece: AttachedPiece & { work: OwnWork }; after?: ReactNode; report?: () => void; hide?: () => void }) {
  const phone = useIsPhone();
  const { work } = piece;
  const whole = work.of === "session" || work.of === "part" ? work.of : null;
  const build = useMemo(() => {
    const { copy } = work;
    const nodes: CardNode[] = work.of === "step" ? [{ id: work.ref ?? "copied", build_id: "", parent_id: null, type: piece.snapshot.type, title: piece.snapshot.title, position: null, is_gap: false, tested: null, setup: null, step: null, text: piece.snapshot.payload.text ?? "", session: null }] : [];
    return { buildId: null, slug: null, nodes, toCopy: () => (copy ? { kind: "copy" as const, snapshot: copy } : null) };
  }, [work, piece.snapshot]);
  return (
    <div data-testid="attached-copy" style={{ minWidth: 0 }}>
      <PostPieceActions build={build} report={report} hide={hide}>
        <Suspense fallback={<div aria-busy="true" style={{ background: t.module, borderRadius: 14, minHeight: 160 }} />}>
          <OwnWorkTile work={work} size={phone ? "phone" : "desktop"} menu={whole && (report || hide) ? <PieceMenu size={whole} piece={{ key: work.ref ?? undefined, name: piece.place }} phone={phone} /> : undefined} />
        </Suspense>
      </PostPieceActions>
      {after ? <p style={{ ...QUIET_LINE, marginTop: 8 }}>{after}</p> : null}
    </div>
  );
}

export function AttachedStep({ attachment, phone = false, after }: { attachment: StepAttachment; phone?: boolean; /** CN-06: a link after "Open in the build". */ after?: ReactNode }) {
  const { piece } = attachment;
  const { user } = useAuth();
  const state = usePieceState();
  const hidden = state.work?.hidden.get(attachmentKey(piece.postId, piece.position)) ?? null;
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
  if (hidden) return <HiddenWorkNotice postId={piece.postId} position={piece.position} hidden={hidden} />;
  const report = state.work?.report ? () => state.work?.report?.(piece.postId, piece.position, piece.place) : undefined;
  const hide = state.work?.hide ? () => state.work?.hide?.(piece.postId, piece.position, piece.place) : undefined;
  if (piece.work?.copy) return <AttachedCopy piece={{ ...piece, work: piece.work }} after={after} report={report} hide={hide} />;
  const offerUse = piece.suggestion && isBuilder && state.ready && !used && piece.buildId && piece.nodeId;

  // CM-06 Part 5: a suggestion says what it is and what it edits, and under it where to see the original and where it was used.
  const original = piece.suggestion && piece.nodeId ? pieceAddress(piece.slug, { kind: "node", id: piece.nodeId }) : null;
  const usedIn = piece.suggestion && used && piece.slug && piece.buildTitle ? piece.buildTitle : null;

  return (
    <div data-testid="attached-step" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      {piece.suggestion ? (
        <p data-testid="suggested-edit-label" style={{ ...line13(t.label), display: "flex", flexWrap: "wrap", gap: 8 }}>
          <span style={line13(t.text2, 500)}>{SUGGESTED_EDIT_COPY.label}</span>
          <span>{piece.badge && piece.badge !== "·" ? SUGGESTED_EDIT_COPY.to(piece.badge, piece.buildTitle ?? null) : piece.buildTitle ? `to ${piece.buildTitle}` : null}</span>
        </p>
      ) : null}
      <PostPieceActions build={build} report={report} hide={hide}>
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
        opens
        after={after}
        /* CN-09 H23: the tile is drawn as it is now and "Open in" leads to it, so the line carries no link of its own. */
        note={piece.changed ? <ChangedSince words={WORK_COPY.changedSincePost} name={piece.place} to={null} /> : undefined}
        /* A plain step keeps the menu of its own tile; the head's menu is for a session, a part and a suggestion. */
        menu={size === "step" && !piece.suggestion ? null : <PieceMenu size={size} piece={ref} viewerIsBuilder={isBuilder} phone={phone} />}
      />
      </PostPieceActions>
      {/* CM-04: the attached piece of a request for help says so through the List it is drawn with (the step tile's foot, the session's
          and the part's head), so it is not said again here. */}
      {piece.suggestion && (state.compare || original || usedIn) ? (
        <div data-testid="suggested-edit-links" style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 16 }}>
          {state.compare ? <UnderLink onClick={() => state.compare?.(piece.postId, piece.position)}>{SUGGESTED_EDIT_COPY.compare}</UnderLink> : null}
          {original ? <UnderLink to={original}>{SUGGESTED_EDIT_COPY.open}</UnderLink> : null}
          {usedIn ? <span style={line13(t.label)}>{SUGGESTED_EDIT_COPY.usedIn(usedIn)}</span> : null}
        </div>
      ) : null}
      {offerUse ? (
        <div>
          <PostControl to={`/compose/${piece.buildId}?use=${encodeURIComponent(replyUseId(piece.postId, piece.position))}`}>{USE_THIS_COPY.button}</PostControl>
        </div>
      ) : null}
    </div>
  );
}

