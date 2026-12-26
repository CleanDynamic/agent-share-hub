/* Synth 11: the topic page. PURE: typed props, no fetching, no `useAuth()`, no router hooks but `Link`.

   The header carries OpenBuilds as the current item. Two panels (`OpenBuildsColumns`: main and 340 from 1101, the side 300
   from 761 to 1100, one column below with the side sections after the replies). In the main panel: a 13 Text 3 link to the
   topic's space, the post at page size (`PostCard` with its lead line as the page's h1 at 20/600), then the pills
   (CM-07: `Replies 6` and, once a piece is shared, `Shared work 3`; `Oldest first` or `By when it was shared` 13 Text 3 at the
   right), then the replies or Shared work. The reply box and Shared work are the container's (`replyBox`, `sharedWork`): this view
   only says where they stand.

   The side panel: the space, then "Shared work · 3": each piece as its tag and a line, "<relation> by @<author> · View reply". */

import { useRegisterPageBar } from "@/components/shell/phoneBarRegistry";
import { PageEmpty } from "@/components/pagestate/PageState";
import type { CSSProperties, ReactNode } from "react";

import { FilterChip } from "@/components/brand/FilterChip";
import { PhonePills } from "@/components/phone/PhonePills";
import { ANSWERED_COPY, PostCard, type PostCardProps } from "@/components/post/PostCard";
import { PostControl } from "@/components/post/postControls";
import type { PostCardData } from "@/components/post/postCardModel";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { TopicEngagementRowProps } from "@/components/social/EngagementRow";
import { SectionHead } from "@/components/vision/SectionHead";
import type { StripTileData } from "@/components/vision/StepStripTiles";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { PageLink } from "@/lib/routing/PageLink";
import { ring, touchArea } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { SPACE_COPY } from "./spaceModel";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { OpenBuildsColumns } from "./OpenBuildsFrame";
import { ReplyList, type ReplyActions } from "./PostReplies";
import { sharedLabel, threadLabel, type PostTab, type ReplyItem } from "./postModel";
import { SHARED_WORK_COPY } from "./sharedWork";
import { RowTab } from "@/components/build/EdgeSections";

export interface PostSideSpace {
  name: string;
  to: string;
  /** CM-10: "Run by @kit and @maya". Null: nobody to name. */
  madeBy: string | null;
  description: string;
  /** CM-11: the space's information lines (reference 03), shown under Run by. Empty before the CM-10 migration. */
  info?: readonly { text: string; href: string | null }[];
  /** Null signed out of the space's reach (invite only): no control. */
  joined: boolean | null;
  onJoin: () => void;
  onLeave: () => void;
}

/** CM-07 Part 2: a piece of Shared work, as a row of the side panel: its tag, then "<relation> by @<author> · View reply". */
export interface PostSideShared {
  key: string;
  /** "Step 2 · Add the redirect URL", the build's or the session's name. */
  tag: string;
  /** "Suggested edit by @testviewer", "Session by @ana · from a draft". */
  line: string;
  /** The first reply that shared it; null when the post itself did. */
  replyTo: string | null;
}

export interface PostViewProps {
  crumbs: readonly { label: string; to: string }[];
  card: PostCardData;
  engagement?: PostCardProps["engagement"];
  /** UX-09 P8: Report in the topic's `···` menu (everyone but its author). */
  onReport?: () => void;
  /** UX-09 Q4: "Message @maya" in the topic's `···` menu (everyone but its author). */
  onMessage?: { label: string; onSelect: () => void };
  /** UX-15 P5: `Block @maya` in the topic's `···`. Absent: not offered. */
  onBlock?: { label: string; onSelect: () => void };
  /** Each step of the post's build drawn inside its menu (the container's, since a menu item may read drafts). */
  renderTile?: (tile: StripTileData, inner: ReactNode) => ReactNode;
  tab: PostTab;
  onTab: (tab: PostTab) => void;
  /** Every reply, at every depth. */
  replies: number;
  /** CM-07: pieces of Shared work. Zero: the Shared work segment is not drawn. */
  shared: number;
  thread: {
    items: readonly ReplyItem[];
    /** The Thread is narrowed: to a step (`Replies on Step 4 · Prompt`) or to a deeper branch. */
    filter: { label: string; onShowAll: () => void } | null;
  };
  actions: ReplyActions;
  /** The one open reply box: at the foot of the Thread, or under the reply it answers. */
  replyBox?: { at: "foot" | string; node: ReactNode };
  /** CS-10: the post's one state, set and undone by the person who started it. Absent: not theirs, or not available yet. */
  answered?: { on: boolean; onToggle: () => void; /** CM-05: "Mark answered", which opens What helped?. */ label?: string };
  /** CM-05: the starter's note, above the replies, which stay in time order under it. */
  answerNote?: ReactNode;
  /** CM-07: Shared work, drawn when `tab` is shared. */
  sharedWork?: ReactNode;
  /** CM-09: Notifications sits between the space and Shared work. Absent: not drawn (signed out, or before the migration). */
  side: { space: PostSideSpace | null; shared: readonly PostSideShared[]; notifications?: ReactNode };
  /** CN-06 H10: where Answer with a build goes (the composer, with this post as the draft's origin). */
  answerTo?: string;
  /** MC-14: "Mostly written with AI. Reviewed and posted by @maya", under the post, when its author labelled it so. */
  aiLabel?: string;
  /** RP-04: a repost's row, as Home has it: it acts on the person whose words these are. */
  row?: TopicEngagementRowProps;
  /** RP-06: "Ana's thread", where it is one. */
  heading?: string;
  /** RP-06: the row under each later post of a thread. */
  laterRow?: PostCardProps["laterRow"];
  /** RP-06: "Add to the thread", on the reader's own. `on` while the box is the next post's. */
  add?: { on: boolean; onPress: () => void };
}

