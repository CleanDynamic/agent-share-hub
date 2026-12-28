/* Synth 12 Part A: the feed sits in its own panel; the filter is the pills All, Builds, Topics, Replies (an empty one hidden).
   Reproduction notes are no longer drawn: the Notes filter is gone and a note in the list is skipped.

   UX-10 P6: the profile's feed. PURE: typed props, no fetching; `ProfilePage` maps the rows to entries.

   A `Segmented` filter above it (All, Builds, Topics, Replies, Notes; an option with nothing in it is hidden, All never is), then
   the person's things newest first, the pins leading with a `Pinned` line. Each is the card the site already draws:

     build       its first post (`FeedPost`, as Home draws a build) or its Map card (`MapCard`, as Builds' Maps draws one); a rebuild
                 carries `Rebuilt from @maya` above it
     topic       the post card (`PostCard`), unchanged
     reply       the post card with `Replied to @kit in <space>` above it, linking to the reply

   Every card keeps its own engagement row; nothing new is counted. On your own profile each item has a `···` with Pin to profile
   or Unpin, and a build's has Show as first post and Show as Map card. Show more at the end, as Home has it; no infinite scroll.

   THE FEED is a `feed` list of `article`s, each labelled by its heading, with aria-setsize -1 while more can load. */

import { RebuildLink } from "@/components/build/rebuildViewer/RebuildLink";
import { PageEmpty, PageState } from "@/components/pagestate/PageState";
import { readOf, type ReadLike } from "@/components/pagestate/pageStateModel";
import { Suspense, lazy, type CSSProperties, type ReactNode } from "react";

import { PostControl } from "@/components/post/postControls";
import { PostCard } from "@/components/post/PostCard";
import type { PostCardData } from "@/components/post/postCardModel";
import { RebuildNote, useRebuildLine } from "@/components/build/RebuildNote";
import { FeedPost, type FeedPostProps } from "@/components/gallery/FeedPost";
import { Segmented } from "@/components/brand/Segmented";
import { DashedSlot } from "@/components/vision/DashedSlot";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { MapCard, type MapCardView } from "@/pages/site/builds/BuildsMapsView";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { RepostLine } from "@/components/reposts/RepostLine";
import type { RepostedPiece } from "@/lib/feed/getBuildFeed";
import type { Reposters } from "@/lib/reposts/line";
import type { RepostAction } from "@/lib/reposts/live";

import { ProfileFeedPhone } from "./ProfilePhone";
import type { EmptyFeed } from "./profileFeedModel";

const PieceCard = lazy(() => import("@/components/reposts/PieceCard"));

export type FeedFilterValue = "all" | "builds" | "topics" | "replies" | "notes" | "reposts" | "suggestions";
export type BuildDisplayValue = "first_post" | "map";

interface EntryBase {
  key: string;
  /** The item's id, for its menu. */
  id: string;
  /** The heading the article is labelled by. */
  heading: string;
  pinned: boolean;
}

export interface BuildEntry extends EntryBase {
  kind: "build";
  display: BuildDisplayValue;
  /** `Rebuilt from @maya` on a rebuild; null otherwise. */
  rebuiltFrom: string | null;
  /** CS-09b: the rebuild's id and its note, whose first change the card draws under the note; null on a build that is not a rebuild. */
  rebuild: { id: string; note: string | null } | null;
  post: Omit<FeedPostProps, "now">;
  map: MapCardView;
}

export interface TopicEntry extends EntryBase {
  kind: "topic";
  card: PostCardData;
}

export interface ReplyEntry extends EntryBase {
  kind: "reply";
  card: PostCardData;
  repliedTo: { text: string; to: string };
}

/** CN-10 H18: a suggestion of theirs a builder used: the step, then its build, builder and the date. It is not a card, and cannot be pinned. */
export interface SuggestionEntry extends EntryBase {
  kind: "suggestion";
  to: string;
  line: string;
}

/** RP-03: something they reposted without words: its own card, with the line over it. It has no menu: it is not theirs to pin. */
export interface RepostEntry extends EntryBase {
  kind: "repost";
  reposted: Reposters;
  builderId: string;
  repost?: RepostAction;
  of: { kind: "build"; post: Omit<FeedPostProps, "now"> } | { kind: "post"; card: PostCardData } | { kind: "piece"; piece: RepostedPiece };
}

export type FeedEntry = BuildEntry | TopicEntry | ReplyEntry | RepostEntry | SuggestionEntry;

/** Whether an item has a menu on its owner's profile. */
export const hasMenu = (entry: FeedEntry): boolean => entry.kind !== "suggestion" && entry.kind !== "repost";

