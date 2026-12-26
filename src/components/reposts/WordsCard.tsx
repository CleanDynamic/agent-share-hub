/* RP-04: a repost with words. From the top: the newest words, the earlier person's, how many posts are further back, then one original at
   full width, and (RP-05) under it the work its writer attached of their own. Each earlier person is a small avatar, their name and their handle over what they said, all on the card's one left edge.

   A name opens a profile; words open that person's post; the original opens itself (the step viewer, the session, the build). The row acts
   on the person whose card it is. `PostCard` hands every repost here, so a repost is drawn this way wherever a post is. */

import { Suspense, lazy, useState, type ReactNode } from "react";

import { Avatar } from "@/components/brand/Avatar";
import { COPY_PIECE_ACTIONS, PieceActionsProvider } from "@/components/build/pieceActions";
import { X_FEED, X_ROW_GAP, xGrid, xMeta, xName, type XSize } from "@/components/gallery/xFeed";
import type { PostCardData } from "@/components/post/postCardModel";
import type { MoreItem } from "@/components/shell/phoneBarRegistry";
import { TopicEngagementRow, type TopicEngagementRowProps } from "@/components/social/EngagementRow";
import { isChecking } from "@/lib/openbuilds/pending";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { EarlierWords, RepostOriginal } from "@/lib/reposts/types";
import { pieceAddress } from "@/lib/build/addresses";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { MoreOf } from "./MoreOf";
import { PostOriginal, wordsHref } from "./PostOriginal";
import { By, QuietLink, oneLine, small } from "./repostParts";
import { WordsText, cutAt } from "./WordsText";

const Original = lazy(() => import("./Original"));
const OwnWorkTile = lazy(() => import("./OwnWork"));

const NEWEST_LINES = 6;
const EARLIER_LINES = 3;

export interface WordsCardProps {
  card: PostCardData & { repost: NonNullable<PostCardData["repost"]> };
  size: XSize;
  /** The post's own page: nothing is cut. */
  page?: boolean;
  /** The Library's: the words and the original, nothing else. */
  compact?: boolean;
  /** Off in the repost window: a picture of the card. */
  live?: boolean;
  topic?: TopicEngagementRowProps;
  /** Where a list has no row: its replies, as every post's card has them there. */
  strip?: ReactNode;
  onReport?: () => void;
  onMessage?: { label: string; onSelect: () => void };
  onBlock?: { label: string; onSelect: () => void };
}

/** Someone's words under someone else's. Withheld, one line stands in their place. */
function Earlier({ words, size, live }: { words: EarlierWords; size: XSize; live: boolean }) {
  if (words.state !== "ok") {
    return (
      <p data-testid="earlier-words" data-state={words.state} style={{ ...small(), marginTop: 12 }}>
        {REPOST_COPY.withheld[words.state]}
      </p>
    );
  }
  return (
    <div data-testid="earlier-words" data-state="ok" style={{ marginTop: 14, minWidth: 0 }}>
      <By person={words.author} live={live} />
      <WordsText text={saidOf(words)} to={live ? wordsHref(words) : null} style={{ marginTop: 4, fontSize: size === "phone" ? 15 : 14, lineHeight: "20px", color: t.text2, ...cutAt(EARLIER_LINES) }} />
    </div>
  );
}

/** What someone said, whole: a post in a space keeps its title apart from the rest. */
export const saidOf = (words: { title: string | null; body: string }): string => [words.title?.trim(), words.body.trim()].filter(Boolean).join("\n");

