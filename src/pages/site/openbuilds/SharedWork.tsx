/* CM-07: Shared work, in place of the Wall. Every piece shared in the post and its replies, in the order it was first shared
   (`sharedWorkOf`).

   Each card: the control fill, radius 12, padding 16, 8 between lines. The size at 13/20 500 `--text2` with the author and age at
   the right in `--label`; the title 15/22 500; the line of the reply that shared it at 13 `--text2` in quotes; the relation at 13
   `--label`; then the actions as text links 16 apart: Open, View reply (one for each reply that shared it), Copy, Save, Add to a
   draft, Rebuild, Compare, each where it applies. Two columns 16 apart from 1024, one below. At the foot, under a line: "Have a step,
   session or build to share?" and Attach work, which opens the reply box's menu. */

import type { CSSProperties, ReactNode } from "react";

import { PostPrimary } from "@/components/post/postControls";
import { PageEmpty } from "@/components/pagestate/PageState";
import { useMinWidth } from "@/components/shell/useMinWidth";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { copyText } from "@/lib/connect/copyText";
import { replyHref } from "@/components/post/postCardModel";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import type { StepSource } from "./postModel";
import { SHARED_WORK_COPY, type SharedCard } from "./sharedWork";

const line = (size: 13 | 15, color: string, extra: CSSProperties = {}): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", color, ...extra });

/** A text link: 13 `--text2`, underlined. */
export function ActionLink({ children, to, onClick, testId }: { children: string; to?: string; onClick?: () => void; testId?: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement & HTMLButtonElement>();
  const style: CSSProperties = { ...line(13, state.hovered ? t.text : t.text2), padding: 0, background: "none", border: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.control, ...ring(state.focusVisible) };
  return to ? (
    <PageLink to={to} data-testid={testId} {...handlers} style={style}>
      {children}
    </PageLink>
  ) : (
    <button type="button" data-testid={testId} onClick={onClick} {...handlers} style={style}>
      {children}
    </button>
  );
}

function SaveLink({ saveable }: { saveable: NonNullable<SharedCard["saveable"]> }) {
  const saved = useSavedPieces(saveable.buildId, true);
  if (!saved) return null;
  const on = saved.isSaved(saveable.size, saveable.id);
  return <ActionLink onClick={() => saved.toggle(saveable.size, saveable.id)}>{on ? "Saved" : SHARED_WORK_COPY.save}</ActionLink>;
}

export interface SharedWorkProps {
  cards: readonly SharedCard[];
  rootId: string;
  /** Attach work at the foot: the reply box, with its menu open. */
  onAttach: () => void;
  /** CM-08: Compare, on a suggested edit. */
  onCompare?: (postId: string, position: number) => void;
  /** Add to a draft for a step (the page's own button, which reads the reader's drafts). */
  renderAddToDraft?: (step: StepSource) => ReactNode;
}

function Card({ card, rootId, onCompare, renderAddToDraft, postHref }: { card: SharedCard; rootId: string; postHref?: string } & Pick<SharedWorkProps, "onCompare" | "renderAddToDraft">) {
  return (
    <li data-testid="shared-card" data-size={card.size} style={{ listStyle: "none", background: t.control, borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <span style={line(13, t.text2, { fontWeight: 500 })}>{SHARED_WORK_COPY.size[card.size]}</span>
        <span style={line(13, t.label, { whiteSpace: "nowrap" })}>{`${card.who} · ${card.age}`}</span>
      </div>
      <h3 style={line(15, t.text, { fontWeight: 500, overflowWrap: "anywhere" })}>{card.title}</h3>
      {card.quote ? <p style={line(13, t.text2, { overflowWrap: "anywhere" })}>{`“${card.quote}”`}</p> : null}
      {card.relation ? <p style={line(13, t.label)}>{card.relation}</p> : null}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 16, rowGap: 4, marginTop: 4 }}>
        {card.suggestion && onCompare ? <ActionLink onClick={() => onCompare(card.suggestion!.postId, card.suggestion!.position)}>{SHARED_WORK_COPY.compare}</ActionLink> : null}
        {card.open ? <ActionLink to={card.open}>{SHARED_WORK_COPY.open[card.size]}</ActionLink> : null}
        {postHref ? <ActionLink to={postHref}>{SHARED_WORK_COPY.viewPost}</ActionLink> : null}
        {card.replyIds.map((id) => (
          <ActionLink key={id} to={replyHref(rootId, id)} testId="shared-view-reply">
            {SHARED_WORK_COPY.viewReply}
          </ActionLink>
        ))}
        {card.text ? <ActionLink onClick={() => void copyText(card.text ?? "")}>{SHARED_WORK_COPY.copy}</ActionLink> : null}
        {card.saveable ? <SaveLink saveable={card.saveable} /> : null}
        {card.step && renderAddToDraft ? renderAddToDraft(card.step) : null}
        {card.rebuildTo ? <ActionLink to={card.rebuildTo}>{SHARED_WORK_COPY.rebuild}</ActionLink> : null}
      </div>
    </li>
  );
}

export function SharedWork({ cards, rootId, onAttach, onCompare, renderAddToDraft }: SharedWorkProps) {
  const two = useMinWidth(1024);
  return (
    <div data-columns={two ? 2 : 1}>
      <p style={line(13, t.label, { marginBottom: 12 })}>{SHARED_WORK_COPY.lead}</p>
      {cards.length === 0 ? (
        <PageEmpty line={SHARED_WORK_COPY.empty} />
      ) : (
        <ol aria-label="Shared work" style={{ margin: 0, padding: 0, display: "grid", gridTemplateColumns: two ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          {cards.map((card) => (
            <Card key={card.key} card={card} rootId={rootId} onCompare={onCompare} renderAddToDraft={renderAddToDraft} />
          ))}
        </ol>
      )}
      <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.line}`, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <p style={line(15, t.text2)}>{SHARED_WORK_COPY.wayIn}</p>
        <PostPrimary onClick={onAttach}>{SHARED_WORK_COPY.attach}</PostPrimary>
      </div>
    </div>
  );
}

/** CM-10: a space's Shared work, the same cards, each with View post. The way in is the space's own Start a post. */
export function SpaceSharedWork({ cards, onStart }: { cards: readonly (SharedCard & { postId: string })[]; onStart?: () => void }) {
  const two = useMinWidth(1024);
  return (
    <div data-columns={two ? 2 : 1} data-testid="space-shared-work">
      <p style={line(13, t.label, { marginBottom: 12 })}>{SHARED_WORK_COPY.spaceLead}</p>
      {cards.length === 0 ? (
        <PageEmpty line={SHARED_WORK_COPY.spaceEmpty} />
      ) : (
        <ol aria-label="Shared work" style={{ margin: 0, padding: 0, display: "grid", gridTemplateColumns: two ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          {cards.map((card) => (
            <Card key={card.key} card={card} rootId={card.postId} postHref={`/openbuilds/topics/${card.postId}`} />
          ))}
        </ol>
      )}
      {onStart ? (
        <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${t.line}`, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <p style={line(15, t.text2)}>{SHARED_WORK_COPY.wayIn}</p>
          <PostPrimary onClick={onStart}>Start a post</PostPrimary>
        </div>
      ) : null}
    </div>
  );
}

export default SharedWork;
