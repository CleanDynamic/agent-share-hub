/* Synth 11: /openbuilds, the feed. PURE: typed props, no fetching, no `useAuth()`, no router hooks but `Link`.

   The header carries OpenBuilds as the current item, so the page's h1 is for screen readers only. Three panels
   (`HomeColumns`, `300px minmax(0, 1fr) 340px` from 1101): the reader's spaces on the left, headed "My spaces"; in the
   centre the one line and Start a post, the My spaces / All posts tabs, the All posts / Requests for help / Not answered chips with "Newest first" at the right,
   then the topic cards 8 apart; the right panel holds Your threads and Waiting for a first reply (CM-09) once following is live, then Spaces (CN-06). From 761 to 1100 the left panel
   goes and the repo's `All your spaces` menu stands above the feed; at 760 and below one column. */

import { PageFailed, PageState } from "@/components/pagestate/PageState";
import type { ReadLike } from "@/components/pagestate/pageStateModel";
import type { CSSProperties, ReactNode } from "react";

import { FilterChip } from "@/components/brand/FilterChip";
import { Glyph } from "@/components/brand/Glyph";
import { PostCard, type CardModeration } from "@/components/post/PostCard";
import { PostControl, PostPrimary } from "@/components/post/postControls";
import type { PostCardData } from "@/components/post/postCardModel";
import type { RowEngagement } from "@/components/social/EngagementRow";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { SectionHead } from "@/components/vision/SectionHead";
import { TextTabs } from "@/components/vision/TextTabs";
import { PhonePills } from "@/components/phone/PhonePills";
import { PhoneTabs } from "@/components/phone/PhoneTabs";
import { Avatar } from "@/components/brand/Avatar";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { PANEL_GUTTER, PHONE_TOPBAR } from "@/components/shell/chromeSize";
import { useColumnPanels } from "@/components/shell/frameChrome";
import { HIDE_TRAVEL, useBarsHidden, useHideBarsOnScroll } from "@/components/shell/phoneBars";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { phoneSlide, phoneSlideOpacity } from "@/lib/theme/motion";
import { ring, touchArea } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { HomeColumns, useHomeLayout } from "@/pages/site/home/HomeFrame";

import { FEED_HEAD } from "./OpenBuildsFeedParts";
import { NOT_ANSWERED_MEANS, SHOW_COPY, type FeedScope } from "./openBuildsFeedModel";
import { signInSentence } from "@/lib/copy/copy";

export type FeedStatus = "loading" | "error" | "ready";

export interface FeedSpaceRow {
  id: string;
  slug: string;
  name: string;
  /** Posts since the reader last looked. Hidden at zero. */
  fresh: number;
}

export interface FeedItem {
  card: PostCardData;
  engagement?: RowEngagement;
  moderation?: CardModeration;
}

export interface OpenBuildsFeedViewProps {
  signedIn: boolean;
  /** CM-09, CN-06: the right column (Your threads and Waiting for a first reply once following is live, then Spaces). Absent: not drawn. */
  right?: ReactNode;
  scope: FeedScope;
  onScope: (scope: FeedScope) => void;
  /** CM-04: Requests for help. */
  open: boolean;
  onOpen: (open: boolean) => void;
  /** CM-04: Not answered, on by itself or with Requests for help. Absent: no chip. */
  notAnswered?: boolean;
  onNotAnswered?: (on: boolean) => void;
  /** Prompt 21: the space pill chosen on a phone (`?space=`), and one move to a pill: All posts, Requests for help, Not answered or a space. */
  space?: string | null;
  onShow?: (next: { open: boolean; space: string | null; notAnswered?: boolean }) => void;
  onPost: () => void;
  /** 29f: the reader, for the post box's avatar on a phone. Absent when signed out. */
  viewer?: FeedViewer | null;
  /** CM-10: Find spaces, in place of Make a space. */
  onFindSpaces: () => void;
  /** Where Sign in goes and comes back to. */
  signInTo: string;
  /** G4: the reader's spaces read; PageState draws its failed state. */
  spaces: { read: ReadLike; rows: FeedSpaceRow[] };
  /** G4: the feed read; PageState draws its failed and empty states. */
  posts: { read: ReadLike; items: FeedItem[]; more?: { loading: boolean; onMore: () => void } };
  /** G9: every region failed, these being its reads: the page shows one failed state. */
  pageFailed?: readonly ReadLike[];
}