const words = (size: 13 | 15, color: string, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "20px" : "16px", color, margin: 0, ...extra });


/** The link to the topic's space above the post: 13 in Text 3, underlined at once under a fine pointer's hover. */
function UpLink({ to, children }: { to: string; children: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <PageLink to={to} {...handlers} style={{ color: t.label, textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, borderRadius: r.chip, ...ring(state.focusVisible) }}>
      {children}
    </PageLink>
  );
}

const oneLine: CSSProperties = { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/** CM-07 Part 2: a row of the side panel's Shared work: the tag (12 mono, outlined in the accent), then a 13 line and View reply. */
function SharedRow({ row }: { row: PostSideShared }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <li data-testid="side-shared" style={{ listStyle: "none", padding: "12px 0", borderTop: `1px solid ${t.line}`, display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <RowTab name={row.tag} ink={t.brandAccent} />
      <span style={{ ...words(13, t.label, { lineHeight: "20px" }) }}>
        {row.line}
        {row.replyTo ? (
          <>
            {" · "}
            <PageLink to={row.replyTo} {...handlers} style={{ color: state.hovered ? t.text : t.label, textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, borderRadius: r.chip, ...ring(state.focusVisible) }}>
              {SHARED_WORK_COPY.viewReply}
            </PageLink>
          </>
        ) : null}
      </span>
    </li>
  );
}

function SideColumn({ space, shared, notifications }: PostViewProps["side"]) {
  return (
    <>
      {space ? (
        <section aria-label="Space" style={{ display: "flex", flexDirection: "column" }}>
          <SectionHead title={space.name} headingLevel={2} />
          <div style={{ padding: "0 16px", display: "flex", flexDirection: "column", gap: 8 }}>
            {space.description ? <p style={words(15, t.text2)}>{space.description}</p> : null}
            {space.madeBy ? <p style={words(13, t.label)}>{space.madeBy}</p> : null}
            {space.info && space.info.length > 0 ? (
              <ul aria-label={SPACE_COPY.info} style={{ listStyle: "none", margin: "4px 0 0", padding: "12px 16px", borderRadius: r.control, background: t.control, display: "flex", flexDirection: "column", gap: 4 }}>
                {space.info.map((line, index) => (
                  <li key={index} style={{ ...words(13, t.text2), overflowWrap: "anywhere" }}>
                    {line.href ? (
                      <PageLink to={line.href} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
                        {line.text}
                      </PageLink>
                    ) : (
                      line.text
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
            {space.joined !== null ? (
              <div style={{ marginTop: 4 }}>
                {space.joined ? (
                  <PostControl aria-pressed onClick={space.onLeave}>
                    Joined
                  </PostControl>
                ) : (
                  <PostControl onClick={space.onJoin} aria-label={`Join ${space.name}`}>
                    Join space
                  </PostControl>
                )}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
      {notifications ?? null}
      {shared.length > 0 ? (
        <section aria-label="Shared work in this post" style={{ display: "flex", flexDirection: "column" }}>
          <SectionHead title={`${SHARED_WORK_COPY.side} · ${shared.length}`} headingLevel={2} />
          <ul style={{ margin: 0, padding: "0 16px" }}>
            {shared.map((row) => (
              <SharedRow key={row.key} row={row} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export function PostView(view: PostViewProps) {
  const phone = useIsPhone();
  // RP-04: a repost is in no space and has no title, so its page is headed Post.
  const reposted = Boolean(view.card.repost);
  // Prompt 19: the top bar names the topic's space; its More sheet holds the topic's actions (Copy link and Share are the bar's own).
  useRegisterPageBar({
    title: reposted ? (view.heading ?? REPOST_COPY.page) : view.side.space?.name,
    more: [
      ...(view.onMessage ? [{ label: view.onMessage.label, onSelect: view.onMessage.onSelect }] : []),
      ...(view.onReport ? [{ label: "Report", tone: "danger" as const, onSelect: view.onReport }] : []),
      ...(view.onBlock ? [{ label: view.onBlock.label, tone: "danger" as const, onSelect: view.onBlock.onSelect }] : []),
      // Prompt 20: on a phone the join control lives in More, not beside the topic.
      ...(phone && view.side.space
        ? [
            ...(view.side.space.joined === null ? [] : [view.side.space.joined ? { label: "Leave space", onSelect: view.side.space.onLeave } : { label: "Join space", onSelect: view.side.space.onJoin }]),
          ]
        : []),
    ],
  });
  const items = [{ value: "thread" as const, label: threadLabel(view.replies) }, ...(view.shared > 0 ? [{ value: "shared" as const, label: sharedLabel(view.shared) }] : [])];
  const tab: PostTab = view.shared > 0 ? view.tab : "thread";
  const box = !phone && view.replyBox && view.replyBox.at !== "foot" ? { at: view.replyBox.at, node: view.replyBox.node } : undefined;
  // The link above the post goes up one level: to the topic's space, or to OpenBuilds when it is in none.
  const up = view.crumbs[view.crumbs.length - 1];

  const main = (
    // Prompt 21: on a phone the one reply bar is pinned to the bottom and the replies keep its height free under them.
    <div style={phone ? { padding: "8px 16px 16px" } : undefined}>
      {phone && view.replyBox ? view.replyBox.node : null}
      {reposted ? (
        <h1 style={phone ? VISUALLY_HIDDEN : { ...words(15, t.text), fontSize: 17, lineHeight: "24px", fontWeight: 600, marginBottom: 12 }}>{view.heading ?? REPOST_COPY.page}</h1>
      ) : up && !phone ? (
        <nav aria-label="Where this post is" style={{ ...words(13, t.label), marginBottom: 12 }}>
          <UpLink to={up.to}>{up.label}</UpLink>
        </nav>
      ) : null}

      <PostCard phone={phone ? "home" : undefined} card={view.card} page clamp={false} answerTo={view.answerTo} engagement={view.engagement} topic={view.row} laterRow={view.laterRow} renderTile={view.renderTile} onReport={view.onReport} onMessage={view.onMessage} onBlock={view.onBlock} />
      {view.aiLabel ? (
        <p data-testid="post-ai-label" style={{ ...words(13, t.label), marginTop: 8 }}>
          {view.aiLabel}
        </p>
      ) : null}

      {phone ? <PhonePills pills={items} value={tab} onChange={view.onTab} label="Show" /> : null}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: phone ? 0 : 16, paddingBottom: 12 }}>
        <div role="group" aria-label="Show" style={{ display: phone ? "none" : "flex", flexWrap: "wrap", gap: 8 }}>
          {items.map((item) => (
            <FilterChip key={item.value} label={item.label} on={item.value === tab} onClick={() => view.onTab(item.value)} style={touchArea(phone)} />
          ))}
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 16, marginLeft: "auto" }}>
          {view.answered ? (
            <PostControl aria-pressed={view.answered.on} onClick={view.answered.onToggle}>
              {view.answered.label ?? (view.answered.on ? ANSWERED_COPY.undo : ANSWERED_COPY.mark)}
            </PostControl>
          ) : null}
          <span style={words(13, t.label)}>{tab === "shared" ? SHARED_WORK_COPY.order : "Oldest first"}</span>
          {view.add && tab === "thread" ? (
            <PostControl aria-pressed={view.add.on} onClick={view.add.onPress}>
              {REPOST_COPY.thread.more}
            </PostControl>
          ) : null}
        </span>
      </div>

      {tab === "shared" ? (
        <div role="region" aria-label="Shared work">
          {view.sharedWork}
        </div>
      ) : (
        <div role="region" aria-label="Replies">
          {view.answerNote ? <div style={{ paddingBottom: 12 }}>{view.answerNote}</div> : null}
          {view.thread.filter ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 0", borderBottom: `1px solid ${t.hairline}` }}>
              <span style={words(13, t.text2)}>{view.thread.filter.label}</span>
              <PostControl onClick={view.thread.filter.onShowAll}>Show all replies</PostControl>
            </div>
          ) : null}
          {view.add?.on && view.thread.items.length === 0 ? null : view.thread.items.length === 0 ? (
            <PageEmpty line={view.thread.filter ? "No replies here yet." : "No replies yet."} />
          ) : (
            <ReplyList items={view.thread.items} actions={view.actions} box={box} />
          )}
          {view.replyBox?.at === "foot" && !phone ? (
            <div style={{ paddingTop: 16 }}>
              {view.add?.on ? <h2 style={{ ...words(15, t.text), fontWeight: 600, marginBottom: 12 }}>{REPOST_COPY.thread.more}</h2> : null}
              {view.replyBox.node}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );

  return <OpenBuildsColumns testId="openbuilds-post" sideLabel="About this post" main={main} side={<SideColumn space={phone ? null : view.side.space} shared={phone && tab === "shared" ? [] : view.side.shared} notifications={view.side.notifications} />} />;
}

export default PostView;
