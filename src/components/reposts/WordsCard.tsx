/* RP-04: a repost with words. From the top: the newest words, the earlier person's, how many posts are further back, then one original at
   full width, and (RP-05) under it the work its writer attached of their own. Each earlier person is a small avatar, their name and their handle over what they said, all on the card's one left edge.

   A name opens a profile; words open that person's post; the original opens itself (the step viewer, the session, the build). The row acts
   on the person whose card it is. `PostCard` hands every repost here, so a repost is drawn this way wherever a post is.

   RP-06: a thread is one card. Closed, its first post and "Show more · 2 more posts"; open, the rest under it on the thread's line, which is
   `ThreadFrame`'s, as every thread's is. One row acts on the thread, by its first post. On its own page every post is open with its own row. */

import { Suspense, lazy, useState, type ReactNode } from "react";

import { Avatar } from "@/components/brand/Avatar";
import { COPY_PIECE_ACTIONS, PieceActionsProvider } from "@/components/build/pieceActions";
import { X_FEED, X_ROW_GAP, xConnector, xGrid, xMeta, xName, type XSize } from "@/components/gallery/xFeed";
import type { PostCardData } from "@/components/post/postCardModel";
import { ThreadFrame } from "@/components/post/ThreadFrame";
import type { MoreItem } from "@/components/shell/phoneBarRegistry";
import { TopicEngagementRow, type TopicEngagementRowProps } from "@/components/social/EngagementRow";
import { isChecking } from "@/lib/openbuilds/pending";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { ShownWork } from "@/lib/reposts/ownWork";
import { targetOfOriginal } from "@/lib/reposts/chain";
import type { ThreadPlace } from "@/lib/reposts/threads";
import type { EarlierWords, LaterPost, RepostOriginal } from "@/lib/reposts/types";
import { pieceAddress } from "@/lib/build/addresses";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { MoreOf } from "./MoreOf";
import { PlaceInThread, PostOriginal, wordsHref } from "./PostOriginal";
import { By, Gone, QuietLink, oneLine, small } from "./repostParts";
import { useReposts } from "./repostsContext";
import { useRemoveMyWork } from "./useRemoveMyWork";
import { replyAnchor } from "@/lib/reposts/threads";
import { WordsText, cutAt } from "./WordsText";

const Original = lazy(() => import("./Original"));
const OwnWorkTile = lazy(() => import("./OwnWork"));

const NEWEST_LINES = 6;
const EARLIER_LINES = 3;
/** Between two posts on the thread's own page, where each has its row. */
const PAGE_GAP = 20;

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
  /** RP-06, a thread's own page: the row under each later post. */
  laterRow?: (post: LaterPost) => ReactNode;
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
function Under({ original, size, live, place }: { original: RepostOriginal; size: XSize; live: boolean; place?: ThreadPlace }) {
  if (original.of === "post") {
    return original.state === "ok" ? <PostOriginal words={original} live={live} place={place} /> : <Gone>{REPOST_COPY.withheld[original.state]}</Gone>;
  }
  if (original.state !== "ok") return <Gone>{REPOST_COPY.withheldWork(original.of, original.state)}</Gone>;
  const { of, buildId, buildSlug, buildTitle, postedAt, nodeId, sessionKey, seenSteps, snapshot, builder } = original;
  return (
    <Suspense fallback={<TilePlace />}>
      <Original work={{ of, buildId, slug: buildSlug, title: buildTitle, postedAt, nodeId, sessionKey, seenSteps, snapshot, builder }} size={size} live={live} />
    </Suspense>
  );
}

/** A tile's place while it is on its way. */
const TilePlace = () => <div aria-busy="true" style={{ background: t.module, borderRadius: 14, minHeight: 200 }} />;

/** Where the original opens, for More. */
function openOriginal(original: RepostOriginal): MoreItem[] {
  if (original.state !== "ok") return [];
  if (original.of === "post") return [{ label: REPOST_COPY.openOriginal.post, to: wordsHref(original) }];
  if (!original.buildSlug) return [];
  const build = `/b2/${original.buildSlug}`;
  const to = original.of === "step" ? pieceAddress(original.buildSlug, { kind: "node", id: original.nodeId ?? "" }) : original.of === "session" ? pieceAddress(original.buildSlug, { kind: "session", id: original.sessionKey ?? "" }) : build;
  return [{ label: REPOST_COPY.openOriginal[original.of], to: to ?? build }, ...(original.of === "build" ? [] : [{ label: REPOST_COPY.openBuild, to: build }])];
}

