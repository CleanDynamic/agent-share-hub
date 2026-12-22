/* Synth 11, CM-10 Part 2: a space's page. PURE: typed props, no fetching, no `useAuth()`, no router hooks but `Link`.

   The header carries OpenBuilds as the current item. One panel, 680 wide and centred at every desktop width: a 13 Text 3
   underlined link to OpenBuilds above the h1 (the space's name, 31/36), its purpose 15 Text 2 and "Run by @kit and @maya" 13 Text 3
   (Created by is in About), with Start a post at the right (Join space to a reader outside a space only members post in). Then the
   Posts, Work (CN-06: the pieces its topics and replies attach, as post cards) and About tabs, and Settings for the roles that can change something (CM-11: the settings live on this page, in
   that tab). Under Posts: Space information in the control fill (up to three lines, and "Notifications: off", a link to the
   notification settings: joining doesn't notify), the order line, the space's posts
   newest first by when posted, and the posts moved out of it. About holds the purpose, examples, what doesn't belong, the rules, who
   created it and when, and the roles written out (Decision 9). */

import { useRegisterPageBar } from "@/components/shell/phoneBarRegistry";
import { PageState } from "@/components/pagestate/PageState";
import { readOf, type ReadLike } from "@/components/pagestate/pageStateModel";
import type { CSSProperties, ReactNode } from "react";

import { PhoneTabs } from "@/components/phone/PhoneTabs";
import { RoundPostButton } from "@/components/phone/RoundPostButton";
import { PostPrimary } from "@/components/post/postControls";
import { PANEL_GUTTER, PANEL_RADIUS, PHONE_TOPBAR } from "@/components/shell/chromeSize";
import { useColumnPanels } from "@/components/shell/frameChrome";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { TextTabs } from "@/components/vision/TextTabs";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, hero } from "@/lib/theme/type";

import type { PostMove, SpaceInfoLine } from "@/lib/openbuilds/spaceRoles";
import type { SpaceWhoCanPost } from "@/lib/openbuilds/types";

import { PostList, type FeedItem, type FeedStatus } from "./OpenBuildsFeedView";
import { SHARED_WORK_COPY } from "./sharedWork";
import type { PostCardData } from "@/components/post/postCardModel";
import { SPACE_COPY, primaryFor, type SpaceTab } from "./spaceModel";

export interface SpaceViewProps {
  name: string;
  description: string;
  /** "Run by @kit and @maya". */
  meta: string;
  /** "Newest first, by when posted". */
  orderLine: string;
  rules: string;
  role: "none" | "member" | "moderator";
  /** CM-10: who can post decides whether a reader outside is offered Start a post or Join. Absent: members. */
  whoCanPost?: SpaceWhoCanPost;
  /** CM-10: Settings shows only to the roles that can change something. Absent: moderators. */
  canSettings?: boolean;
  /** CM-11: what the Settings tab holds (the page's own form, so this view stays pure). */
  settingsPanel?: ReactNode;
  /** CM-10: Space information; null or absent before the migration, or when the space has none. */
  info?: readonly SpaceInfoLine[] | null;
  /** CM-10: About's facts beyond the purpose and rules. */
  about?: { examples: readonly string[]; notFor: string; created: string | null };
  /** CN-06 H9: what its topics and replies attach. `read` is Work's own read; absent, there is none yet. */
  work?: { read: ReadLike; cards: readonly PostCardData[] };
  /** CM-10: the posts moved out of this space. */
  redirects?: readonly PostMove[];
  tab: SpaceTab;
  onTab: (tab: SpaceTab) => void;
  onJoin: () => void;
  onPost: () => void;
  /** G4: `read` is the feed's read, for PageState's failed, retrying and empty states. */
  posts: { status: FeedStatus; items: FeedItem[]; onRetry: () => void; read?: ReadLike; more?: { loading: boolean; onMore: () => void } };
}

/** The space's panel: 680 at every desktop width, centred; the full column on a phone. */
const SPACE_WIDTH = 680;