export interface ProfileFeedProps {
  filter: FeedFilterValue;
  options: readonly { value: FeedFilterValue; label: string }[];
  onFilter: (filter: FeedFilterValue) => void;
  entries: readonly FeedEntry[];
  status: "loading" | "ready" | "error";
  onRetry: () => void;
  /** G4: the feed read, for PageState's failed and retrying states. Without it, a failed read stands in. */
  read?: ReadLike;
  empty: EmptyFeed;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  isOwn: boolean;
  /** Pin to profile is offered while fewer than three are pinned. */
  canPin: boolean;
  onPin: (entry: FeedEntry) => void;
  onUnpin: (entry: FeedEntry) => void;
  onDisplay: (buildId: string, display: BuildDisplayValue) => void;
  now: number;
}

export const FEED_COPY = {
  filter: "Show",
  pinned: "Pinned",
  pin: "Pin to profile",
  unpin: "Unpin",
  asPost: "Show as first post",
  asMap: "Show as Map card",
  more: "Show more",
  loadingMore: "Loading",
  menu: (heading: string) => `More for ${heading}`,
} as const;

const LINE: CSSProperties = { fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color: t.label };

function ItemMenu({ entry, canPin, onPin, onUnpin, onDisplay }: { entry: FeedEntry; canPin: boolean; onPin: () => void; onUnpin: () => void; onDisplay: (display: BuildDisplayValue) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <PostControl round aria-label={FEED_COPY.menu(entry.heading)}>···</PostControl>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {entry.pinned ? <DropdownMenuItem onSelect={onUnpin}>{FEED_COPY.unpin}</DropdownMenuItem> : canPin ? <DropdownMenuItem onSelect={onPin}>{FEED_COPY.pin}</DropdownMenuItem> : null}
        {entry.kind === "build" ? (
          <>
            <DropdownMenuItem disabled={entry.display === "first_post"} onSelect={() => onDisplay("first_post")}>
              {FEED_COPY.asPost}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={entry.display === "map"} onSelect={() => onDisplay("map")}>
              {FEED_COPY.asMap}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The line above a card: Pinned, Rebuilt from, Replied to; and on your own profile, the item's `···`. */
function TopLine({ entry, menu }: { entry: FeedEntry; menu: ReactNode }) {
  const lines: ReactNode[] = [];
  if (entry.pinned) lines.push(<span key="pinned" data-testid="profile-pinned">{FEED_COPY.pinned}</span>);
  if (entry.kind === "build" && entry.rebuiltFrom) lines.push(<RebuildLink key="rebuilt" opens={entry.post.build.slug} slug={entry.post.build.slug} data-testid="profile-rebuilt-from" reach>{entry.rebuiltFrom}</RebuildLink>);
  if (entry.kind === "reply") {
    lines.push(
      <Link key="replied" to={entry.repliedTo.to} data-testid="profile-replied-to" style={{ color: t.label, textDecoration: "none" }}>
        {entry.repliedTo.text}
      </Link>,
    );
  }
  if (lines.length === 0 && !menu) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: menu ? 32 : 16, paddingTop: 12 }}>
      <span style={{ ...LINE, display: "flex", flexDirection: "column", gap: 2, minWidth: 0, overflowWrap: "anywhere" }}>{lines}</span>
      {menu}
    </div>
  );
}

/** CS-09b: a rebuild's note and first change, above its post. */
export function ProfileRebuildNote({ entry }: { entry: BuildEntry }) {
  const line = useRebuildLine(entry.rebuild?.id, null);
  if (!entry.rebuild) return null;
  return (
    <div style={{ paddingTop: 12 }}>
      <RebuildNote note={entry.rebuild.note} line={line} testId="profile-rebuild" />
    </div>
  );
}

/** CN-10 H18: "Step 4 · Build the homepage", a link in a post's heading step, over "<build> · @<builder> · <date>". */
export function UsedSuggestionRow({ entry, phone = false }: { entry: SuggestionEntry; phone?: boolean }) {
  return (
    <div data-testid="profile-suggestion" style={{ padding: phone ? 0 : "12px 0", display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <h2 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 600, lineHeight: "20px", overflowWrap: "anywhere" }}>
        <Link to={entry.to} style={{ color: t.text, textDecoration: "none" }}>
          {entry.heading}
        </Link>
      </h2>
      <span style={{ ...LINE, overflowWrap: "anywhere" }}>{entry.line}</span>
    </div>
  );
}

/** RP-03: a repost on a profile, at either size: the line, then the card the thing has everywhere else. */
export function RepostCard({ entry, now, phone = false }: { entry: RepostEntry; now: number; phone?: boolean }) {
  const { of } = entry;
  const line = <RepostLine reposted={entry.reposted} size={phone ? "phone" : "desktop"} now={now} builderId={entry.builderId} repost={entry.repost} />;
  if (of.kind === "piece") {
    return (
      <>
        {line}
        <Suspense fallback={<div aria-busy="true" style={{ minHeight: 200 }} />}>
          <PieceCard item={{ ...of.piece, reposted: entry.reposted }} size={phone ? "phone" : "desktop"} now={now} repost={entry.repost} />
        </Suspense>
      </>
    );
  }
  return (
    <>
      {line}
      {of.kind === "build" ? <FeedPost {...of.post} phoneFeed={phone || undefined} now={now} /> : <PostCard card={of.card} headingLevel={2} phone={phone ? "home" : undefined} />}
    </>
  );
}

function Card({ entry, now }: { entry: FeedEntry; now: number }) {
  switch (entry.kind) {
    case "build":
      return entry.display === "map" ? (
        <div style={{ paddingTop: 12, paddingBottom: 16 }}>
          <MapCard card={entry.map} direction="horizontal" index={0} />
        </div>
      ) : (
        <>
          <ProfileRebuildNote entry={entry} />
          <FeedPost {...entry.post} now={now} />
        </>
      );
    case "topic":
    case "reply":
      // G12: the feed sits right under the profile's h1, so a post's heading is an h2.
      return <PostCard card={entry.card} headingLevel={2} />;
    case "repost":
      return (
        <div style={{ paddingTop: 12, ...(entry.of.kind === "piece" ? { paddingBottom: 16 } : null) }}>
          <RepostCard entry={entry} now={now} />
        </div>
      );
    case "suggestion":
      return <UsedSuggestionRow entry={entry} />;
  }
}

export function ProfileFeed(props: ProfileFeedProps) {
  const phone = useIsPhone();
  if (phone) return <ProfileFeedPhone {...props} />;
  const { isOwn } = props;
  const { entries } = props;
  return (
    <section aria-label="Feed" data-testid="profile-feed" style={{ fontFamily: FIGTREE, minWidth: 0 }}>
      {props.options.length > 1 ? (
        <Segmented<FeedFilterValue> label={FEED_COPY.filter} semantics="radio" size={28} items={props.options} value={props.filter} onChange={props.onFilter} />
      ) : null}
      {props.status === "error" && entries.length === 0 ? (
        <div style={{ marginTop: 24 }}>
          <PageState read={props.read ?? readOf("error", undefined, props.onRetry)} thing="the feed" region="Feed" skeleton={null}>
            {() => null}
          </PageState>
        </div>
      ) : props.status === "ready" && entries.length === 0 ? (
        <div style={{ marginTop: 24 }}>
          <PageEmpty line={props.empty.line} action={props.empty.action ? { label: props.empty.action.label, href: props.empty.action.to } : undefined} testId="profile-feed-empty" />
        </div>
      ) : (
        <div role="feed" aria-busy={props.status === "loading" || props.loadingMore} style={{ marginTop: 8 }}>
          {entries.map((entry, index) => (
            <article
              key={entry.key}
              aria-label={entry.heading}
              aria-posinset={index + 1}
              aria-setsize={props.hasMore ? -1 : entries.length}
              data-kind={entry.kind}
              data-testid="profile-feed-item"
              style={{ borderBottom: `1px solid ${t.hairline}`, contentVisibility: index < 3 ? undefined : "auto", containIntrinsicSize: index < 3 ? undefined : "auto 320px" }}
            >
              <TopLine
                entry={entry}
                menu={
                  isOwn && hasMenu(entry) ? (
                    <ItemMenu
                      entry={entry}
                      canPin={props.canPin}
                      onPin={() => props.onPin(entry)}
                      onUnpin={() => props.onUnpin(entry)}
                      onDisplay={(display) => props.onDisplay(entry.id, display)}
                    />
                  ) : null
                }
              />
              <Card entry={entry} now={props.now} />
            </article>
          ))}
        </div>
      )}
      {props.hasMore && entries.length > 0 ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "16px 0" }}>
          <PostControl onClick={props.onMore} disabled={props.loadingMore}>
            {props.loadingMore ? FEED_COPY.loadingMore : FEED_COPY.more}
          </PostControl>
        </div>
      ) : null}
    </section>
  );
}

export default ProfileFeed;
