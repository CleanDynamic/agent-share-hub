// UX-05 Part 3: a space's words, keys and settings. Pure.

import type { SpaceCrowd } from "@/lib/openbuilds/spacesFeed";
import type { Space, SpaceView, SpaceWhoCanPost } from "@/lib/openbuilds/types";
import { postKey } from "@/lib/openbuilds/types";

export type SpaceTab = "posts" | "rules";

export const spaceCrowdKey = (slug: string, viewerId: string | null) => postKey("getSpaceCrowd", slug, viewerId);
export const spacePostsKey = (spaceId: string, moderator: boolean) => postKey("listPostCards", "space", spaceId, moderator);
export const postableKey = (viewerId: string | null) => postKey("listPostableSpaces", viewerId);
export const spaceChoicesKey = postKey("listSpaces", "choices");

export const readSpaceTab = (params: URLSearchParams): SpaceTab => (params.get("tab") === "rules" ? "rules" : "posts");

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

/** "Made by @sam". CM-01: no member count. */
export function spaceMeta(crowd: SpaceCrowd): string {
  return `Made by ${crowd.creator.handle ? `@${crowd.creator.handle}` : "someone"}`;
}

/** What the primary says for this reader: Join to someone outside the space, Post here to a member (the database decides each post). */
export const primaryFor = (role: SpaceCrowd["role"]): "join" | "post" => (role === "none" ? "join" : "post");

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

/** Why a new space cannot be made yet, in words; null when it can. */
export const makeRefusal = (name: string): string | null => (name.trim() ? (name.trim().length > NAME_MAX ? `A name is at most ${NAME_MAX} characters.` : null) : "Give the space a name.");