const spacePanel: CSSProperties = { boxSizing: "border-box", width: "100%", maxWidth: SPACE_WIDTH, margin: "0 auto", background: t.surface, borderRadius: PANEL_RADIUS, overflow: "clip", minWidth: 0 };

const tabsFor = (settings: boolean): { value: SpaceTab; label: string }[] => (settings ? (["posts", "shared", "about", "settings"] as const) : (["posts", "shared", "about"] as const)).map((value) => ({ value, label: SPACE_COPY.tabs[value] }));

/** CM-11 (Miles' answer 6): where "Notifications: off" goes. */
export const NOTIFICATION_SETTINGS = "/settings/notifications";

const lineStyle = (size: 13 | 15, color: string, weight = 400): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", fontWeight: weight, color });

function TextLink({ children, to }: { children: string; to: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <Link to={to} {...handlers} style={{ ...lineStyle(13, state.hovered ? t.text : t.text2, 500), textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.control, whiteSpace: "nowrap", ...ring(state.focusVisible) }}>
      {children}
    </Link>
  );
}

/** Space information: the control fill, radius 8, padding 12 16; the head 13/20 500 Text 2 with Notifications at the right; the lines at 15/22, the first in Text, the rest in Text 2. */
export function SpaceInformation({ lines }: { lines: readonly SpaceInfoLine[] }) {
  return (
    <section aria-label={SPACE_COPY.info} data-testid="space-information" style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 16px", borderRadius: r.control, background: t.control }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <h2 style={lineStyle(13, t.text2, 500)}>{SPACE_COPY.info}</h2>
        <TextLink to={NOTIFICATION_SETTINGS}>{SPACE_COPY.notificationsOff}</TextLink>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {lines.map((line, index) =>
          line.href ? (
            <Link key={index} to={line.href} style={{ ...lineStyle(15, index === 0 ? t.text : t.text2), textDecoration: "underline", textUnderlineOffset: 3, overflowWrap: "anywhere" }}>
              {line.text}
            </Link>
          ) : (
            <p key={index} style={{ ...lineStyle(15, index === 0 ? t.text : t.text2), overflowWrap: "anywhere" }}>
              {line.text}
            </p>
          ),
        )}
      </div>
    </section>
  );
}

/** About: what it's for, its examples, what doesn't belong, the rules, who created it and when, and who does what. */
function SpaceAbout({ view, pad }: { view: SpaceViewProps; pad: string }) {
  const fact = (label: string, value: ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <h2 style={lineStyle(13, t.text2, 500)}>{label}</h2>
      {value}
    </div>
  );
  return (
    <div role="tabpanel" aria-label={SPACE_COPY.tabs.about} style={{ padding: pad, display: "flex", flexDirection: "column", gap: 24 }}>
      {view.description ? fact(SPACE_COPY.about.purpose, <p style={lineStyle(15, t.text)}>{view.description}</p>) : null}
      {view.about && view.about.examples.length > 0 ? fact(SPACE_COPY.about.examples, <p style={lineStyle(15, t.text2)}>{view.about.examples.join(", ")}</p>) : null}
      {view.about?.notFor ? fact(SPACE_COPY.about.notFor, <p style={lineStyle(15, t.text2)}>{view.about.notFor}</p>) : null}
      {fact(SPACE_COPY.about.rules, <p data-testid="space-rules" style={{ ...lineStyle(15, view.rules ? t.text : t.text2), whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{view.rules || SPACE_COPY.about.noRules}</p>)}
      {fact(
        SPACE_COPY.about.roles,
        <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          {SPACE_COPY.roles.map((role) => (
            <div key={role.name}>
              <dt style={lineStyle(15, t.text, 500)}>{role.name}</dt>
              <dd style={{ ...lineStyle(15, t.text2), margin: 0 }}>{role.can}</dd>
            </div>
          ))}
        </dl>,
      )}
      <p style={lineStyle(13, t.label)}>{SPACE_COPY.aiRule}</p>
      {view.about?.created ? <p style={lineStyle(13, t.label)}>{view.about.created}</p> : null}
    </div>
  );
}

/** The posts moved out of this space: "<title> · Moved to <space>", linked to the post. */
function Redirects({ moves, pad }: { moves: readonly PostMove[]; pad: string }) {
  if (moves.length === 0) return null;
  return (
    <ul aria-label="Moved posts" style={{ listStyle: "none", margin: 0, padding: pad, display: "flex", flexDirection: "column", gap: 4 }}>
      {moves.map((move) => (
        <li key={move.postId} style={lineStyle(13, t.label)}>
          <Link to={`/openbuilds/topics/${move.postId}`} style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {move.title}
          </Link>
          {` · ${SPACE_COPY.moved(move.to.name)}`}
        </li>
      ))}
    </ul>
  );
}

const words = (size: 13 | 15, color: string, extra: CSSProperties = {}): CSSProperties => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "20px" : "16px", color, ...extra });