/** RP-05: the writer's own work, one tile after another. RP-09: a piece that has gone says so in its place. */
function OwnWorks({ works, size, live, gap }: { works: readonly ShownWork[]; size: XSize; live: boolean; /** Over the first. */ gap: number }) {
  return (
    <PieceActionsProvider value={COPY_PIECE_ACTIONS}>
      {works.map((work, index) => (
        <div key={work.key} data-testid="card-own" style={{ marginTop: index === 0 ? gap : 14, minWidth: 0 }}>
          {"gone" in work ? (
            <Gone>{work.gone}</Gone>
          ) : (
            <Suspense fallback={<TilePlace />}>
              <OwnWorkTile work={work} size={size} live={live} />
            </Suspense>
          )}
        </div>
      ))}
    </PieceActionsProvider>
  );
}

/** Its writer's, while the check runs. */
const Checking = () => (
  <p data-testid="post-checking" role="status" style={{ ...small(), lineHeight: "20px", marginTop: 12 }}>
    {REPOST_COPY.checking}
  </p>
);

/** RP-06: a post after the first: its words and its work, on the thread's line. One whose words are gone says so. */
function Later({ post, size, live, page, menu, row }: { post: LaterPost; size: XSize; live: boolean; page: boolean; menu: ReactNode; row: ReactNode }) {
  const m = X_FEED[size];
  return (
    <div data-testid="later-post" data-removed={post.removed ? "" : undefined} style={{ minWidth: 0 }}>
      {post.removed ? (
        <p style={small()}>{REPOST_COPY.withheld.removed}</p>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 4, minWidth: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {post.words ? <WordsText testId="later-words" text={post.words} to={live && !page ? post.to || null : null} style={{ fontSize: m.text, lineHeight: `${m.line}px`, color: t.text }} /> : null}
              {post.words ? null : <OwnWorks works={post.own} size={size} live={live} gap={0} />}
            </div>
            {menu}
          </div>
          {post.words ? <OwnWorks works={post.own} size={size} live={live} gap={m.gap} /> : null}
        </>
      )}
      {row}
    </div>
  );
}