function EarlierToggle({ open, count, size, onToggle }: { open: boolean; count: number; size: XSize; onToggle: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="earlier-toggle"
      aria-expanded={open}
      onClick={onToggle}
      {...handlers}
      style={{ appearance: "none", border: 0, background: "none", padding: 0, minHeight: size === "phone" ? 44 : 32, marginTop: 2, display: "block", textAlign: "left", fontFamily: FIGTREE, fontSize: 13, lineHeight: "18px", fontWeight: 500, color: state.hovered ? t.text : t.text2, textDecoration: "underline", textUnderlineOffset: 3, borderRadius: 4, cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {open ? REPOST_COPY.hideEarlier : REPOST_COPY.earlier(count)}
    </button>
  );
}

/** The one thing it is all about, or one line where it isn't there any more. */
function Under({ original, size, live }: { original: RepostOriginal; size: XSize; live: boolean }) {
  if (original.of === "post") {
    return original.state === "ok" ? <PostOriginal words={original} live={live} /> : <NotThere>{REPOST_COPY.withheld[original.state]}</NotThere>;
  }
  if (original.state !== "ok") return <NotThere>{REPOST_COPY.withheldWork(original.of, original.state)}</NotThere>;
  const { of, buildId, buildSlug, buildTitle, postedAt, nodeId, sessionKey, snapshot, builder } = original;
  return (
    <Suspense fallback={<TilePlace />}>
      <Original work={{ of, buildId, slug: buildSlug, title: buildTitle, postedAt, nodeId, sessionKey, snapshot, builder }} size={size} live={live} />
    </Suspense>
  );
}

/** A tile's place while it is on its way. */
const TilePlace = () => <div aria-busy="true" style={{ background: t.module, borderRadius: 14, minHeight: 200 }} />;

function NotThere({ children }: { children: string }) {
  return (
    <div data-testid="original-gone" style={{ background: t.module, borderRadius: 14, padding: "12px 14px" }}>
      <p style={small(t.text2)}>{children}</p>
    </div>
  );
}

/** Where the original opens, for More. */
function openOriginal(original: RepostOriginal): MoreItem[] {
  if (original.state !== "ok") return [];
  if (original.of === "post") return [{ label: REPOST_COPY.openOriginal.post, to: wordsHref(original) }];
  if (!original.buildSlug) return [];
  const build = `/b2/${original.buildSlug}`;
  const to = original.of === "step" ? pieceAddress(original.buildSlug, { kind: "node", id: original.nodeId ?? "" }) : original.of === "session" ? pieceAddress(original.buildSlug, { kind: "session", id: original.sessionKey ?? "" }) : build;
  return [{ label: REPOST_COPY.openOriginal[original.of], to: to ?? build }, ...(original.of === "build" ? [] : [{ label: REPOST_COPY.openBuild, to: build }])];
}

export function WordsCard({ card, size, page = false, compact = false, live = true, topic, strip, onReport, onMessage, onBlock }: WordsCardProps) {
  const { words, under } = card.repost;
  const m = X_FEED[size];
  const phone = size === "phone";
  const [open, setOpen] = useState(false);
  const checking = isChecking(card);
  const [first, ...further] = compact ? [] : under.earlier;
  const original = under.original;
  const { author } = card;
  const line = [author.handle ? `@${author.handle}` : null, card.age || null].filter(Boolean).join(" · ");
  const profile = author.handle ? `/profile/${encodeURIComponent(author.handle)}` : null;
  const more: MoreItem[] = [
    ...(page ? [] : [{ label: REPOST_COPY.openPost, to: card.to }]),
    ...(original ? openOriginal(original) : []),
    ...(author.handle ? [{ label: `@${author.handle}`, to: profile ?? undefined }] : []),
    ...(onMessage ? [{ label: onMessage.label, onSelect: onMessage.onSelect }] : []),
    ...(onReport ? [{ label: "Report", onSelect: onReport, tone: "danger" as const }] : []),
    ...(onBlock ? [{ label: onBlock.label, onSelect: onBlock.onSelect, tone: "danger" as const }] : []),
  ];
  return (
    <article data-testid="words-card" data-x={size} aria-label={`${author.name}: ${words}`} inert={live ? undefined : true} style={{ ...xGrid(size), width: "100%", boxSizing: "border-box", color: t.text, fontFamily: FIGTREE }}>
      <Avatar size={m.avatar} userId={author.id} name={author.name} src={author.avatarUrl} phone={phone} />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, minHeight: m.line, marginBottom: X_ROW_GAP, whiteSpace: "nowrap", minWidth: 0 }}>
          <QuietLink to={profile} live={live} style={{ fontFamily: FIGTREE, ...xName(size), color: t.text, flex: "0 1 auto", maxWidth: "70%", ...oneLine }}>
            {author.name}
          </QuietLink>
          <span style={{ fontFamily: FIGTREE, ...xMeta(size), color: t.label, ...oneLine }}>{line}</span>
          <span style={{ flex: 1 }} />
          {checking || compact ? null : <MoreOf to={card.to} name={words} items={more} phone={phone} box={m.moreBox} hit={m.moreHit} />}
        </div>
        {words ? <WordsText testId="card-words" text={words} to={live && !page && !checking ? card.to : null} style={{ fontSize: m.text, lineHeight: `${m.line}px`, color: t.text, ...(page ? null : cutAt(NEWEST_LINES)) }} /> : null}
        {first ? <Earlier words={first} size={size} live={live} /> : null}
        {open ? further.map((one, index) => <Earlier key={one.state === "ok" ? one.id : index} words={one} size={size} live={live} />) : null}
        {further.length > 0 ? <EarlierToggle open={open} count={further.length} size={size} onToggle={() => setOpen(!open)} /> : null}
        {original ? (
          <div data-testid="card-original" style={{ marginTop: further.length > 0 ? 4 : m.gap, minWidth: 0 }}>
            <Under original={original} size={size} live={live} />
          </div>
        ) : null}
        {compact ? null : (
          <PieceActionsProvider value={COPY_PIECE_ACTIONS}>
            {(card.repost.own ?? []).map((work) => (
              <div key={work.key} data-testid="card-own" style={{ marginTop: 14, minWidth: 0 }}>
                <Suspense fallback={<TilePlace />}>
                  <OwnWorkTile work={work} size={size} live={live} />
                </Suspense>
              </div>
            ))}
          </PieceActionsProvider>
        )}
        {card.aiLabel && !compact ? <p style={{ ...small(), marginTop: 4 }}>{card.aiLabel}</p> : null}
        {checking ? (
          <p data-testid="post-checking" role="status" style={{ ...small(), lineHeight: "20px", marginTop: 12 }}>
            {REPOST_COPY.checking}
          </p>
        ) : compact ? null : topic ? (
          <TopicEngagementRow {...topic} x={size} />
        ) : (
          (strip ?? null)
        )}
      </div>
    </article>
  );
}

export default WordsCard;