/** The parent: OpenBuilds, 13 in Text 3, underlined at rest. */
export function ParentLink() {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <nav aria-label="Breadcrumb">
      <Link to="/openbuilds" data-testid="space-parent" {...handlers} style={{ ...words(13, state.hovered ? t.text2 : t.label), textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.chip, ...ring(state.focusVisible) }}>
        OpenBuilds
      </Link>
    </nav>
  );
}

/** The Posts tab: Space information, the order line, the posts, the posts moved out. */
function PostsPanel({ view, member, phone }: { view: SpaceViewProps; member: boolean; phone: boolean }) {
  return (
    <div role="tabpanel" aria-label={SPACE_COPY.tabs.posts}>
      {view.info && view.info.length > 0 ? (
        <div style={{ padding: phone ? "12px 16px 0" : "8px 8px 0" }}>
          <SpaceInformation lines={view.info} />
        </div>
      ) : null}
      <p style={{ ...words(13, t.label), padding: phone ? "12px 16px 0" : "12px 16px" }}>{view.orderLine}</p>
      <PageState
        read={view.posts.read ?? (view.posts.status === "error" ? readOf("error", undefined, view.posts.onRetry) : readOf("ready", view.posts.items))}
        thing="posts"
        region="Posts"
        skeleton={null}
        style={{ padding: 16 }}
        empty={{ when: () => view.posts.items.length === 0, line: SPACE_COPY.noPosts, action: member ? { label: SPACE_COPY.start, onClick: view.onPost } : { label: SPACE_COPY.join, onClick: view.onJoin } }}
      >
        {() => <PostList items={view.posts.items} more={view.posts.more} phone={phone} />}
      </PageState>
      <Redirects moves={view.redirects ?? []} pad="16px" />
    </div>
  );
}

function TabPanels({ view, member, phone, settings }: { view: SpaceViewProps; member: boolean; phone: boolean; settings: boolean }) {
  if (view.tab === "about") return <SpaceAbout view={view} pad="16px" />;
  if (view.tab === "settings" && settings)
    return (
      <div role="tabpanel" aria-label={SPACE_COPY.tabs.settings} style={{ padding: 16 }}>
        {view.settingsPanel}
      </div>
    );
  if (view.tab === "shared")
    return (
      <div role="tabpanel" aria-label={SPACE_COPY.tabs.shared} data-testid="space-work">
        <p style={{ ...words(13, t.label), padding: phone ? "12px 16px 0" : "12px 16px" }}>{view.orderLine}</p>
        <PageState
          read={view.work?.read ?? readOf("ready")}
          thing="posts"
          region="Work"
          skeleton={null}
          style={{ padding: 16 }}
          empty={{ when: () => (view.work?.cards ?? []).length === 0, line: SHARED_WORK_COPY.spaceEmpty, action: member ? { label: SPACE_COPY.start, onClick: view.onPost } : { label: SPACE_COPY.join, onClick: view.onJoin } }}
        >
          {() => <PostList items={(view.work?.cards ?? []).map((card) => ({ card }))} phone={phone} />}
        </PageState>
      </div>
    );
  return <PostsPanel view={view} member={member} phone={phone} />;
}