export function WordsCard({ card, size, page = false, compact = false, live = true, topic, laterRow, strip, onReport, onMessage, onBlock }: WordsCardProps) {
  const { words, under, part, removed = false } = card.repost;
  const m = X_FEED[size];
  const phone = size === "phone";
  const reposts = useReposts();
  const myWorkIn = useRemoveMyWork();
  const [open, setOpen] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const checking = isChecking(card);
  const [first, ...further] = compact ? [] : under.earlier;
  const original = under.original;
  const { author } = card;
  /* A post that is gone keeps its place on the thread's own page, for the replies under it, and nowhere else. */
  const later = compact ? [] : (card.repost.later ?? []).filter((post) => page || !post.removed);
  const stand = later.filter((post) => !post.removed).length + (removed ? 0 : 1);
  const threaded = later.length > 0;
  const line = [author.handle ? `@${author.handle}` : null, card.age || null].filter(Boolean).join(" · ");
  const profile = author.handle ? `/profile/${encodeURIComponent(author.handle)}` : null;
  const own = live && !checking && reposts?.me === author.id ? reposts : null;
  /* RP-09: the builder's, on anyone's post. On a thread it is the first post's; a later one has its own on the thread's page. */
  const takeOut = live && !checking && !removed ? myWorkIn(card.id, card.takeOut) : undefined;
  const COPY = REPOST_COPY.thread;
  const more: MoreItem[] = [
    ...(page ? [] : [{ label: REPOST_COPY.openPost, to: card.to }]),
    ...(original ? openOriginal(original) : []),
    ...(author.handle ? [{ label: `@${author.handle}`, to: profile ?? undefined }] : []),
    ...(onMessage ? [{ label: onMessage.label, onSelect: onMessage.onSelect }] : []),
    ...(takeOut ? [takeOut] : []),
    ...(own ? [{ label: threaded ? COPY.deleteThread : COPY.deletePost, onSelect: () => own.remove({ id: card.id, thread: threaded, about: targetOfOriginal(original) }), tone: "danger" as const }] : []),
    ...(onReport ? [{ label: "Report", onSelect: onReport, tone: "danger" as const }] : []),
    ...(onBlock ? [{ label: onBlock.label, onSelect: onBlock.onSelect, tone: "danger" as const }] : []),
  ];
  const laterMenu = (entry: LaterPost): MoreItem[] => {
    if (!page || !live || entry.removed || isChecking(entry)) return [];
    const mine = myWorkIn(entry.id, entry.takeOut);
    return [...(mine ? [mine] : []), ...(own ? [{ label: COPY.deletePost, onSelect: () => own.remove({ id: entry.id, thread: false, about: null }), tone: "danger" as const }] : [])];
  };
  const row = checking ? (
    <Checking />
  ) : compact || removed ? null : topic ? (
    <TopicEngagementRow {...topic} x={size} />
  ) : (
    (strip ?? null)
  );
  const post = removed ? (
    <p data-testid="card-removed" style={{ ...small(), minHeight: m.avatar, display: "flex", alignItems: "center" }}>
      {REPOST_COPY.withheld.removed}
    </p>
  ) : (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 4, minHeight: m.line, marginBottom: X_ROW_GAP, whiteSpace: "nowrap", minWidth: 0 }}>
        <QuietLink to={profile} live={live} style={{ fontFamily: FIGTREE, ...xName(size), color: t.text, flex: "0 1 auto", maxWidth: "70%", ...oneLine }}>
          {author.name}
        </QuietLink>
        <span style={{ fontFamily: FIGTREE, ...xMeta(size), color: t.label, ...oneLine }}>{line}</span>
        <span style={{ flex: 1 }} />
        {checking || compact ? null : <MoreOf to={card.to} name={words} items={more} phone={phone} box={m.moreBox} hit={m.moreHit} />}
      </div>
      {words ? <WordsText testId="card-words" text={words} to={live && !page && !checking ? card.to : null} style={{ fontSize: m.text, lineHeight: `${m.line}px`, color: t.text, ...(page || unfolded ? null : cutAt(NEWEST_LINES)) }} /> : null}
      {first ? <Earlier words={first} size={size} live={live} /> : null}
      {open ? further.map((one, index) => <Earlier key={one.state === "ok" ? one.id : index} words={one} size={size} live={live} />) : null}
      {further.length > 0 ? <EarlierToggle open={open} count={further.length} size={size} onToggle={() => setOpen(!open)} /> : null}
      {original ? (
        <div data-testid="card-original" style={{ marginTop: further.length > 0 ? 4 : m.gap, minWidth: 0 }}>
          <Under original={original} size={size} live={live} place={card.repost.aboutPlace} />
        </div>
      ) : null}
      {compact ? null : <OwnWorks works={card.repost.own ?? []} size={size} live={live} gap={words || original ? 14 : 0} />}
      {part && !compact ? <PlaceInThread n={part.n} of={part.of} to={part.to} live={live} phone={phone} /> : null}
      {card.aiLabel && !compact ? <p style={{ ...small(), marginTop: 4 }}>{card.aiLabel}</p> : null}
    </>
  );
  /** "Post 2 of 3", counted over the posts that stand. */
  const numbers = new Map(later.filter((entry) => !entry.removed).map((entry, index) => [entry.id, index + (removed ? 1 : 2)]));
  const placeOf = (entry: LaterPost): string => (entry.removed ? REPOST_COPY.withheld.removed : COPY.place(numbers.get(entry.id) ?? 0, stand));
  return (
    <article data-testid="words-card" data-x={size} aria-label={removed ? REPOST_COPY.withheld.removed : `${author.name}: ${words}`} inert={live ? undefined : true} style={{ ...xGrid(size), width: "100%", boxSizing: "border-box", color: t.text, fontFamily: FIGTREE }}>
      {removed ? <span aria-hidden="true" style={{ width: m.avatar, height: m.avatar, borderRadius: 8, background: t.module }} /> : <Avatar size={m.avatar} userId={author.id} name={author.name} src={author.avatarUrl} phone={phone} />}
      <div style={{ minWidth: 0 }}>
        {threaded ? (
          <ThreadFrame
            mode={page ? "all" : unfolded ? "open" : "closed"}
            onOpen={() => setUnfolded(true)}
            onClose={() => setUnfolded(false)}
            phone={phone}
            x={size}
            gap={page ? PAGE_GAP : undefined}
            connector={{ x: xConnector(size).x, top: m.avatar + 4, bare: phone }}
            firstLabel={removed ? REPOST_COPY.withheld.removed : COPY.place(1, stand)}
            first={() => (
              <>
                {post}
                {page ? row : null}
              </>
            )}
            later={later.map((entry) => ({ entry, items: laterMenu(entry) })).map(({ entry, items }) => ({
              key: entry.id,
              id: page ? replyAnchor(entry.id) : undefined,
              label: placeOf(entry),
              firstLine: entry.words && !entry.removed ? m.line : 18,
              node: (
                <Later
                  post={entry}
                  size={size}
                  live={live}
                  page={page}
                  menu={items.length > 0 ? <MoreOf to={entry.to} name={entry.words || placeOf(entry)} items={items} phone={phone} box={m.moreBox} hit={m.moreHit} /> : null}
                  row={!page || entry.removed ? null : isChecking(entry) ? <Checking /> : (laterRow?.(entry) ?? null)}
                />
              ),
            }))}
          />
        ) : (
          post
        )}
        {threaded && page ? null : row}
      </div>
    </article>
  );
}

export default WordsCard;