/* ── pieces ── */

const words = (size: 13 | 15, color: string, extra: CSSProperties = {}): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "20px" : "16px", color, ...extra });
const ellipsis: CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/** CM-11: the feed's words (the CM series README's table). */
export const FEED_COPY = {
  /** CM-01: the left panel is headed by its name, never by a count. */
  spaces: "My spaces",
  /** CM-10: the way to every space, and to proposing one. */
  findSpaces: "Find spaces",
  start: "Start a post",
  tabs: { mine: "My spaces", everyone: "All posts" },
  allMine: "All my spaces",
  quietMine: "Nothing new in My spaces.",
  seeAll: "See all posts",
  none: "No posts yet.",
  order: "Newest first, by when posted",
} as const;
const SPACES_HEADING = FEED_COPY.spaces;
const FIND_SPACES = FEED_COPY.findSpaces;

/** One of the reader's spaces: the name 15/600, "3 new" 13 in Text 2 at the right (hidden at zero); a Card fill under a fine pointer. */
function SpaceLink({ to, children, fresh }: { to: string; children: string; fresh?: number }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <Link
      to={to}
      {...handlers}
      style={{ boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44, padding: "0 16px", background: state.hovered ? t.module : "transparent", color: t.text, textDecoration: "none", ...ring(state.focusVisible) }}
    >
      <span style={{ ...words(15, t.text, { fontWeight: 600 }), ...ellipsis }}>{children}</span>
      {fresh ? <span style={{ ...words(13, t.text2), flexShrink: 0 }}>{`${fresh} new`}</span> : null}
    </Link>
  );
}

function YourSpaces({ view }: { view: OpenBuildsFeedViewProps }) {
  const { spaces } = view;
  if (!view.signedIn) {
    return (
      <section aria-label={SPACES_HEADING} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <SectionHead title={SPACES_HEADING} headingLevel={2} />
        <p style={{ ...words(15, t.text2), padding: "0 16px" }}>{signInSentence("joinSpaces")}</p>
        <div style={{ padding: "0 16px" }}>
          <PostControl to={view.signInTo}>Sign in</PostControl>
        </div>
      </section>
    );
  }
  return (
    <section aria-label={SPACES_HEADING} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <SectionHead title={SPACES_HEADING} headingLevel={2} />
      <PageState read={spaces.read} thing="your spaces" region={FEED_COPY.spaces} skeleton={null} style={{ padding: "0 16px" }}>
        {() => (
          <div>
            {spaces.rows.map((row) => (
              <SpaceLink key={row.id} to={`/openbuilds/spaces/${row.slug}`} fresh={row.fresh}>
                {row.name}
              </SpaceLink>
            ))}
          </div>
        )}
      </PageState>
      <div style={{ padding: "4px 16px 0" }}>
        <PostControl onClick={view.onFindSpaces}>{FIND_SPACES}</PostControl>
      </div>
    </section>
  );
}

/** The topic cards, 8 apart with no lines between, and Show more. */
export function PostList({ items, more, phone = false }: { items: FeedItem[]; more?: { loading: boolean; onMore: () => void }; phone?: boolean }) {
  return (
    <div>
      {/* Prompt 20: on a phone each topic is a 12 16 item on the Page shade, 24 apart, with no panel and no lines. */}
      <div style={{ display: "flex", flexDirection: "column", gap: phone ? 0 : 8 }}>
        {items.map((item) => (
          <div key={item.card.id} style={{ padding: phone ? "12px 16px" : "0 16px", contentVisibility: "auto", containIntrinsicSize: "auto 220px" }}>
            <PostCard card={item.card} engagement={item.engagement} moderation={item.moderation} phone={phone ? "list" : undefined} />
          </div>
        ))}
      </div>
      {more ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "16px 0 0" }}>
          <PostControl onClick={more.onMore}>{more.loading ? "Loading" : "Show more"}</PostControl>
        </div>
      ) : null}
    </div>
  );
}