/** Prompt 20 Part C: a space on a phone. The head is not boxed: the name 24/28 600 (the title is visible here: nothing else names the space), the purpose, Run by and Join or the member state. The tabs stick under the top bar; the round button is Start a post. */
function PhoneSpace({ view, member, settings }: { view: SpaceViewProps; member: boolean; settings: boolean }) {
  const joined = view.role !== "none";
  return (
    <div data-testid="space-view" data-layout="phone" style={{ fontFamily: FIGTREE, color: t.text, paddingBottom: "calc(72px + env(safe-area-inset-bottom))", margin: `0 -${PANEL_GUTTER}px` }}>
      <header style={{ padding: "8px 16px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 24, fontWeight: 600, lineHeight: "28px", letterSpacing: "-0.02em", color: t.text, overflowWrap: "anywhere" }}>{view.name}</h1>
        {view.description ? <p style={words(15, t.text2)}>{view.description}</p> : null}
        <p style={words(13, t.label)}>{view.meta}</p>
        <div>
          {joined ? (
            <span data-testid="space-member-state" style={words(13, t.text2, { fontWeight: 600 })}>{SPACE_COPY.joined}</span>
          ) : view.whoCanPost === "invite" ? null : (
            <button type="button" onClick={view.onJoin} aria-label={`Join ${view.name}`} style={{ boxSizing: "border-box", height: 32, minHeight: 44, padding: "0 16px", border: 0, borderRadius: r.full, background: t.inverse, color: t.onInverse, ...words(13, t.onInverse, { fontWeight: 600 }), cursor: "pointer" }}>
              Join
            </button>
          )}
        </div>
      </header>
      <div style={{ position: "sticky", top: `calc(env(safe-area-inset-top) + ${PHONE_TOPBAR}px)`, zIndex: 19, background: t.bg }}>
        <PhoneTabs<SpaceTab> equal tabs={tabsFor(settings)} value={view.tab} onChange={view.onTab} label="Space" />
      </div>
      <TabPanels view={view} member={member} phone settings={settings} />
      {member ? <RoundPostButton label={SPACE_COPY.start} icon="compose" onClick={view.onPost} /> : null}
    </div>
  );
}

export function SpaceView(view: SpaceViewProps) {
  useColumnPanels(true);
  const phone = useIsPhone();
  const member = primaryFor(view.role, view.whoCanPost) === "post";
  const settings = view.canSettings ?? view.role === "moderator";
  // Prompt 19: the phone's More sheet holds the space's actions (Copy link and Share are the bar's own).
  useRegisterPageBar({
    more: [
      member ? { label: SPACE_COPY.start, onSelect: view.onPost } : { label: SPACE_COPY.join, onSelect: view.onJoin },
      ...(settings ? [{ label: SPACE_COPY.settings, onSelect: () => view.onTab("settings") }] : []),
    ],
  });
  const primary: ReactNode = member ? (
    <PostPrimary onClick={view.onPost} block>
      {SPACE_COPY.start}
    </PostPrimary>
  ) : (
    <PostPrimary onClick={view.onJoin} block aria-label={`Join ${view.name}`}>
      {SPACE_COPY.join}
    </PostPrimary>
  );

  if (phone) return <PhoneSpace view={view} member={member} settings={settings} />;

  return (
    <div data-testid="space-view" style={{ ...spacePanel, paddingBottom: 48 }}>
      <header style={{ padding: "16px 16px 8px", display: "flex", flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div style={{ minWidth: 0 }}>
          <ParentLink />
          <h1 style={{ ...hero, margin: "8px 0 0", color: t.text, overflowWrap: "anywhere" }}>{view.name}</h1>
          {view.description ? <p style={{ ...words(15, t.text2), marginTop: 8 }}>{view.description}</p> : null}
          <p style={{ ...words(13, t.label), marginTop: 8 }}>{view.meta}</p>
        </div>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0, paddingTop: 24 }}>
          {primary}
        </div>
      </header>
      <TextTabs tabs={tabsFor(settings)} value={view.tab} onChange={view.onTab} label="Space" />
      <TabPanels view={view} member={member} phone={false} settings={settings} />
    </div>
  );
}

export default SpaceView;
