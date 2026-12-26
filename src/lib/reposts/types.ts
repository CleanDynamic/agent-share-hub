// RP-02: the shapes of a repost, as the migrations store and answer them (supabase/migrations/20270115120000 to 20270115120400_rp02_*). They
// are newer than src/integrations/supabase/types.ts, which is generated from the live database, so they are written here, column for column.
// If the two disagree, the migration is right.

import type { AttachmentInput } from "@/lib/openbuilds/attach";
import type { ShownWork } from "./ownWork";

/** What can be reposted. A repost of a build, of one of its sessions and of one of its steps are three things. */
export type RepostTarget =
  | { kind: "build"; buildId: string }
  | { kind: "session"; buildId: string; sessionKey: string }
  | { kind: "step"; buildId: string; nodeId: string }
  | { kind: "post"; postId: string };
export type RepostKind = RepostTarget["kind"];

/** One text key per thing: `reposts.target_key`, worked out the same way. */
export function targetKey(target: RepostTarget): string {
  switch (target.kind) {
    case "build":
      return `build:${target.buildId}`;
    case "session":
      return `session:${target.buildId}:${target.sessionKey}`;
    case "step":
      return `step:${target.nodeId}`;
    case "post":
      return `post:${target.postId}`;
  }
}

/** A row of `reposts`: one person's plain repost of one thing. */
export interface RepostRow {
  id: string;
  user_id: string;
  target_kind: RepostKind;
  build_id: string | null;
  session_key: string | null;
  node_id: string | null;
  post_id: string | null;
  target_key: string;
  created_at: string;
  /** The time it stands at in a feed. */
  first_at: string;
  undone_at: string | null;
}

/** What `openbuild_posts` gains. */
export interface RepostPostColumns {
  is_repost: boolean;
  thread_position: number | null;
  client_id: string | null;
  deleted_at: string | null;
}

export type AttachmentRole = "original" | "earlier" | "own";
/** Why there is no work there now: it was deleted, or its builder took it out of this post. */
export type RemovedWork = "step" | "session" | "build" | "builder";

/** The most posts one thread holds (create_repost, add_to_thread). */
export const MAX_THREAD_POSTS = 10;

/** One post of a thread, as the window has it. Its work is the writer's own. */
export interface RepostPost {
  body: string;
  mentionIds?: string[];
  attachments?: AttachmentInput[];
}

export interface RepostState {
  /** The reader's own plain repost of it stands. */
  on: boolean;
  /** Plain reposts that stand, and posts that carry it as their original and stand. */
  count: number;
}

export interface RepostPerson {
  id: string;
  handle: string | null;
  name: string | null;
  avatarUrl: string | null;
}

/** Why words aren't shown. `blocked` is someone the reader blocked; `unavailable` is someone who blocked them, and doesn't say so. */
export type WithheldWords = "removed" | "blocked" | "unavailable" | "hidden";
export type WithheldWork = RemovedWork | "blocked" | "unavailable" | "hidden";

/** Someone's words under someone else's. Withheld, it has a state and nothing else: the answer never held them. */
export type EarlierWords =
  | {
      state: "ok";
      id: string;
      rootId: string;
      title: string | null;
      kind: string | null;
      body: string;
      createdAt: string;
      replyCount: number;
      isRepost: boolean;
      author: RepostPerson;
    }
  | { state: WithheldWords };

/** The work a repost with words is about. */
export type OriginalWork =
  | {
      /** What it is. */
      of: "build" | "session" | "step";
      state: "ok";
      buildId: string;
      buildSlug: string | null;
      buildTitle: string | null;
      postedAt: string | null;
      nodeId: string | null;
      sessionKey: string | null;
      /** A session's step count when it was reposted: it is shown live, so this says whether it has changed. */
      seenSteps: number | null;
      /** A step's copy, as the database made it. Null for a session and a build, which are always shown live. */
      snapshot: Record<string, unknown> | null;
      builder: RepostPerson;
    }
  | { of: "build" | "session" | "step"; state: WithheldWork };

export type RepostOriginal = OriginalWork | (EarlierWords & { of: "post" });

export interface RepostCard {
  /** Nearest first, ten at most. One that can't be shown keeps its place. */
  earlier: EarlierWords[];
  original: RepostOriginal | null;
  /** RP-05: the writer's own work, on their card from the moment it is sent until the post itself is read. The database never answers it. */
  own?: ShownWork[];
  /** RP-06: and the later posts of the thread, the same way. */
  later?: LaterPost[];
}

/** RP-09: a piece of someone's work in a post, by its place there, and who can take it out: whoever built it. */
export interface TakeOut {
  position: number;
  by: string[];
}

/** RP-06: a post after a thread's first, as a card draws it. */
export interface LaterPost {
  id: string;
  /** The thread, opened at it. */
  to: string;
  words: string;
  own: ShownWork[];
  /** RP-09: the work in it that its builder can take out. */
  takeOut?: TakeOut[];
  /** Its words and work are gone; other people's replies are still under it. */
  removed?: boolean;
}