/** The list's body: the cards, the states. */
function Posts({ view, phone = false }: { view: OpenBuildsFeedViewProps; phone?: boolean }) {
  const { posts } = view;
  return (
    <PageState
      read={posts.read}
      thing="posts"
      region="Posts"
      skeleton={null}
      style={{ padding: "16px" }}
      empty={{
        when: () => posts.items.length === 0,
        ...(view.scope === "mine"
          ? { line: FEED_COPY.quietMine, action: { label: FEED_COPY.seeAll, onClick: () => view.onScope("everyone") } }
          : { line: FEED_COPY.none, action: { label: FEED_COPY.start, onClick: view.onPost } }),
      }}
    >
      {() => <PostList items={posts.items} more={posts.more} phone={phone} />}
    </PageState>
  );
}

/** CM-04: All posts clears the other two; Requests for help and Not answered each turn on and off, alone or together. */
function ShowChips({ view, phone }: { view: OpenBuildsFeedViewProps; phone: boolean }) {
  const notAnswered = view.notAnswered ?? false;
  /* One move when the page takes one (both leave the address together); otherwise each in turn. */
  const all = () => {
    if (view.onShow) return view.onShow({ open: false, notAnswered: false, space: view.space ?? null });
    view.onOpen(false);
    if (notAnswered) view.onNotAnswered?.(false);
  };
  return (
    <div role="group" aria-label="Show" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <FilterChip label={SHOW_COPY.all} on={!view.open && !notAnswered} onClick={all} style={touchArea(phone)} />
      <FilterChip label={SHOW_COPY.requests} on={view.open} onClick={() => view.onOpen(!view.open)} style={touchArea(phone)} />
      {view.onNotAnswered ? <FilterChip label={SHOW_COPY.notAnswered} title={NOT_ANSWERED_MEANS} on={notAnswered} onClick={() => view.onNotAnswered?.(!notAnswered)} style={touchArea(phone)} /> : null}
    </div>
  );
}

/** The page's name, for screen readers only: the header's current item already names it. */
export function FeedTitle() {
  return (
    <h1 className="sr-only" style={{ margin: 0 }}>
      {FEED_HEAD.title}
    </h1>
  );
}

/** The centre panel's first row: the one line, and Post at the right. */
export function FeedIntro({ post }: { post: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "16px 16px 4px" }}>
      <p style={words(15, t.text2)}>{FEED_HEAD.line}</p>
      {post}
    </div>
  );
}

export interface FeedViewer {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

/** 29f: the post box on a phone is one 44 row under the header: the reader's avatar at 32, then "Post anything" in 17/22 Text 3.
    Tapping it opens the post window (the same one the round button's New post opens); signed out, it asks to sign in. */
function PhonePostBox({ onPost, viewer }: { onPost: () => void; viewer?: FeedViewer | null }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="phone-post-box"
      aria-label={FEED_COPY.start}
      aria-haspopup="dialog"
      onClick={onPost}
      {...handlers}
      style={{ boxSizing: "border-box", width: "100%", minHeight: 44, margin: "6px 0", padding: "0 16px", display: "flex", alignItems: "center", gap: 12, border: 0, background: "transparent", textAlign: "left", cursor: "pointer", color: t.label, fontFamily: FIGTREE, fontSize: 17, lineHeight: "22px", fontWeight: 400, ...ring(state.focusVisible) }}
    >
      {viewer ? (
        <Avatar size={32} userId={viewer.id} name={viewer.name || "You"} src={viewer.avatarUrl} phone />
      ) : (
        <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 8, background: t.control, color: t.text2, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <MobileIcon name="account" size={16} />
        </span>
      )}
      <span>{FEED_COPY.start}</span>
    </button>
  );
}

