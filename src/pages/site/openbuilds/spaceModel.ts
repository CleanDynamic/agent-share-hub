// UX-05 Part 3: a space's words, keys and settings. Pure.

import { runByLine } from "@/lib/openbuilds/spaceRoles";
import type { SpaceCrowd } from "@/lib/openbuilds/spacesFeed";
import type { Space, SpaceView, SpaceWhoCanPost } from "@/lib/openbuilds/types";
import { postKey } from "@/lib/openbuilds/types";

/** CM-10: Posts, Work (CN-06; its address stays `?tab=shared`) and About. `?tab=rules`, the old Rules tab, reads as About. CM-11: Settings, a tab only the people who
    run or moderate the space have (the page reads it as Posts for anyone else). */
export type SpaceTab = "posts" | "shared" | "about" | "settings";

export const spaceCrowdKey = (slug: string, viewerId: string | null) => postKey("getSpaceCrowd", slug, viewerId);
export const spacePostsKey = (spaceId: string, moderator: boolean) => postKey("listPostCards", "space", spaceId, moderator);
export const spaceWorkKey = (spaceId: string) => postKey("listSpaceWork", spaceId);
export const spaceRedirectsKey = (spaceId: string) => postKey("listSpaceRedirects", spaceId);
export const foundSpacesKey = postKey("listFoundSpaces");
export const myProposalsKey = (viewerId: string | null) => postKey("listMyProposals", viewerId);
export const postableKey = (viewerId: string | null) => postKey("listPostableSpaces", viewerId);
export const spaceChoicesKey = postKey("listSpaces", "choices");

export function readSpaceTab(params: URLSearchParams): SpaceTab {
  const tab = params.get("tab");
  return tab === "shared" ? "shared" : tab === "about" || tab === "rules" ? "about" : tab === "settings" ? "settings" : "posts";
}

/** The address with the tab in it; Posts, the default, leaves it. */
export function spaceSearch(params: URLSearchParams, tab: SpaceTab): URLSearchParams {
  const out = new URLSearchParams(params);
  if (tab === "posts") out.delete("tab");
  else out.set("tab", tab);
  return out;
}

export const WHO_WORDS: Record<SpaceWhoCanPost, string> = { anyone: "anyone can post", members: "members can post", invite: "invite only" };
/** CM-01: nothing ranks. Every space lists its posts the one way, and says so. */
export const ORDER_LINE = "Newest first, by when posted";

/** CM-10: every word the space page and its windows say. */
export const SPACE_COPY = {
  tabs: { posts: "Posts", shared: "Work", about: "About", settings: "Settings" } as Record<SpaceTab, string>,
  start: "Start a post",
  join: "Join space",
  joined: "Member",
  settings: "Settings",
  info: "Space information",
  notificationsOff: "Notifications: off",
  noPosts: "No posts here yet.",
  moved: (to: string) => `Moved to ${to}`,
  about: {
    purpose: "What it's for",
    examples: "For example",
    notFor: "Not for",
    rules: "Rules",
    noRules: "No rules yet.",
    created: (who: string, day: string) => `Created by ${who} on ${day}`,
    roles: "Who does what",
  },
  /** Decision 9: the roles written out, never badges. */
  roles: [
    { name: "Members", can: "Post, reply and report." },
    { name: "Moderators", can: "Hide a post, reply or piece of work with a reason, move a post with a reason, and keep the space information." },
    { name: "People who run the space", can: "Keep its purpose and rules, appoint moderators, and can hand it over." },
    { name: "Site admins", can: "Handle appeals and spaces nobody runs." },
  ],
  /** Decision 10, the site's rule for AI-made work, in the space's About. */
  aiRule: "AI-made work is welcome. You are responsible for what you post, and a reply mostly written by a model says so. No automated answering and no bulk replies.",
} as const;

/** "Run by @kit and @maya". CM-01: no member count. CM-10: who runs it, not who made it (Created by is in About). */
export function spaceMeta(crowd: Pick<SpaceCrowd, "runners" | "creator">): string {
  return runByLine(crowd.runners) ?? runByLine([{ handle: crowd.creator.handle, name: null }]) ?? "";
}

/** "16 Dec 2026". */
export const spaceDay = (iso: string): string => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * What the primary says for this reader. CM-10: joining isn't needed to post in a space anyone can post in, so Start a post is offered to
 * everyone there; in a members-only or invite space a reader outside it is offered Join.
 */
export const primaryFor = (role: SpaceCrowd["role"], whoCanPost: SpaceWhoCanPost = "members"): "join" | "post" => (role !== "none" || whoCanPost === "anyone" ? "post" : "join");

/* ── settings ── */

export interface SettingsDraft {
  whoCanPost: SpaceWhoCanPost;
  rules: string;
  defaultView: SpaceView;
}

export const DEFAULT_SETTINGS: SettingsDraft = { whoCanPost: "anyone", rules: "", defaultView: "thread" };

export const settingsOf = (space: Space): SettingsDraft => ({
  whoCanPost: space.whoCanPost,
  rules: space.rules,
  defaultView: space.defaultView,
});

/** Copy another space's settings: not its name, description or members. */
export const copySettings = (from: Space): SettingsDraft => settingsOf(from);

export const NAME_MAX = 60;
export const DESCRIPTION_MAX = 280;
export const RULES_MAX = 2000;
