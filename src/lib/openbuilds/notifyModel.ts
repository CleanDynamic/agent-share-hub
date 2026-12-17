// CM-09 Part 3: who hears an event about a post. PURE.
//
// The database decides (supabase/migrations/20261218120000_cm09_follow.sql, its triggers through rc_notify); this is the same table
// in TypeScript, so the rules can be read and tested in one place, and the post page can say what a level means. Nothing here writes.
//
//   Event                 Who hears
//   a reply               the parent's author, the starter and everyone on All replies
//   a reply to a reply    its parent's author, the starter and All replies
//   a mention             the person mentioned, unless muted (and unless the reply already told them)
//   a suggestion          the builder of the target piece, unless they turned Suggestions for my work off here
//   a suggestion used     its author, only when they may see where
//   answered or undone    the people following the post
//   likes, saves, copies  nobody
//
// The actor never hears of their own act, a muted person hears nothing about the post, and nobody hears one event twice.

import type { FollowLevel, FollowReason } from "./follows";

export interface Follower {
  level: FollowLevel;
  suggestions: boolean;
  reason: FollowReason;
}

/** The people around one post: their follow rows, by user id. A person with no row follows it not. */
export type Followers = ReadonlyMap<string, Follower>;

export type PostEvent =
  | { kind: "reply"; actor: string; starter: string; parentAuthor: string }
  | { kind: "mention"; actor: string; starter: string; parentAuthor: string | null; mentioned: readonly string[] }
  | { kind: "suggestion"; actor: string; builder: string }
  | { kind: "suggestion_used"; actor: string; author: string; maySee: boolean }
  | { kind: "answered"; actor: string }
  | { kind: "like" | "save" | "copy"; actor: string };

/** One person told, and why ("started", "replied", "followed", "mentioned", "built"), as Activity says it. */
export interface Heard {
  who: string;
  why: FollowReason | "built";
}

const muted = (followers: Followers, who: string) => followers.get(who)?.level === "muted";

/** Who hears this event, each once, in the order the database tells them. */
export function whoHears(event: PostEvent, followers: Followers): Heard[] {
  const out: Heard[] = [];
  const told = new Set<string>([event.actor]);
  const tell = (who: string | null | undefined, why: Heard["why"]) => {
    if (!who || told.has(who) || muted(followers, who)) return;
    told.add(who);
    out.push({ who, why });
  };
  switch (event.kind) {
    case "reply":
      tell(event.parentAuthor, event.parentAuthor === event.starter ? "started" : "replied");
      tell(event.starter, "started");
      for (const [who, follow] of followers) if (follow.level === "all") tell(who, follow.reason);
      return out;
    case "mention": {
      // The reply told its parent's author, the starter and everyone on All replies; a mention adds nobody they already are.
      const already = new Set<string>([event.starter, ...(event.parentAuthor ? [event.parentAuthor] : []), ...[...followers].flatMap(([who, follow]) => (follow.level === "all" ? [who] : []))]);
      for (const who of event.mentioned) if (!(event.parentAuthor !== null && already.has(who))) tell(who, "mentioned");
      return out;
    }
    case "suggestion":
      if (followers.get(event.builder)?.suggestions === false) return out;
      tell(event.builder, "built");
      return out;
    case "suggestion_used":
      if (event.maySee) tell(event.author, "replied");
      return out;
    case "answered":
      for (const [who, follow] of followers) tell(who, follow.reason);
      return out;
    default:
      return out;
  }
}