/** Prompt 20 Part B: the feed on a phone: the tabs, the reader's spaces as pills (Find spaces last), the topics, and the round post button. "Most new posts this week" is not here. */
function PhoneFeed({ view }: { view: OpenBuildsFeedViewProps }) {
  useColumnPanels(true);
  useHideBarsOnScroll(false);
  const hidden = useBarsHidden();
  const tabs: readonly { value: FeedScope; label: string }[] = [
    { value: "mine", label: FEED_COPY.tabs.mine },
    { value: "everyone", label: FEED_COPY.tabs.everyone },
  ];
  const pills = [
    { value: "all", label: SHOW_COPY.all },
    { value: "open", label: SHOW_COPY.requests },
    ...(view.onNotAnswered ? [{ value: "unanswered", label: SHOW_COPY.notAnswered, title: NOT_ANSWERED_MEANS }] : []),
    ...view.spaces.rows.map((row) => ({ value: `space:${row.slug}`, label: row.fresh ? `${row.name} ${row.fresh}` : row.name })),
    { value: "find", label: FIND_SPACES },
  ];
  const pick = (value: string) => {
    if (value === "find") return view.onFindSpaces();
    const next = value === "all" ? { open: false, space: null, notAnswered: false } : value === "open" ? { open: true, space: null, notAnswered: false } : value === "unanswered" ? { open: false, space: null, notAnswered: true } : { open: false, space: value.slice("space:".length), notAnswered: false };
    if (view.onShow) view.onShow(next);
    else {
      view.onOpen(next.open);
      if (view.onNotAnswered && (view.notAnswered ?? false) !== next.notAnswered) view.onNotAnswered(next.notAnswered);
    }
  };
  return (
    <div data-testid="home-view" data-layout="phone" style={{ fontFamily: FIGTREE, color: t.text, paddingBottom: "calc(72px + env(safe-area-inset-bottom))", margin: `0 -${PANEL_GUTTER}px` }}>
      <FeedTitle />
      {view.signedIn ? (
        <div data-motion="bar" style={{ position: "sticky", top: `calc(env(safe-area-inset-top) + ${PHONE_TOPBAR}px)`, zIndex: 19, background: t.bg, boxShadow: `inset 0 -1px 0 ${t.control}`, transform: hidden ? `translateY(-${HIDE_TRAVEL}px)` : "translateY(0)", transition: phoneSlide(), opacity: phoneSlideOpacity(hidden) }}>
          <PhoneTabs<FeedScope> equal tabs={tabs} value={view.scope} onChange={view.onScope} label="Posts from" />
        </div>
      ) : null}
      {view.pageFailed ? (
        <PageFailed reads={view.pageFailed} region="OpenBuilds" style={{ padding: 16 }} />
      ) : (
        <>
          <PhonePostBox onPost={view.onPost} viewer={view.viewer} />
          <PhonePills pills={pills} value={view.space ? `space:${view.space}` : view.notAnswered ? "unanswered" : view.open ? "open" : "all"} onChange={pick} label="Show" />
          <Posts view={view} phone />
        </>
      )}
    </div>
  );
}

export function OpenBuildsFeedView(view: OpenBuildsFeedViewProps) {
  const layout = useHomeLayout();
  const phone = useIsPhone();
  if (phone) return <PhoneFeed view={view} />;
  const tabs: readonly { value: FeedScope; label: string }[] = [
    { value: "mine", label: FEED_COPY.tabs.mine },
    { value: "everyone", label: FEED_COPY.tabs.everyone },
  ];

  const menu: ReactNode =
    layout !== "three" && view.signedIn ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <PostControl>{FEED_COPY.allMine}</PostControl>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {view.spaces.rows.map((row) => (
            <DropdownMenuItem key={row.id} asChild>
              <Link to={`/openbuilds/spaces/${row.slug}`}>{row.fresh ? `${row.name} · ${row.fresh} new` : row.name}</Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onSelect={view.onFindSpaces}>{FIND_SPACES}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const centre = (
    <div>
      <FeedIntro post={<PostPrimary onClick={view.onPost}>{FEED_COPY.start}</PostPrimary>} />
      {view.signedIn ? <TextTabs tabs={tabs} value={view.scope} onChange={view.onScope} label="Posts from" fill /> : null}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "12px 16px" }}>
        <ShowChips view={view} phone={phone} />
        <span style={words(13, t.label)}>{FEED_COPY.order}</span>
      </div>
      {menu ? <div style={{ padding: "0 16px 12px" }}>{menu}</div> : null}
      <Posts view={view} />
    </div>
  );

  return (
    <div>
      <FeedTitle />
      {view.pageFailed ? (
        <HomeColumns flush omitEmptyRight layout={layout} left={null} centre={<PageFailed reads={view.pageFailed} region="OpenBuilds" style={{ padding: "16px" }} />} right={null} />
      ) : (
        <HomeColumns flush omitEmptyRight layout={layout} left={<YourSpaces view={view} />} centre={centre} right={view.right ?? null} />
      )}
    </div>
  );
}

export default OpenBuildsFeedView;
